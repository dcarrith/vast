# =============================================================================
# Terragrunt Configuration
# Orchestrates testing pipeline: lint → security scan → terraform test
# Run: terragrunt test
# =============================================================================

# Use the current directory as the Terraform source
terraform {
  source = "."
}

# Default inputs for local testing / validation
inputs = {
  region       = "us-east-1"
  environment  = "dev"
  cluster_name = "vast-eks"
  vpc_cidr     = "10.0.0.0/16"

  kubernetes_version             = "1.34"
  cluster_endpoint_public_access = true

  node_instance_types = ["t3.medium"]
  node_capacity_type  = "ON_DEMAND"
  node_min_size       = 1
  node_max_size       = 3
  node_desired_size   = 2
  node_disk_size      = 30

  enable_dns_routing = false
  domain_names       = []

  tags = {
    Team        = "platform"
    Service     = "vast-farm"
    ManagedBy   = "terragrunt"
    Environment = "test"
  }
}

# Pre-hooks: Run linting and security scanning before terraform commands
terraform {
  before_hook "tflint" {
    commands = ["validate", "plan", "test"]
    execute  = ["tflint", "--recursive", "--format", "compact"]
  }

  before_hook "terrascan" {
    commands = ["validate", "plan", "test"]
    execute  = ["terrascan", "scan", "-t", "aws", "--iac-type", "terraform"]
  }

  after_hook "fmt_check" {
    commands = ["validate"]
    execute  = ["terraform", "fmt", "-check", "-recursive"]
  }
}
