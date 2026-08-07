# -----------------------------------------------------------------------------
# DNS Module Outputs
# -----------------------------------------------------------------------------

output "api_fqdns" {
  description = "Map of domain names to their API FQDN records"
  value       = { for k, v in aws_route53_record.api : k => v.fqdn }
}
