# =============================================================================
# EKS Module Tests
# Validates EKS cluster configuration: name, version, node groups, Pod Identity
# Run: terraform test -filter=tests/eks_test.tftest.hcl
# =============================================================================

# -----------------------------------------------------------------------------
# Test: Cluster name follows naming convention
# -----------------------------------------------------------------------------

run "cluster_naming" {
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
    condition     = module.eks.cluster_name == "test-eks-dev"
    error_message = "Cluster name should be '{cluster_name}-{environment}'"
  }
}

# -----------------------------------------------------------------------------
# Test: Kubernetes version is set correctly
# -----------------------------------------------------------------------------

run "kubernetes_version" {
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
    condition     = module.eks.cluster_version == "1.34"
    error_message = "Cluster should run Kubernetes 1.34"
  }
}

# -----------------------------------------------------------------------------
# Test: Node group role ARN is valid
# -----------------------------------------------------------------------------

run "node_group_iam" {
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
    condition     = can(regex("arn:.*:iam::", module.eks.node_group_role_arn))
    error_message = "Node group role ARN should be a valid IAM ARN"
  }
}

# -----------------------------------------------------------------------------
# Test: Karpenter role and queue are provisioned
# -----------------------------------------------------------------------------

run "karpenter_readiness" {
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
    condition     = can(regex("arn:.*:iam::", module.eks.karpenter_role_arn))
    error_message = "Karpenter role ARN should be a valid IAM ARN"
  }

  assert {
    condition     = module.eks.karpenter_queue_name != ""
    error_message = "Karpenter SQS queue should be created"
  }
}
