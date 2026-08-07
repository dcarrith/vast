# =============================================================================
# Variable Validation Tests
# Validates input variable constraints without creating any resources
# Run: terraform test -filter=tests/validation_test.tftest.hcl
# =============================================================================

# -----------------------------------------------------------------------------
# Test: Invalid CIDR block is rejected
# -----------------------------------------------------------------------------

run "invalid_cidr_rejected" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
    cluster_name            = "test-eks"
    vpc_cidr                = "not-a-cidr"
    availability_zone_count = 3
    kubernetes_version      = "1.34"
    node_instance_types     = ["t3.medium"]
    node_min_size           = 1
    node_max_size           = 3
    node_desired_size       = 2
    enable_dns_routing      = false
    domain_names            = []
  }

  expect_failures = [
    var.vpc_cidr,
  ]
}

# -----------------------------------------------------------------------------
# Test: Invalid environment is rejected
# -----------------------------------------------------------------------------

run "invalid_environment_rejected" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "invalid-env"
    cluster_name            = "test-eks"
    vpc_cidr                = "10.0.0.0/16"
    availability_zone_count = 3
    kubernetes_version      = "1.34"
    node_instance_types     = ["t3.medium"]
    node_min_size           = 1
    node_max_size           = 3
    node_desired_size       = 2
    enable_dns_routing      = false
    domain_names            = []
  }

  expect_failures = [
    var.environment,
  ]
}

# -----------------------------------------------------------------------------
# Test: Invalid capacity type is rejected
# -----------------------------------------------------------------------------

run "invalid_capacity_type_rejected" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
    cluster_name            = "test-eks"
    vpc_cidr                = "10.0.0.0/16"
    availability_zone_count = 3
    kubernetes_version      = "1.34"
    node_instance_types     = ["t3.medium"]
    node_capacity_type      = "INVALID"
    node_min_size           = 1
    node_max_size           = 3
    node_desired_size       = 2
    enable_dns_routing      = false
    domain_names            = []
  }

  expect_failures = [
    var.node_capacity_type,
  ]
}

# -----------------------------------------------------------------------------
# Test: AZ count out of range is rejected
# -----------------------------------------------------------------------------

run "invalid_az_count_rejected" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
    cluster_name            = "test-eks"
    vpc_cidr                = "10.0.0.0/16"
    availability_zone_count = 5
    kubernetes_version      = "1.34"
    node_instance_types     = ["t3.medium"]
    node_min_size           = 1
    node_max_size           = 3
    node_desired_size       = 2
    enable_dns_routing      = false
    domain_names            = []
  }

  expect_failures = [
    var.availability_zone_count,
  ]
}

# -----------------------------------------------------------------------------
# Test: Valid configuration passes all validations
# -----------------------------------------------------------------------------

run "valid_configuration_accepted" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
    cluster_name            = "test-eks"
    vpc_cidr                = "10.0.0.0/16"
    availability_zone_count = 3
    kubernetes_version      = "1.34"
    node_instance_types     = ["t3.medium"]
    node_capacity_type      = "ON_DEMAND"
    node_min_size           = 1
    node_max_size           = 3
    node_desired_size       = 2
    enable_dns_routing      = false
    domain_names            = []
  }

  # This test succeeds if plan completes without error — assert against a real output
  assert {
    condition     = module.vpc.vpc_id != ""
    error_message = "Valid configuration should produce a VPC"
  }
}
