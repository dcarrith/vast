output "health_check_id" {
  description = "ID of the Route 53 health check"
  value       = aws_route53_health_check.cluster.id
}

output "dns_records" {
  description = "Map of domain names to their latency routing record FQDNs"
  value = {
    for domain in var.domain_names :
    domain => aws_route53_record.latency[domain].fqdn
  }
}
