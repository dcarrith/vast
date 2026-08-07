# -----------------------------------------------------------------------------
# DNS Module — Simplified Route 53 (no health checks to save cost)
# Creates CNAME records pointing to the cluster endpoint.
# Kubernetes liveness probes handle health instead of Route 53.
# -----------------------------------------------------------------------------

# Look up existing hosted zones
data "aws_route53_zone" "domains" {
  for_each = toset(var.domain_names)

  name         = each.value
  private_zone = false
}

# -----------------------------------------------------------------------------
# DNS Records — Simple CNAME (no latency routing for single-region)
# Saves ~$0.75/mo by not creating Route 53 health checks.
# -----------------------------------------------------------------------------

resource "aws_route53_record" "api" {
  for_each = toset(var.domain_names)

  zone_id = data.aws_route53_zone.domains[each.value].zone_id
  name    = "api.${each.value}"
  type    = "CNAME"
  ttl     = 300

  records = [replace(var.cluster_endpoint, "https://", "")]
}
