# -----------------------------------------------------------------------------
# Terraform & Provider Version Constraints
# -----------------------------------------------------------------------------

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = ">= 2.20"
    }
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "vast-pool"
      ManagedBy   = "terraform"
      Environment = var.environment
    }
  }
}
