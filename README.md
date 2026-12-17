# DevIntel Open-Core Power-User Browser Userscripts

Three zero-dependency, MIT-licensed browser userscripts for **Tampermonkey**, **Violentmonkey**, and **GreasyFork** — zero tracking, pure client-side DOM/feed helpers, and 1-click installation.

## 1-Click Install (Raw `.user.js`)

| Userscript | Purpose | 1-Click Install | Pro Upgrade |
|---|---|---|---|
| **Shopify Quick Catalog Peek** | Detects Shopify stores, previews the first 25 SKUs/prices from `/products.json`, and exports a sample CSV. | [Install `shopify-quick-catalog-peek.user.js`](https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/shopify-quick-catalog-peek.user.js) | [ShelfRadar Pro ($19)](https://payhip.com/DevIntelStore) |
| **GitHub KEV CVE Badge** | Scans GitHub issues, PRs, and security advisories for `CVE-YYYY-NNNN+` IDs and flags actively exploited CISA KEV vulnerabilities in red (live CISA / `cisagov/kev-data` feed). | [Install `github-kev-cve-badge.user.js`](https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/github-kev-cve-badge.user.js) | [VS Code KEV & CVE Guard + Enterprise Risk Pack](https://payhip.com/DevIntelStore) |
| **YC Directory CSV Export** | Extracts currently visible startup cards on `ycombinator.com/companies` into an instant UTF-8 CSV download. | [Install `yc-directory-csv-export.user.js`](https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/yc-directory-csv-export.user.js) | [6,416-company YC Master Database ($29)](https://payhip.com/DevIntelStore) |

## Repository Layout

- `shopify-quick-catalog-peek.user.js` — Standalone Tampermonkey/Violentmonkey script
- `github-kev-cve-badge.user.js` — Standalone Tampermonkey/Violentmonkey script
- `yc-directory-csv-export.user.js` — Standalone Tampermonkey/Violentmonkey script
- `lib/parsers.mjs` — Pure, testable helper functions (metadata parser, CSV escaping, Shopify/CVE/YC parsers)
- `test/userscripts.test.mjs` — Node built-in test runner suite (`node --test`)
- `GREASYFORK_SUBMISSION_PACK.md` — Ready-to-paste titles, descriptions, and tags for GreasyFork & OpenUserJS

## Run Unit Tests

Requires Node.js 20+:

```bash
node --test test/userscripts.test.mjs
```

## Privacy & Security

- Zero analytics, telemetry, or third-party tracking requests.
- `github-kev-cve-badge.user.js` only reads public CISA KEV vulnerability JSON (`www.cisa.gov` / `raw.githubusercontent.com/cisagov/kev-data`).
- `shopify-quick-catalog-peek.user.js` only queries the active storefront's own `/products.json`.
- `yc-directory-csv-export.user.js` reads only the currently rendered DOM cards in your browser tab.

## License

MIT — see [LICENSE](./LICENSE).
