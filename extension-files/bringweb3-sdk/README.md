<a href="https://bring.network/"><img width="200px" src="https://media.bringweb3.io/logos/logo_doc.png"/></a>
<h1>@bringweb3/chrome-extension-kit</h1>

## Description
The @bringweb3/chrome-extension-kit provides a robust, pre-configured framework for adding crypto cashback functionality to Chrome extension wallets.
This SDK is designed for seamless integration and once added to the  wallet, it autonomously handles the full cycle of the crypto cashback from online purchases.

### SDK
This SDK consists of a set of JavaScript files that crypto wallets can integrate into their Chrome extension wallets.
This integration facilitates a seamless addition of cashback features, allowing wallet users to earn crypto cashback on everyday shopping online.
When a user visits supported online retailer websites, the Crypto Cashback system determines eligibility for cashback offers based on the user's location and the website's relevance. If it is a supported merchant/retailer, the user will be able to activate the offer and receive crypto cashback on their purchases.

### Cashback Section
The integration also includes a dedicated Cashback Section in the wallet that is built by the Bring team based on your SDK.
Please provide the SDK to enable users to connect their digital wallets to [Bring](https://bring.network/#contact).
Once integrated, **Bring** will provide a dedicated link to the Cashback Section. You can surface this link within your app to give users quick, seamless access to their personalized rewards and status dashboard.

## Prerequisites
- Node.js >= 14
- Chrome extension manifest >= V2 with required permissions
- Obtain an identifier key from [Bring](https://bring.network/#contact)
- Provide a specific logo for your wallet

##  Installing
### Package
Using npm:
```bash
$ npm install @bringweb3/chrome-extension-kit
```

Using yarn:
```bash
$ yarn add @bringweb3/chrome-extension-kit
```

Using pnpm:
```bash
$ pnpm add @bringweb3/chrome-extension-kit
```

### Manifest
Include this configuration inside your `manifest.json` file:
```json
  "permissions": [
    "storage",
    "tabs",
    "webNavigation",
    "webRequest"
  ],
  "content_scripts": [
    {
      "matches": [
        "<all_urls>"
      ],
      "js": [
        "contentScript.js" // The name of the file importing the bringContentScriptInit
      ],
      "all_frames": true
    }
  ],
  "host_permissions": [
    "http://*/*",
    "https://*/*"
  ]
```

### Content Security Policy
Required only if your `manifest.json` already has a `content_security_policy`. If it doesn't, you don't have to add one: Chrome's default extension CSP (`script-src 'self'; object-src 'self'`) doesn't restrict API calls or frames.

If you do have one, the kit's background calls Bring's API and Bring pages (portal, onboarding) can be embedded in your extension pages, so your policy has to allow Bring's domains and their subdomains. Add these sources to the directives you already have instead of replacing them:
```json
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'; connect-src 'self' https://bringweb3.io https://*.bringweb3.io https://bring.network https://*.bring.network https://rewrds.xyz https://*.rewrds.xyz; frame-src https://bringweb3.io https://*.bringweb3.io https://bring.network https://*.bring.network https://rewrds.xyz https://*.rewrds.xyz"
  }
```
- `*.domain` does not cover the bare domain, so each domain is listed twice.
- If you set `baseUrl` or `whitelistEndpoint`, add their origins to `connect-src` too. If you embed a self-hosted portal, add its origin to `frame-src`.


## Importing
Once the package is installed, you can import the library using `import` or `require` approach:
```js
import { bringInitBackground } from '@bringweb3/chrome-extension-kit';
import { bringInitContentScript } from '@bringweb3/chrome-extension-kit';
```
```js
const { bringInitBackground } = require('@bringweb3/chrome-extension-kit');
const { bringInitContentScript } = require('@bringweb3/chrome-extension-kit');
```

## Example
### background.js
```js

import { bringInitBackground } from '@bringweb3/chrome-extension-kit';

bringInitBackground({
    // ── MANDATORY ────────────────────────
    // identifier key obtained from Bring
    identifier: process.env.PLATFORM_IDENTIFIER,
    apiEndpoint: 'sandbox', // 'sandbox' | 'prod'

    // ── OPTIONAL ─────────────────────────
    // relative path to your Cashback Dashboard inside the extension
    cashbackPagePath: '/wallet/cashback',
    /* Route every Bring API call through your own backend instead of api.bringweb3.io.
       This is the full endpoint — Bring's host and paths are not appended, so every
       request goes to exactly this URL and your backend decides where it goes next.
       Use https: the requests carry your identifier and the user's wallet address.
       A value that isn't a valid URL throws at init. Omit it to use Bring's API directly. */
    baseUrl: 'https://api.partner.com/bring',
    // open Bring's welcome page on first install (see "Onboarding" below)
    onboarding: { on: true },
})
```

### Self-hosted portal
If you host the Bring portal on your own domain, that domain has to be allowed to talk to
the SDK. The allowlist is served by Bring in the `/domains` response — send us the base
domain (e.g. `partner.com`, which covers `rewards.partner.com`) and we'll add it. Matching
is on the host, so the scheme and the path don't matter, but a port does: a portal on a
non-default port has to be listed with it (e.g. `http://localhost:5173`). Nothing to set in
the extension.

On a rewards platform (an extension with no wallet), the portal identifies the user by the
id the kit created at install: it posts `GET_USER_ID` to its own window and the kit answers
with `USER_ID`. Nothing to set in the extension either.

A rewards platform also has the user's country of residence: it decides which asset their
rewards are paid in. The kit keeps it in the extension's storage (the country the user is
detected in at install, then whatever they pick) and sends it as `countryOfResidence` on
every request. The welcome page and the portal read it and send the user's pick by posting
`GET_COUNTRY_OF_RESIDENCE` / `SET_COUNTRY_OF_RESIDENCE` to their own window; the kit answers
with `COUNTRY_OF_RESIDENCE`. Nothing to set in the extension.

### Onboarding (optional)
Opt-in. On first install the kit opens Bring's welcome page in a tab, and if the user came
from a Bring campaign (they passed through our page on the way to the Chrome Web Store),
the kit pairs the install with that campaign: its rewards are paid in the campaign's token,
and every request carries `onboardingCampaignId`. Updates and reloads open nothing (unless
the install-time attempt failed, in which case it is retried on the next start). Without the
`onboarding` options below, nothing changes.

```js
// background.js
bringInitBackground({
    ...,
    onboarding: { on: true },
});
```
```js
// contentScript.js
bringInitContentScript({
    ...,
    onboarding: {
        // Called when the user clicks the wallet button on the welcome page; you decide what it opens.
        onWalletClick: () => {...},
    },
});
```
The welcome page's "Go to Rewards" opens the https rewards URL Bring configured for your
platform, so it can change without a release on your side. Without one it opens `cashbackPagePath`.

To open the welcome page yourself, or embed the start-screen block in your own page, ask
the kit for the URL instead of hardcoding it. Works from any part of the extension once
`bringInitBackground` has run with `onboarding: { on: true }`:
```js
import { getOnboardingUrl } from '@bringweb3/chrome-extension-kit';

const startUrl = await getOnboardingUrl('start'); // the welcome page, open it in a tab
const embedUrl = await getOnboardingUrl('embed'); // the block to put in an iframe
// undefined when your platform has no welcome page
```

### contentScript.js
```js 
import { bringInitContentScript } from "@bringweb3/chrome-extension-kit";

bringInitContentScript({
    // ── MANDATORY ────────────────────────
    // Async function that returns the current user's wallet address
    getWalletAddress: async () => ...,
    // function that prompts the user to log in
    promptLogin: () => {...},

    // ── MANDATORY (pick one) ────────────
    // An optional list of custom events that dispatched when the user's wallet address had changed
    // Don't add it if you are using walletAddressUpdateCallback
    walletAddressListeners: ["customEvent:addressChanged"],
    // An optional function that runs when the user's wallet address had changed and execute the callback
    // Don't add it if you are using walletAddressListeners
    walletAddressUpdateCallback: (callback) => {...},

    // ── OPTIONAL ─────────────────────────
    // 'lower' | 'upper' (defaults to 'lower')
    text: 'lower',
    // 'light' | 'dark' (defaults to 'light')
    theme: 'light',
    // show a switch-wallet button (requires a wallet-change UI)
    switchWallet: true,
    /* needed if you want to host the style file on your own servers.
    styleUrl examples:
      - Single theme: https://media.bringweb3.io/examples/style/theme-single.json
      - Dark & light: https://media.bringweb3.io/examples/style/theme-dual.json
      If not provided (recommended), Bring will host the style. */
    styleUrl: 'https://<your-domain>',
    // handle Bring's welcome page (see "Onboarding" above)
    onboarding: { onWalletClick: () => {...} },
});
```

### Turnoff settings 
```javascript
import { getTurnOff, setTurnOff } from "@bringweb3/chrome-extension-kit";

// Get state example
const current = await getTurnOff()
console.log(current) // true | false

// Set state example
const res = await setTurnOff(true)
console.log(res.isTurnedOff) // true
```

## Contact us
For more information: [contact us](https://bring.network/#contact)