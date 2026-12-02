---
"@bringweb3/chrome-extension-kit": minor
---

Country of residence on rewards platforms: the kit stores the country the user declares (the detected one at install, then whatever they pick on the welcome page, the portal or the popup), sends it as `countryOfResidence` on every request so rewards are paid in the asset allowed in that country, and reports a change as a `country_change` event. The welcome page and the portal read and set it with `GET_COUNTRY_OF_RESIDENCE` / `SET_COUNTRY_OF_RESIDENCE`. Nothing to set in the extension.
