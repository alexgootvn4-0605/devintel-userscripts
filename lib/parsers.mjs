/**
 * Pure, dependency-free helper functions shared conceptually and tested against
 * the three DevIntel userscripts.
 */

export const CVE_REGEX = /\bCVE-\d{4}-\d{4,7}\b/gi;

/**
 * Parse a `==UserScript==` metadata block from userscript source text.
 * Multi-valued keys (e.g. `@match`, `@grant`, `@connect`) are stored as arrays
 * when repeated or normalized via `meta.all[key]`.
 *
 * @param {string} source
 * @returns {{ valid: boolean, header: Record<string, string>, all: Record<string, string[]> }}
 */
export function parseUserScriptMeta(source) {
  if (typeof source !== 'string') {
    return { valid: false, header: {}, all: {} };
  }
  const match = source.match(/\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/);
  if (!match) {
    return { valid: false, header: {}, all: {} };
  }

  const header = {};
  const all = {};
  const lines = match[1].split(/\r?\n/);

  for (const rawLine of lines) {
    const lineMatch = rawLine.match(/^\s*\/\/\s*@([A-Za-z0-9_:-]+)\s+(.*?)\s*$/);
    if (!lineMatch) continue;
    const [, key, value] = lineMatch;
    if (!(key in header)) {
      header[key] = value;
    }
    if (!all[key]) {
      all[key] = [];
    }
    all[key].push(value);
  }

  return {
    valid: Boolean(header.name && header.version && all.match?.length),
    header,
    all,
  };
}

/**
 * Escape a single CSV cell per RFC 4180 and neutralize formula-injection prefixes.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function csvEscape(value) {
  if (value === null || value === undefined) return '';
  let str = String(value).replace(/\r?\n/g, ' ').trim();
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Detect whether page signals indicate a Shopify storefront.
 *
 * @param {{ hostname?: string, hasWindowShopify?: boolean, hasShopifyMeta?: boolean, assetUrls?: string[] }} signals
 * @returns {boolean}
 */
export function detectShopifyStore(signals = {}) {
  const { hostname = '', hasWindowShopify = false, hasShopifyMeta = false, assetUrls = [] } = signals;
  if (hasWindowShopify || hasShopifyMeta) return true;
  if (/\.myshopify\.com$/i.test(hostname)) return true;
  return assetUrls.some((url) => /cdn\.shopify\.com|shopifycloud\.com/i.test(String(url)));
}

/**
 * Extract up to `limit` (default 25) SKU/product rows from a Shopify `/products.json` payload.
 *
 * @param {{ products?: Array<Record<string, any>> }} payload
 * @param {number} [limit=25]
 * @returns {Array<{ productId: string, title: string, handle: string, vendor: string, productType: string, sku: string, variantTitle: string, price: string, compareAtPrice: string, available: boolean }>}
 */
export function extractShopifyProductsSummary(payload, limit = 25) {
  const products = Array.isArray(payload?.products) ? payload.products : [];
  const rows = [];

  for (const product of products) {
    if (rows.length >= limit) break;
    const variants = Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants
      : [{}];

    for (const variant of variants) {
      if (rows.length >= limit) break;
      rows.push({
        productId: String(product.id ?? ''),
        title: String(product.title ?? ''),
        handle: String(product.handle ?? ''),
        vendor: String(product.vendor ?? ''),
        productType: String(product.product_type ?? ''),
        sku: String(variant.sku ?? ''),
        variantTitle: String(variant.title ?? 'Default Title'),
        price: String(variant.price ?? ''),
        compareAtPrice: String(variant.compare_at_price ?? ''),
        available: Boolean(variant.available ?? true),
      });
    }
  }

  return rows;
}

/**
 * Serialize extracted Shopify SKU rows into CSV with UTF-8 BOM.
 *
 * @param {ReturnType<typeof extractShopifyProductsSummary>} rows
 * @returns {string}
 */
export function shopifyProductsToCsv(rows) {
  const headers = [
    'product_id',
    'title',
    'handle',
    'vendor',
    'product_type',
    'sku',
    'variant_title',
    'price',
    'compare_at_price',
    'available',
  ];
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(
      [
        csvEscape(row.productId),
        csvEscape(row.title),
        csvEscape(row.handle),
        csvEscape(row.vendor),
        csvEscape(row.productType),
        csvEscape(row.sku),
        csvEscape(row.variantTitle),
        csvEscape(row.price),
        csvEscape(row.compareAtPrice),
        csvEscape(row.available ? 'true' : 'false'),
      ].join(',')
    );
  }
  return `\uFEFF${lines.join('\n')}`;
}

/**
 * Extract unique uppercase CVE IDs (`CVE-YYYY-NNNN+`) from arbitrary text.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function extractCveIds(text) {
  if (typeof text !== 'string' || !text) return [];
  const matches = text.match(CVE_REGEX) || [];
  const seen = new Set();
  const ordered = [];
  for (const raw of matches) {
    const normalized = raw.toUpperCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      ordered.push(normalized);
    }
  }
  return ordered;
}

/**
 * Build a Map<cveId, kevEntry> from CISA KEV JSON feed.
 *
 * @param {{ vulnerabilities?: Array<Record<string, any>> }} kevJson
 * @returns {Map<string, { cveID: string, vendorProject: string, product: string, vulnerabilityName: string, dateAdded: string, dueDate: string, knownRansomwareCampaignUse: string }>}
 */
export function buildKevLookupMap(kevJson) {
  const map = new Map();
  const vulns = Array.isArray(kevJson?.vulnerabilities) ? kevJson.vulnerabilities : [];
  for (const entry of vulns) {
    const id = typeof entry?.cveID === 'string' ? entry.cveID.toUpperCase().trim() : '';
    if (!id) continue;
    map.set(id, {
      cveID: id,
      vendorProject: String(entry.vendorProject ?? ''),
      product: String(entry.product ?? ''),
      vulnerabilityName: String(entry.vulnerabilityName ?? ''),
      dateAdded: String(entry.dateAdded ?? ''),
      dueDate: String(entry.dueDate ?? ''),
      knownRansomwareCampaignUse: String(entry.knownRansomwareCampaignUse ?? 'Unknown'),
    });
  }
  return map;
}

/**
 * Classify a list of CVE IDs against the CISA KEV map.
 *
 * @param {string[]} cveIds
 * @param {Map<string, any>} kevMap
 * @returns {Array<{ cveId: string, isKev: boolean, kevEntry: any | null }>}
 */
export function classifyCves(cveIds, kevMap) {
  return cveIds.map((rawId) => {
    const cveId = String(rawId).toUpperCase();
    const kevEntry = kevMap instanceof Map ? kevMap.get(cveId) ?? null : null;
    return {
      cveId,
      isKev: Boolean(kevEntry),
      kevEntry,
    };
  });
}

/**
 * Normalize a parsed YC company card object.
 *
 * @param {{ name?: string, location?: string, batch?: string, description?: string, tags?: string[], url?: string }} raw
 * @returns {{ name: string, location: string, batch: string, description: string, tags: string, url: string }}
 */
export function normalizeYcCompany(raw = {}) {
  const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
  const tagsList = Array.isArray(raw.tags)
    ? raw.tags.map(clean).filter(Boolean)
    : clean(raw.tags)
        .split(/[|,]/)
        .map((s) => s.trim())
        .filter(Boolean);

  return {
    name: clean(raw.name),
    location: clean(raw.location),
    batch: clean(raw.batch),
    description: clean(raw.description),
    tags: tagsList.join(' | '),
    url: clean(raw.url),
  };
}

/**
 * Deduplicate YC companies by profile URL or lowercased name.
 *
 * @param {Array<ReturnType<typeof normalizeYcCompany>>} companies
 * @returns {Array<ReturnType<typeof normalizeYcCompany>>}
 */
export function dedupeYcCompanies(companies) {
  const seen = new Set();
  const result = [];
  for (const item of companies) {
    const norm = normalizeYcCompany(item);
    if (!norm.name) continue;
    const key = (norm.url || norm.name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(norm);
  }
  return result;
}

/**
 * Serialize YC company rows to CSV with UTF-8 BOM.
 *
 * @param {Array<ReturnType<typeof normalizeYcCompany>>} companies
 * @returns {string}
 */
export function ycCompaniesToCsv(companies) {
  const deduped = dedupeYcCompanies(companies);
  const headers = ['name', 'batch', 'location', 'description', 'tags', 'yc_url'];
  const lines = [headers.join(',')];
  for (const c of deduped) {
    lines.push(
      [
        csvEscape(c.name),
        csvEscape(c.batch),
        csvEscape(c.location),
        csvEscape(c.description),
        csvEscape(c.tags),
        csvEscape(c.url),
      ].join(',')
    );
  }
  return `\uFEFF${lines.join('\n')}`;
}
