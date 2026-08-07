# Production environment
region       = "us-east-1"
environment  = "prod"
cluster_name = "vast-eks"

vpc_cidr                = "10.2.0.0/16"
availability_zone_count = 3

kubernetes_version             = "1.34"
cluster_endpoint_public_access = false

node_instance_types = ["m6i.xlarge"]
node_capacity_type  = "ON_DEMAND"
node_min_size       = 3
node_max_size       = 10
node_desired_size   = 5
node_disk_size      = 100

enable_dns_routing = true
domain_names       = ["vast.farm"]

tags = {
  Team    = "platform"
  Service = "vast-farm"
}
