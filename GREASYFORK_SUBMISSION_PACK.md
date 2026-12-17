# GreasyFork & OpenUserJS Submission Pack

Ready-to-paste metadata, descriptions, and category tags for publishing all 3 userscripts.

---

## 1. Shopify Quick Catalog Peek (Open-Core)

- **Source URL:** `https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/shopify-quick-catalog-peek.user.js`
- **GreasyFork Title:** `Shopify Quick Catalog Peek — Preview 25 SKUs & Export Sample CSV`
- **Tags / Keywords:** `shopify`, `ecommerce`, `products.json`, `csv-export`, `catalog`
- **Category:** Shopping / Developer Tools
- **License:** `MIT`
- **Description:**
  > Automatically detects Shopify storefronts (both `*.myshopify.com` and custom domains), adds a lightweight floating **Peek Catalog JSON / Export Sample** button in the bottom-right corner, previews the first 25 SKUs/variants/prices from `/products.json` in a clean table modal, and lets you export a sample CSV or raw JSON in one click.
  >
  > **Zero tracking.** Runs 100% locally in your browser against the storefront's public `/products.json`.
  >
  > Need full paginated store scraping, price change alerts, and bulk store exports? Upgrade to **ShelfRadar Pro ($19)** at `https://payhip.com/DevIntelStore`.

---

## 2. GitHub KEV CVE Badge (CISA Exploited Alert)

- **Source URL:** `https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/github-kev-cve-badge.user.js`
- **GreasyFork Title:** `GitHub KEV CVE Badge — Highlight CISA Exploited CVEs in Issues, PRs & Advisories`
- **Tags / Keywords:** `github`, `security`, `cve`, `cisa-kev`, `vulnerability`, `appsec`
- **Category:** Developer Tools / Security
- **License:** `MIT`
- **Description:**
  > Scans GitHub issues, pull requests, and security advisories (`github.com/*/*/issues*`, `pull/*`, `security/advisories*`, `/advisories*`) for `CVE-YYYY-NNNN+` identifiers and cross-references them against the live CISA Known Exploited Vulnerabilities (KEV) catalog via `GM_xmlhttpRequest` with automatic `cisagov/kev-data` fallback and 6-hour local caching.
  >
  > Actively exploited KEV vulnerabilities are flagged inline with a high-contrast red **CISA KEV EXPLOITED** badge and summarized in a bottom-right alert drawer showing vendor, product, remediation due date, and ransomware campaign status.
  >
  > Want continuous CVE & CISA KEV scanning directly inside VS Code and CI/CD? Check out **VS Code KEV & CVE Guard** + **Enterprise Risk Pack** at `https://payhip.com/DevIntelStore`.

---

## 3. YC Directory CSV Export (Open-Core)

- **Source URL:** `https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/yc-directory-csv-export.user.js`
- **GreasyFork Title:** `YC Directory CSV Export — Download Visible Y Combinator Companies`
- **Tags / Keywords:** `ycombinator`, `yc`, `startups`, `csv`, `export`, `lead-gen`
- **Category:** Productivity / Data Export
- **License:** `MIT`
- **Description:**
  > Adds a compact floating widget on `ycombinator.com/companies` that counts currently visible startup cards and exports them into a clean, formula-safe UTF-8 CSV file (`name`, `batch`, `location`, `description`, `tags`, `yc_url`) in one click.
  >
  > **Zero tracking.** Reads only the startup cards currently rendered in your browser tab.
  >
  > Need the complete, pre-cleaned **6,416-company YC Master Database ($29)** with all batches and enriched metadata? Grab it at `https://payhip.com/DevIntelStore`.
