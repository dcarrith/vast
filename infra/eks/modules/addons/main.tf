# -----------------------------------------------------------------------------
# EKS Addons Module — Native AWS Resources
# Installs EKS managed addons: vpc-cni, coredns, kube-proxy, ebs-csi-driver
# -----------------------------------------------------------------------------

# -----------------------------------------------------------------------------
# Data Source: Resolve latest compatible addon versions
# -----------------------------------------------------------------------------

data "aws_eks_addon_version" "vpc_cni" {
  addon_name         = "vpc-cni"
  kubernetes_version = var.cluster_version
  most_recent        = true
}

data "aws_eks_addon_version" "coredns" {
  addon_name         = "coredns"
  kubernetes_version = var.cluster_version
  most_recent        = true
}

data "aws_eks_addon_version" "kube_proxy" {
  addon_name         = "kube-proxy"
  kubernetes_version = var.cluster_version
  most_recent        = true
}

data "aws_eks_addon_version" "ebs_csi" {
  addon_name         = "aws-ebs-csi-driver"
  kubernetes_version = var.cluster_version
  most_recent        = true
}

data "aws_eks_addon_version" "pod_identity" {
  addon_name         = "eks-pod-identity-agent"
  kubernetes_version = var.cluster_version
  most_recent        = true
}

# -----------------------------------------------------------------------------
# EKS Pod Identity Agent (required for Pod Identities)
# Must be installed before other addons that use Pod Identity
# -----------------------------------------------------------------------------

resource "aws_eks_addon" "pod_identity" {
  cluster_name  = var.cluster_name
  addon_name    = "eks-pod-identity-agent"
  addon_version = data.aws_eks_addon_version.pod_identity.version

  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  tags = merge(var.tags, {
    Name = "${var.cluster_name}-addon-pod-identity"
  })
}

# -----------------------------------------------------------------------------
# VPC-CNI (Pod Networking)
# -----------------------------------------------------------------------------

resource "aws_eks_addon" "vpc_cni" {
  cluster_name  = var.cluster_name
  addon_name    = "vpc-cni"
  addon_version = data.aws_eks_addon_version.vpc_cni.version

  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  configuration_values = jsonencode({
    env = {
      ENABLE_PREFIX_DELEGATION = "true"
      WARM_PREFIX_TARGET       = "1"
    }
  })

  tags = merge(var.tags, {
    Name = "${var.cluster_name}-addon-vpc-cni"
  })

  depends_on = [aws_eks_addon.pod_identity]
}

# -----------------------------------------------------------------------------
# CoreDNS (Cluster DNS)
# -----------------------------------------------------------------------------

resource "aws_eks_addon" "coredns" {
  cluster_name  = var.cluster_name
  addon_name    = "coredns"
  addon_version = data.aws_eks_addon_version.coredns.version

  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  tags = merge(var.tags, {
    Name = "${var.cluster_name}-addon-coredns"
  })

  depends_on = [aws_eks_addon.pod_identity]
}

# -----------------------------------------------------------------------------
# Kube-Proxy (Network Proxy)
# -----------------------------------------------------------------------------

resource "aws_eks_addon" "kube_proxy" {
  cluster_name  = var.cluster_name
  addon_name    = "kube-proxy"
  addon_version = data.aws_eks_addon_version.kube_proxy.version

  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  tags = merge(var.tags, {
    Name = "${var.cluster_name}-addon-kube-proxy"
  })

  depends_on = [aws_eks_addon.pod_identity]
}

# -----------------------------------------------------------------------------
# EBS CSI Driver (Persistent Volumes)
# Uses Pod Identity for AWS API access (association created in eks module)
# -----------------------------------------------------------------------------

resource "aws_eks_addon" "ebs_csi" {
  cluster_name             = var.cluster_name
  addon_name               = "aws-ebs-csi-driver"
  addon_version            = data.aws_eks_addon_version.ebs_csi.version
  service_account_role_arn = var.ebs_csi_role_arn

  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  tags = merge(var.tags, {
    Name = "${var.cluster_name}-addon-ebs-csi"
  })

  depends_on = [aws_eks_addon.pod_identity]
}
