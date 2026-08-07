variable "domain_names" {
  description = "List of domain names for latency-based routing"
  type        = list(string)
}

variable "cluster_endpoint" {
  description = "EKS cluster API endpoint URL"
  type        = string
}

variable "region" {
  description = "AWS region for the latency routing policy"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "cluster_name" {
  description = "Name of the EKS cluster"
  type        = string
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
