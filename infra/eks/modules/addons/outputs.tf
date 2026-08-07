output "addon_versions" {
  description = "Map of installed addon names to their versions"
  value = {
    pod_identity = aws_eks_addon.pod_identity.addon_version
    vpc_cni      = aws_eks_addon.vpc_cni.addon_version
    coredns      = aws_eks_addon.coredns.addon_version
    kube_proxy   = aws_eks_addon.kube_proxy.addon_version
    ebs_csi      = aws_eks_addon.ebs_csi.addon_version
  }
}
