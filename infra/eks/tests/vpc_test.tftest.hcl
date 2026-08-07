# =============================================================================
# VPC Module Tests
# Validates VPC configuration: CIDR, subnet counts, NAT gateways
# Run: terraform test -filter=tests/vpc_test.tftest.hcl
# =============================================================================

# -----------------------------------------------------------------------------
# Test: VPC is created with correct CIDR
# -----------------------------------------------------------------------------

run "vpc_cidr" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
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

  assert {
    condition     = module.vpc.vpc_cidr_block == "10.0.0.0/16"
    error_message = "VPC CIDR block should be 10.0.0.0/16"
  }
}

# -----------------------------------------------------------------------------
# Test: Correct number of public and private subnets
# -----------------------------------------------------------------------------

run "subnet_counts" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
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

  assert {
    condition     = length(module.vpc.public_subnet_ids) == 3
    error_message = "Should create 3 public subnets"
  }

  assert {
    condition     = length(module.vpc.private_subnet_ids) == 3
    error_message = "Should create 3 private subnets"
  }
}

# -----------------------------------------------------------------------------
# Test: NAT gateway IPs are allocated (one per AZ)
# -----------------------------------------------------------------------------

run "nat_gateways" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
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

  assert {
    condition     = length(module.vpc.nat_gateway_ips) == 3
    error_message = "Should allocate 3 NAT gateway EIPs (one per AZ)"
  }
}

# -----------------------------------------------------------------------------
# Test: Subnets use non-overlapping CIDRs
# -----------------------------------------------------------------------------

run "subnet_cidrs_non_overlapping" {
  command = plan

  variables {
    region                  = "us-east-1"
    environment             = "dev"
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

  assert {
    condition     = length(distinct(module.vpc.public_subnet_cidr_blocks)) == length(module.vpc.public_subnet_cidr_blocks)
    error_message = "Public subnet CIDR blocks must be unique"
  }

  assert {
    condition     = length(distinct(module.vpc.private_subnet_cidr_blocks)) == length(module.vpc.private_subnet_cidr_blocks)
    error_message = "Private subnet CIDR blocks must be unique"
  }
}
