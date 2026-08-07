# Security Scan Report

**Generated**: 2026-03-20 16:31:28
**Image**: vast-pool:latest
**OS**: alpine 3.23.3

## Summary

| Severity | Count |
|----------|-------|
| 🔴 CRITICAL | 0 |
| 🟠 HIGH | 4 |
| 🟡 MEDIUM | 4 |
| 🔵 LOW | 0 |
| ⚪ UNKNOWN | 0 |
| **Total** | **8** |

## Scan Targets

| Target | Type | Vulnerabilities |
|--------|------|----------------|
| vast-pool:latest (alpine 3.23.3) | alpine | 0 |
| Node.js | node-pkg | 7 |
| Python | python-pkg | 0 |
| var/www/html/vendor/composer/installed.json | composer-vendor | 1 |

## Vulnerabilities

| CVE | Package | Installed | Fixed | Severity | Description |
|-----|---------|-----------|-------|----------|-------------|
| CVE-2026-33151 | socket.io-parser | 4.2.5 | 3.3.5, 3.4.4, 4.2.6 | HIGH | socket.io allows an unbounded number of binary attachments |
| CVE-2026-1526 | undici | 7.22.0 | 6.24.0, 7.24.0 | HIGH | undici: undici: Denial of Service via unbounded memory consumption during WebSocket permessage-deflate decompression |
| CVE-2026-1528 | undici | 7.22.0 | 6.24.0, 7.24.0 | HIGH | undici: undici: Denial of Service via crafted WebSocket frame with large length |
| CVE-2026-2229 | undici | 7.22.0 | 6.24.0, 7.24.0 | HIGH | undici: Undici: Denial of Service via invalid WebSocket permessage-deflate extension parameter |
| CVE-2026-1525 | undici | 7.22.0 | 6.24.0, 7.24.0 | MEDIUM | undici: Undici: HTTP Request Smuggling and Denial of Service due to duplicate Content-Length headers |
| CVE-2026-1527 | undici | 7.22.0 | 6.24.0, 7.24.0 | MEDIUM | undici: Undici: HTTP header injection and request smuggling vulnerability |
| CVE-2026-2581 | undici | 7.22.0 | 7.24.0 | MEDIUM | undici: Undici: Denial of Service due to uncontrolled resource consumption |
| CVE-2026-30838 | league/commonmark | 2.8.0 | 2.8.1 | MEDIUM | league/commonmark is a PHP Markdown parser. Prior to version 2.8.1, th ... |
