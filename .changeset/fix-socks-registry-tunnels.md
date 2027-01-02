---
"@shadcn/registry": patch
---

Fix registry requests through SOCKS proxies by using the protocol's default port when the URL omits it and establishing TLS for HTTPS origins.
