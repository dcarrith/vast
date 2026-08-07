# -----------------------------------------------------------------------------
# Root Module — Cost-Optimized Chia Pool EKS Infrastructure
# Orchestrates: networking → eks → addons → dns
# Estimated monthly cost: ~$160 (vs ~$395 for infra/eks/)
# -----------------------------------------------------------------------------

data "aws_availability_zones" "available" {
  state = "available"
}

# -----------------------------------------------------------------------------
# Locals
# -----------------------------------------------------------------------------

locals {
  # Use only 2 AZs (minimum for EKS, saves NAT/subnet costs)
  azs = slice(data.aws_availability_zones.available.names, 0, var.availability_zone_count)

  cluster_name = "${var.project_name}-${var.environment}"

  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

# =============================================================================
# MODULE: NETWORKING
# VPC with single NAT Gateway + VPC endpoints for ECR/S3/Logs
# =============================================================================

module "networking" {
  source = "./modules/networking"

  cluster_name = local.cluster_name
  vpc_cidr     = var.vpc_cidr
  azs          = local.azs
  region       = var.region
  tags         = local.common_tags
}

# =============================================================================
# MODULE: EKS
# Cluster with Graviton (ARM64) node group, Karpenter, KMS encryption
# =============================================================================

module "eks" {
  source = "./modules/eks"

  cluster_name                   = local.cluster_name
  kubernetes_version             = var.kubernetes_version
  vpc_id                         = module.networking.vpc_id
  private_subnet_ids             = module.networking.private_subnet_ids
  cluster_endpoint_public_access = var.cluster_endpoint_public_access

  # Cost-optimized node configuration
  node_instance_types = var.node_instance_types
  node_capacity_type  = var.node_capacity_type
  node_min_size       = var.node_min_size
  node_max_size       = var.node_max_size
  node_desired_size   = var.node_desired_size
  node_disk_size      = var.node_disk_size
  log_retention_days  = var.log_retention_days

  environment = var.environment
  tags        = local.common_tags
}

# =============================================================================
# MODULE: ADDONS
# EKS managed addons (no additional cost)
# =============================================================================

module "addons" {
  source = "./modules/addons"

  cluster_name     = module.eks.cluster_name
  cluster_version  = module.eks.cluster_version
  ebs_csi_role_arn = module.eks.ebs_csi_role_arn
  tags             = local.common_tags
}

# =============================================================================
# MODULE: DNS
# Simplified Route 53 records (no health checks)
# =============================================================================

module "dns" {
  source = "./modules/dns"

  cluster_name     = local.cluster_name
  cluster_endpoint = module.eks.cluster_endpoint
  domain_names     = var.domain_names
  region           = var.region
  tags             = local.common_tags
}

# =============================================================================
# SUPABASE CREDENTIALS — Kubernetes Secret
# Stores the Supabase connection URL for the Laravel app to use
# instead of RDS (saves ~$12/mo).
# =============================================================================

provider "kubernetes" {
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority)

  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    command     = "aws"
    args        = ["eks", "get-token", "--cluster-name", module.eks.cluster_name]
  }
}

resource "kubernetes_namespace_v1" "pool" {
  count = var.create_pool_namespace ? 1 : 0

  metadata {
    name = var.pool_namespace
    labels = {
      "app.kubernetes.io/managed-by" = "terraform"
    }
  }
}

resource "kubernetes_secret_v1" "supabase" {
  count = var.supabase_db_url != "" ? 1 : 0

  metadata {
    name      = "supabase-credentials"
    namespace = var.pool_namespace
  }

  data = {
    DATABASE_URL  = var.supabase_db_url
    DB_CONNECTION = "pgsql"
  }

  type = "Opaque"

  depends_on = [kubernetes_namespace_v1.pool]
}
