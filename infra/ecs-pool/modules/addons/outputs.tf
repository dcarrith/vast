# -----------------------------------------------------------------------------
# Addons Module Outputs
# -----------------------------------------------------------------------------

output "vpc_cni_version" {
  description = "Installed VPC CNI addon version"
  value       = aws_eks_addon.vpc_cni.addon_version
}

output "coredns_version" {
  description = "Installed CoreDNS addon version"
  value       = aws_eks_addon.coredns.addon_version
}
