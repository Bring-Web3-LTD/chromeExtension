# @bringweb3/chrome-extension-kit

## 1.12.0

### Minor Changes

- c254a68: Report a `stand_down` event when the popup is held back on a site because the user arrived through another affiliate: the site's domain (retailer or not, never the full URL), the affiliate parameter or redirect domain that triggered it, and the length of the stand-down. Once per site per stand-down, and not for a user who opted out. Nothing to set in the extension.

### Patch Changes

- e83a139: Send one notification check instead of one per tab when many tabs load at the same time, such as when the browser restores a session, or when every frame reports the same new wallet address. A new wallet address or a new activation still gets its own check. Nothing to change in the extension.
- e74d13f: Deprecate `apiEndpoint: 'sandbox'`: Bring's sandbox environment is shut down. The value is still accepted, with a console warning. Set `apiEndpoint: 'prod'`: the value does not change where requests go, so nothing else changes.

## 1.11.0

### Minor Changes

- 72425ca: Country of residence on rewards platforms: the kit stores the country the user declares (the detected one at install, then whatever they pick on the welcome page, the portal or the popup), sends it as `countryOfResidence` on every request so rewards are paid in the asset allowed in that country, and reports a change as a `country_change` event. The welcome page and the portal read and set it with `GET_COUNTRY_OF_RESIDENCE` / `SET_COUNTRY_OF_RESIDENCE`. Nothing to set in the extension.
- 2fb3724: The popup can change the country of residence: a `SET_COUNTRY_OF_RESIDENCE` from the popup the kit injected is stored like a pick on the welcome page or the portal, and answered back into the popup. Nothing to set in the extension.

## 1.10.1

### Patch Changes

- c66961b: Fetch `/domains` when the stored `originAllowlist` is missing, even while the domains cache is still fresh. After an update from a kit that never wrote the key, the portal iframe was ignored until the old cache expired (up to 48h).

## 1.10.0

### Minor Changes

- ae5e1c0: Optional onboarding flow: `bringInitBackground({ onboarding: { on: true } })` opens Bring's welcome page on first install, `bringInitContentScript({ onboarding: { onWalletClick } })` captures the landing campaign the user came from and pairs it with the install, every request then carries `onboardingCampaignId`, and `getOnboardingUrl()` gives partners the welcome page URLs. `getUserId()` now shares one write between concurrent first calls.
- dfa31ed: Add the `GET_USER_ID` message: the portal, running inside a rewards extension (CAB) with no wallet, asks the kit for the userId created at install and gets a `USER_ID` reply posted to its own origin.

### Patch Changes

- 930aa62: Accessibility (WCAG 2.1 AA): name the injected iframe per surface and hand keyboard focus to it on open
- 1839244: Onboarding: the welcome page's "Go to Rewards" opens the `rewardsUrl` Bring configures per platform, with `cashbackPagePath` as the fallback.

## 1.9.0

### Minor Changes

- a1615db: Add `baseUrl` config, gate the portal relay on the server's `originAllowlist`, and validate `event.origin` on iframe messages.

### Patch Changes

- 9050eb9: Only inject the popup from the top frame - same-origin subframes showed a duplicate
- 68c0759: Stop the notification request storm: WALLET_ADDRESS_UPDATE only triggers a notification check when the address actually changed, and an error response now backs off for an hour instead of retrying on every navigation
- e3f0c06: Drop the uuid dependency: ids now come from crypto.randomUUID() and are validated with a local regex

## 1.8.0

### Minor Changes

- 80bf9a5: Add server-driven navigation hooks enabling flexible event-based automation flows.
- c7aebb8: Iframe URL now built server-side; token moved to URL fragment
- 4b39e3a: Add a storage-gated debug logger gated by the `debugMode` flag (via `bringCache`) with level filtering; route all SDK logs through it.
- e738772: Suppress the popup when an affiliate attribution param is detected on the navigation's redirect chain.

### Patch Changes

- 01035ed: Re-inject the popup when host-page hydration wipes it
- 6c965c9: Remove the legacy 60-day cap on per-site opt-out duration so "forever" opt-outs persist. Expired quiet-domain records are now pruned only when adding records, never on read.
- 6ee9959: Add debug logging across all SDK actions gated by the `debugMode` storage flag.

## 1.7.0

### Minor Changes

- 829080e: Add support for webNavigation, enhancing user experience by making navigation detection more accurate.

## 1.6.4

### Patch Changes

- a4b33e0: fix resizePage func and cleanup for framed mode

## 1.6.3

### Patch Changes

- 5ebf4f3: fix: resolve link trigger inconsistency

## 1.6.2

### Patch Changes

- 24ef774: Removed the automatic change from activated to quiet.

## 1.6.1

### Patch Changes

- 692ce76: quietDomains types handling, iframe styles src

## 1.6.0

### Minor Changes

- 7573ef7: offerbar feature

### Patch Changes

- 7065367: Fix overflow bug for relevantDomains storage helper

## 1.5.2

### Patch Changes

- 71806b4: fix missing break for switch case

## 1.5.1

### Patch Changes

- 0707c44: fix: Bug unable to migrate local storage because of data type

## 1.5.0

### Minor Changes

- e2b9f80: Enable option for walletless rewards
- 32cc9c0: One click solution

## 1.4.4

### Patch Changes

- e60598d: More informative triggers

## 1.4.3

### Patch Changes

- 916b73f: Improve popping speed
- cf971a2: Improve data expiration mechanism

## 1.4.2

### Patch Changes

- a628b15: Remove unnecessary calls to update domains list

## 1.4.1

### Patch Changes

- dbeea72: Prevent popup from popping after activation from Portal

## 1.4.0

### Minor Changes

- 9081329: add disable popup by default feature

## 1.3.11

### Patch Changes

- 8dd7229: Fix default quietDomain time

## 1.3.10

### Patch Changes

- 3ebc217: fix: queit domain time logics

## 1.3.9

### Patch Changes

- d94c938: fixed an issue with quiet domain expiration time
- 3deef5e: fix: quiet domain time logics
- 66a7a5f: fix: 'already activated' expiration time

## 1.3.8

### Patch Changes

- aa39263: add error report

## 1.3.7

### Patch Changes

- 70414cc: handle event with no data

## 1.3.6

### Patch Changes

- d2ec57b: fix missing popups

## 1.3.5

### Patch Changes

- 058809e: add timestamp to requests

## 1.3.4

### Patch Changes

- 7147361: add support for subdomains

## 1.3.3

### Patch Changes

- 6ac9ee2: fix whitelist check

## 1.3.2

### Patch Changes

- a151374: Fix no whitelist usecase

## 1.3.1

### Patch Changes

- 2b63c79: fix relevant domains list not updating

## 1.3.0

### Minor Changes

- b406236: Add option for whitelisted redirect urls

### Patch Changes

- ea6057f: fix notification link
- ed6dcce: Disable http caching for whitelist call

## 1.2.14

### Patch Changes

- 3775261: disable any popup when opted out, fix double sendResponse

## 1.2.13

### Patch Changes

- a1feeeb: id generation

## 1.2.12

### Patch Changes

- 4a10aeb: fix bug error on dev mode

## 1.2.11

### Patch Changes

- e76b67c: handle removing wallet address in case of undefined address

## 1.2.10

### Patch Changes

- 1ae4d4b: make api request interceptor

## 1.2.9

### Patch Changes

- 0f84d26: activate action uses domain instead of url

## 1.2.8

### Patch Changes

- 0fefbd5: quiet domains on close not saving

## 1.2.7

### Patch Changes

- a6b3d7d: Fix bug when navigating inside a website

## 1.2.6

### Patch Changes

- 67071be: Improve notification open page mechanism

## 1.2.5

### Patch Changes

- 1849a9b: Update README file

## 1.2.4

### Patch Changes

- 9d66cdc: Fix frequent updates for relevant domains

## 1.2.3

### Patch Changes

- aabb80e: update docs

## 1.2.2

### Patch Changes

- d5a3509: Fix listeners without sendResponse

## 1.2.1

### Patch Changes

- accb774: Save notification only if need to show it

## 1.2.0

### Minor Changes

- b12a7e5: Switch wallet feature

### Patch Changes

- b12a7e5: More consistent quiet domains after activations
- b12a7e5: Fix notification not showing problem

## 1.1.12

### Patch Changes

- 62d9402: fix getDomain function - won't remove www
- 9f2701c: Add userId

## 1.1.11

### Patch Changes

- 4138ff6: allow localhost for dev mode

## 1.1.10

### Patch Changes

- d418551: update bringInitContentScript interface

## 1.1.9

### Patch Changes

- 99de5c7: fix issue with process object is undefined

## 1.1.8

### Patch Changes

- d36d608: Add github repo

## 1.1.7

### Patch Changes

- a9c3010: fix bug with all_frames parameter and improve url extraction logic

## 1.1.6

### Patch Changes

- 6a226ff: add new option for updating the wallet address with walletAddressUpdateCallback
- 6365df0: update README

## 1.1.5

### Patch Changes

- c41a6b2: fix customEvent listener

## 1.1.4

### Patch Changes

- 3687ff7: fix return type of promptLogin to be void

## 1.1.3

### Patch Changes

- 5225ca7: Update README

## 1.1.2

### Patch Changes

- 621cd7a: Remove the need for iframeEndpoint

## 1.1.1

### Patch Changes

- 2029dac: update README according to last changes

## 1.1.0

### Minor Changes

- 1599073: Add dark theme option

### Patch Changes

- 1599073: tabs chrome API listeners, suport for manifest V2

## 1.0.12

### Patch Changes

- 5851f3b: Update address after login

## 1.0.11

### Patch Changes

- 2eb1803: Fix iframe id

## 1.0.10

### Patch Changes

- 924bba7: Set default alarm timing
- 006224d: Add compitabillity for storage API V2

## 1.0.9

### Patch Changes

- 2496cd3: Fix refetch on case someone clear the storage

## 1.0.8

### Patch Changes

- f529db6: Fix bug with storage naming

## 1.0.7

### Patch Changes

- 37fdf9c: Add prefix to all storage keys

## 1.0.6

### Patch Changes

- feec7cb: Handle unwanted messages from inside the extension

## 1.0.5

### Patch Changes

- e5daa89: Change endpoints and add some customTheme options

## 1.0.4

### Patch Changes

- 4ab2e4b: package.json update
- 4ab2e4b: Fix issue with popup after activation, add version to iframe

## 1.0.3

### Patch Changes

- 60cf2dc: Publish bug fixed

## 1.0.2

### Patch Changes

- 10a19e9: Remove testing flags

## 1.0.1

### Patch Changes

- 9cf057c: Update files on package.json

## 1.0.0

### Major Changes

- fb4c76e: Initial release of @bringweb3/chrome-extension-kit - Chrome Extension Kit from Bringweb3
