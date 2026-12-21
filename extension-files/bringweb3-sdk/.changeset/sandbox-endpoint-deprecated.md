---
"@bringweb3/chrome-extension-kit": patch
---

Deprecate `apiEndpoint: 'sandbox'`: Bring's sandbox environment is shut down. The value is still accepted, with a console warning. Set `apiEndpoint: 'prod'`: the value does not change where requests go, so nothing else changes.
