# Development environment
region       = "us-east-1"
environment  = "dev"
cluster_name = "vast-eks"

vpc_cidr                = "10.0.0.0/16"
availability_zone_count = 3

kubernetes_version             = "1.34"
cluster_endpoint_public_access = true # Allow public access in dev for easier debugging

node_instance_types = ["t3.medium"]
node_capacity_type  = "ON_DEMAND"
node_min_size       = 1
node_max_size       = 3
node_desired_size   = 2
node_disk_size      = 30

enable_dns_routing = false
domain_names       = []

tags = {
  Team    = "platform"
  Service = "vast-farm"
}
