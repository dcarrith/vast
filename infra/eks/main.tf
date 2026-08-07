# -----------------------------------------------------------------------------
# Data Sources
# -----------------------------------------------------------------------------

data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

# -----------------------------------------------------------------------------
# Locals
# -----------------------------------------------------------------------------

locals {
  azs          = slice(data.aws_availability_zones.available.names, 0, var.availability_zone_count)
  cluster_name = "${var.cluster_name}-${var.environment}"
  account_id   = data.aws_caller_identity.current.account_id
}

# -----------------------------------------------------------------------------
# VPC
# -----------------------------------------------------------------------------

module "vpc" {
  source = "./modules/vpc"

  vpc_cidr     = var.vpc_cidr
  azs          = local.azs
  cluster_name = local.cluster_name
  environment  = var.environment
  tags         = var.tags
}

# -----------------------------------------------------------------------------
# EKS Cluster
# -----------------------------------------------------------------------------

module "eks" {
  source = "./modules/eks"

  cluster_name                   = local.cluster_name
  kubernetes_version             = var.kubernetes_version
  vpc_id                         = module.vpc.vpc_id
  private_subnet_ids             = module.vpc.private_subnet_ids
  cluster_endpoint_public_access = var.cluster_endpoint_public_access
  cluster_log_types              = var.cluster_log_types
  node_instance_types            = var.node_instance_types
  node_capacity_type             = var.node_capacity_type
  node_min_size                  = var.node_min_size
  node_max_size                  = var.node_max_size
  node_desired_size              = var.node_desired_size
  node_disk_size                 = var.node_disk_size
  environment                    = var.environment
  tags                           = var.tags

  depends_on = [module.vpc]
}

# -----------------------------------------------------------------------------
# EKS Addons
# -----------------------------------------------------------------------------

module "addons" {
  source = "./modules/addons"

  cluster_name        = module.eks.cluster_name
  cluster_version     = module.eks.cluster_version
  ebs_csi_role_arn    = module.eks.ebs_csi_pod_identity_role_arn
  node_group_role_arn = module.eks.node_group_role_arn
  tags                = var.tags

  depends_on = [module.eks]
}

# -----------------------------------------------------------------------------
# DNS (Route 53 Latency Routing)
# -----------------------------------------------------------------------------

module "dns" {
  source = "./modules/dns"
  count  = var.enable_dns_routing && length(var.domain_names) > 0 ? 1 : 0

  domain_names     = var.domain_names
  cluster_endpoint = module.eks.cluster_endpoint
  region           = var.region
  environment      = var.environment
  cluster_name     = local.cluster_name
  tags             = var.tags

  depends_on = [module.eks]
}
