# Staging environment
region       = "us-east-1"
environment  = "staging"
cluster_name = "vast-eks"

vpc_cidr                = "10.1.0.0/16"
availability_zone_count = 3

kubernetes_version             = "1.34"
cluster_endpoint_public_access = false

node_instance_types = ["m6i.large"]
node_capacity_type  = "ON_DEMAND"
node_min_size       = 2
node_max_size       = 5
node_desired_size   = 3
node_disk_size      = 50

enable_dns_routing = false
domain_names       = []

tags = {
  Team    = "platform"
  Service = "vast-farm"
}
