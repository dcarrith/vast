# Network Vulnerability Scan Report

**Scanner**: nuclei
**Version**: ?
**Timestamp**: 2026-03-20T20:51:17.104832+00:00
**Targets Scanned**: ?

## Summary

| Severity | Count |
|----------|-------|
| 🔴 CRITICAL | 0 |
| 🟠 HIGH | 0 |
| 🟡 MEDIUM | 0 |
| 🔵 LOW | 2 |
| ℹ️ INFO | 12 |
| **Total** | **14** |

## Targets

| Host | Total | Critical | High | Medium | Low | Info |
|------|-------|----------|------|--------|-----|------|
| mcpch.ai | 5 | 0 | 0 | 0 | 2 | 3 |
| vast-web.vast.svc.cluster.local | 5 | 0 | 0 | 0 | 0 | 5 |
| vast.farm | 3 | 0 | 0 | 0 | 0 | 3 |
| ingress-nginx-controller.ingress-nginx.svc.cluster.local | 1 | 0 | 0 | 0 | 0 | 1 |

## Findings

| Template | Name | Severity | Target |
|----------|------|----------|--------|
| shellscripts | Public shellscripts | LOW | https://mcpch.ai/install.sh |
| python-requirements-disclosure | Python Requirements File Disclosure | LOW | https://mcpch.ai/requirements.txt |
| cookies-without-httponly | Cookies without HttpOnly attribute - Detect | INFO | vast-web.vast.svc.cluster.local |
| waf-detect | WAF Detection | INFO | http://ingress-nginx-controller.ingress-nginx.svc.cluster.local |
| waf-detect | WAF Detection | INFO | https://vast.farm |
| waf-detect | WAF Detection | INFO | https://mcpch.ai |
| waf-detect | WAF Detection | INFO | http://vast-web.vast.svc.cluster.local |
| waf-detect | WAF Detection | INFO | http://vast-web.vast.svc.cluster.local |
| waf-detect | WAF Detection | INFO | http://vast-web.vast.svc.cluster.local |
| waf-detect | WAF Detection | INFO | http://vast-web.vast.svc.cluster.local |
| tls-version | TLS Version - Detect | INFO | vast.farm:443 |
| tls-version | TLS Version - Detect | INFO | vast.farm:443 |
| tls-version | TLS Version - Detect | INFO | mcpch.ai:443 |
| tls-version | TLS Version - Detect | INFO | mcpch.ai:443 |
