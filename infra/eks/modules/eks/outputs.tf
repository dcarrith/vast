output "cluster_name" {
  description = "Name of the EKS cluster"
  value       = aws_eks_cluster.this.name
}

output "cluster_endpoint" {
  description = "Endpoint URL for the EKS API server"
  value       = aws_eks_cluster.this.endpoint
}

output "cluster_arn" {
  description = "ARN of the EKS cluster"
  value       = aws_eks_cluster.this.arn
}

output "cluster_certificate_authority" {
  description = "Base64-encoded certificate authority data"
  value       = aws_eks_cluster.this.certificate_authority[0].data
  sensitive   = true
}

output "cluster_version" {
  description = "Kubernetes version of the cluster"
  value       = aws_eks_cluster.this.version
}

output "cluster_security_group_id" {
  description = "Security group ID of the EKS cluster"
  value       = aws_security_group.cluster.id
}

output "node_group_role_arn" {
  description = "ARN of the node group IAM role"
  value       = aws_iam_role.node.arn
}

output "ebs_csi_pod_identity_role_arn" {
  description = "ARN of the EBS CSI driver Pod Identity role"
  value       = aws_iam_role.ebs_csi.arn
}

output "karpenter_role_arn" {
  description = "ARN of the Karpenter controller Pod Identity role"
  value       = aws_iam_role.karpenter.arn
}

output "karpenter_queue_name" {
  description = "Name of the Karpenter SQS interruption queue"
  value       = aws_sqs_queue.karpenter.name
}

output "kms_key_arn" {
  description = "ARN of the KMS key used for EKS secret encryption"
  value       = aws_kms_key.eks.arn
}
