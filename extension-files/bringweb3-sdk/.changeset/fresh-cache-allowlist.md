---
"@bringweb3/chrome-extension-kit": patch
---

Fetch `/domains` when the stored `originAllowlist` is missing, even while the domains cache is still fresh. After an update from a kit that never wrote the key, the portal iframe was ignored until the old cache expired (up to 48h).
