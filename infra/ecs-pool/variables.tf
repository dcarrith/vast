# -----------------------------------------------------------------------------
# Root Module Variables — Cost-Optimized Defaults
# -----------------------------------------------------------------------------

# --- General ---

variable "region" {
  description = "AWS region for all resources"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Environment must be one of: dev, staging, prod."
  }
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "vast-pool"
}

# --- Networking ---

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zone_count" {
  description = "Number of AZs to use (2 minimum for EKS)"
  type        = number
  default     = 2
}

# --- EKS ---

variable "kubernetes_version" {
  description = "Kubernetes version for the EKS cluster"
  type        = string
  default     = "1.32"
}

variable "cluster_endpoint_public_access" {
  description = "Whether the cluster API is publicly accessible"
  type        = bool
  default     = true
}

variable "node_instance_types" {
  description = "Instance types for worker nodes (Graviton recommended)"
  type        = list(string)
  default     = ["t4g.medium"] # $0.0336/hr — 65% cheaper than m6i.large
}

variable "node_capacity_type" {
  description = "ON_DEMAND or SPOT"
  type        = string
  default     = "ON_DEMAND"
}

variable "node_min_size" {
  description = "Minimum number of worker nodes"
  type        = number
  default     = 1
}

variable "node_max_size" {
  description = "Maximum number of worker nodes"
  type        = number
  default     = 4
}

variable "node_desired_size" {
  description = "Desired number of worker nodes"
  type        = number
  default     = 2
}

variable "node_disk_size" {
  description = "EBS volume size per node in GB"
  type        = number
  default     = 20
}

variable "log_retention_days" {
  description = "CloudWatch log retention (7 days saves cost vs 90)"
  type        = number
  default     = 7
}

# --- DNS ---

variable "domain_names" {
  description = "Domain names for Route 53 DNS records"
  type        = list(string)
  default     = []
}

# --- Supabase ---

variable "supabase_db_url" {
  description = "Supabase PostgreSQL connection URL (leave empty to skip)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "pool_namespace" {
  description = "Kubernetes namespace for pool workloads"
  type        = string
  default     = "vast-pool"
}

variable "create_pool_namespace" {
  description = "Whether to create the pool namespace"
  type        = bool
  default     = true
}
