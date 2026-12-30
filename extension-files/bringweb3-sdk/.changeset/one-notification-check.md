---
"@bringweb3/chrome-extension-kit": patch
---

Send one notification check instead of one per tab when many tabs load at the same time, such as when the browser restores a session, or when every frame reports the same new wallet address. A new wallet address or a new activation still gets its own check. Nothing to change in the extension.
