# -----------------------------------------------------------------------------
# Root Module Outputs
# -----------------------------------------------------------------------------

# --- Networking ---

output "vpc_id" {
  description = "VPC ID"
  value       = module.networking.vpc_id
}

output "private_subnet_ids" {
  description = "Private subnet IDs"
  value       = module.networking.private_subnet_ids
}

output "public_subnet_ids" {
  description = "Public subnet IDs"
  value       = module.networking.public_subnet_ids
}

# --- EKS ---

output "cluster_name" {
  description = "EKS cluster name"
  value       = module.eks.cluster_name
}

output "cluster_endpoint" {
  description = "EKS cluster API endpoint"
  value       = module.eks.cluster_endpoint
}

output "cluster_certificate_authority" {
  description = "Base64-encoded CA certificate"
  value       = module.eks.cluster_certificate_authority
  sensitive   = true
}

# --- Kubeconfig helper ---

output "configure_kubectl" {
  description = "Command to configure kubectl"
  value       = "aws eks update-kubeconfig --region ${var.region} --name ${module.eks.cluster_name}"
}

# --- DNS ---

output "api_fqdns" {
  description = "API DNS records created"
  value       = module.dns.api_fqdns
}

# --- Cost Summary ---

output "estimated_monthly_cost" {
  description = "Estimated monthly cost breakdown"
  value = {
    eks_control_plane = "$72.00"
    nodes             = "${var.node_desired_size}x ${join(", ", var.node_instance_types)} @ ON_DEMAND"
    nat_gateways      = "1x ($32.40)"
    database          = "Supabase Free Tier ($0.00)"
    total_estimate    = "~$160/mo"
  }
}
