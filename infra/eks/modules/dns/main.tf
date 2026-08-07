# -----------------------------------------------------------------------------
# DNS Module — Route 53 Latency-Based Routing
# Creates latency-based DNS records for each domain, enabling geo-distributed
# traffic routing to the nearest EKS cluster.
# -----------------------------------------------------------------------------

# -----------------------------------------------------------------------------
# Look up existing hosted zones for each domain
# -----------------------------------------------------------------------------

data "aws_route53_zone" "domains" {
  for_each = toset(var.domain_names)

  name         = each.value
  private_zone = false
}

# -----------------------------------------------------------------------------
# Health Check (per-region cluster endpoint)
# -----------------------------------------------------------------------------

resource "aws_route53_health_check" "cluster" {
  fqdn              = replace(var.cluster_endpoint, "https://", "")
  port              = 443
  type              = "HTTPS"
  resource_path     = "/readyz"
  failure_threshold = 3
  request_interval  = 30
  measure_latency   = true

  tags = merge(var.tags, {
    Name = "${var.cluster_name}-health-check-${var.region}"
  })
}

# -----------------------------------------------------------------------------
# Latency-Based DNS Records
# For each domain, creates a latency routing record pointing to the cluster
# endpoint. When deployed in multiple regions, Route 53 automatically routes
# users to the nearest healthy cluster.
# -----------------------------------------------------------------------------

resource "aws_route53_record" "latency" {
  for_each = toset(var.domain_names)

  zone_id = data.aws_route53_zone.domains[each.value].zone_id
  name    = "api.${each.value}"
  type    = "CNAME"
  ttl     = 60

  latency_routing_policy {
    region = var.region
  }

  set_identifier  = "${var.cluster_name}-${var.region}"
  records         = [replace(var.cluster_endpoint, "https://", "")]
  health_check_id = aws_route53_health_check.cluster.id
}
