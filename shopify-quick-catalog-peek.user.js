// ==UserScript==
// @name         Shopify Quick Catalog Peek (Open-Core)
// @namespace    https://github.com/alexgootvn4-0605/devintel-userscripts
// @version      1.0.0
// @description  Detects Shopify storefronts, previews the first 25 SKUs/prices from /products.json, and exports a sample CSV.
// @author       DevIntel
// @license      MIT
// @match        https://*/*
// @match        http://*/*
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      self
// @run-at       document-idle
// @homepageURL  https://github.com/alexgootvn4-0605/devintel-userscripts
// @supportURL   https://github.com/alexgootvn4-0605/devintel-userscripts/issues
// @updateURL    https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/shopify-quick-catalog-peek.user.js
// @downloadURL  https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/shopify-quick-catalog-peek.user.js
// ==/UserScript==

(function () {
  'use strict';

  const PAYHIP_URL = 'https://payhip.com/DevIntelStore';
  const MAX_SAMPLE_ROWS = 25;
  const BADGE_ID = 'devintel-shopify-peek-badge';
  const MODAL_ID = 'devintel-shopify-peek-modal';

  function detectShopifyStore(signals) {
    if (signals.hasWindowShopify || signals.hasShopifyMeta) return true;
    if (/\.myshopify\.com$/i.test(signals.hostname || '')) return true;
    return (signals.assetUrls || []).some((u) => /cdn\.shopify\.com|shopifycloud\.com/i.test(String(u)));
  }

  function isCurrentPageShopify() {
    const hasWindowShopify = typeof window.Shopify === 'object' && window.Shopify !== null;
    const hasShopifyMeta = Boolean(
      document.querySelector('meta[name="shopify-digital-wallet"], meta[name="shopify-checkout-api-token"], link[href*="cdn.shopify.com"]')
    );
    const assetUrls = Array.from(document.querySelectorAll('script[src], link[href]')).map(
      (el) => el.getAttribute('src') || el.getAttribute('href') || ''
    );
    return detectShopifyStore({
      hostname: window.location.hostname,
      hasWindowShopify,
      hasShopifyMeta,
      assetUrls,
    });
  }

  function csvEscape(value) {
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

  function extractShopifyProductsSummary(payload, limit = MAX_SAMPLE_ROWS) {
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

  function shopifyProductsToCsv(rows) {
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

  function fetchProductsJson() {
    const url = `${window.location.origin}/products.json?limit=${MAX_SAMPLE_ROWS}`;
    return fetch(url, { credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .catch((fetchErr) => {
        if (typeof GM_xmlhttpRequest !== 'function') throw fetchErr;
        return new Promise((resolve, reject) => {
          GM_xmlhttpRequest({
            method: 'GET',
            url,
            onload: (resp) => {
              if (resp.status >= 200 && resp.status < 300) {
                try {
                  resolve(JSON.parse(resp.responseText));
                } catch (err) {
                  reject(err);
                }
              } else {
                reject(new Error(`HTTP ${resp.status}`));
              }
            },
            onerror: () => reject(fetchErr),
          });
        });
      });
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }

  function injectStyles() {
    const css = `
      #${BADGE_ID} {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 2147483640;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 9999px;
        padding: 9px 14px;
        font: 600 12px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        cursor: pointer;
        box-shadow: 0 10px 25px rgba(2, 6, 23, 0.35);
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      #${BADGE_ID}:hover {
        background: #1e293b;
        border-color: #38bdf8;
      }
      #${BADGE_ID} .di-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #22c55e;
        display: inline-block;
      }
      #${MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(15, 23, 42, 0.68);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #${MODAL_ID} .di-card {
        width: min(960px, 100%);
        max-height: 86vh;
        background: #0b1120;
        color: #e2e8f0;
        border: 1px solid #334155;
        border-radius: 12px;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
      }
      #${MODAL_ID} .di-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1px solid #1e293b;
        gap: 12px;
      }
      #${MODAL_ID} .di-title {
        font-size: 14px;
        font-weight: 700;
        color: #f8fafc;
      }
      #${MODAL_ID} .di-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      #${MODAL_ID} .di-btn {
        background: #1e293b;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 6px;
        padding: 6px 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
      }
      #${MODAL_ID} .di-btn-primary {
        background: #0284c7;
        border-color: #0ea5e9;
      }
      #${MODAL_ID} .di-body {
        overflow: auto;
        padding: 12px 18px;
        flex: 1;
      }
      #${MODAL_ID} table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
      }
      #${MODAL_ID} th, #${MODAL_ID} td {
        text-align: left;
        padding: 7px 8px;
        border-bottom: 1px solid #1e293b;
        vertical-align: top;
      }
      #${MODAL_ID} th {
        color: #94a3b8;
        font-weight: 600;
        position: sticky;
        top: 0;
        background: #0b1120;
      }
      #${MODAL_ID} .di-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 18px;
        background: #0f172a;
        border-top: 1px solid #1e293b;
        font-size: 12px;
        gap: 12px;
        flex-wrap: wrap;
      }
      #${MODAL_ID} .di-pro-link {
        background: #f59e0b;
        color: #0f172a;
        font-weight: 700;
        padding: 7px 12px;
        border-radius: 6px;
        text-decoration: none;
      }
    `;
    if (typeof GM_addStyle === 'function') {
      GM_addStyle(css);
    } else {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.appendChild(style);
    }
  }

  function renderModal(payload, rows) {
    const existing = document.getElementById(MODAL_ID);
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = MODAL_ID;

    const card = document.createElement('div');
    card.className = 'di-card';

    const header = document.createElement('div');
    header.className = 'di-header';

    const title = document.createElement('div');
    title.className = 'di-title';
    title.textContent = `${window.location.hostname} — First ${rows.length} SKUs (/products.json)`;

    const actions = document.createElement('div');
    actions.className = 'di-actions';

    const csvBtn = document.createElement('button');
    csvBtn.type = 'button';
    csvBtn.className = 'di-btn di-btn-primary';
    csvBtn.textContent = 'Export Sample CSV';
    csvBtn.addEventListener('click', () => {
      const slug = window.location.hostname.replace(/[^a-z0-9.-]/gi, '_');
      triggerDownload(`${slug}-sample-25-skus.csv`, shopifyProductsToCsv(rows), 'text/csv;charset=utf-8');
    });

    const jsonBtn = document.createElement('button');
    jsonBtn.type = 'button';
    jsonBtn.className = 'di-btn';
    jsonBtn.textContent = 'Download JSON';
    jsonBtn.addEventListener('click', () => {
      const slug = window.location.hostname.replace(/[^a-z0-9.-]/gi, '_');
      triggerDownload(`${slug}-products-sample.json`, JSON.stringify(payload, null, 2), 'application/json');
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'di-btn';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => overlay.remove());

    actions.append(csvBtn, jsonBtn, closeBtn);
    header.append(title, actions);

    const body = document.createElement('div');
    body.className = 'di-body';

    if (rows.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'No public items found at /products.json (storefront may restrict catalog JSON).';
      body.appendChild(empty);
    } else {
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      for (const col of ['#', 'Product', 'Variant', 'SKU', 'Price', 'Compare At', 'Vendor', 'In Stock']) {
        const th = document.createElement('th');
        th.textContent = col;
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      rows.forEach((row, index) => {
        const tr = document.createElement('tr');
        const cells = [
          String(index + 1),
          row.title,
          row.variantTitle,
          row.sku || '—',
          row.price || '—',
          row.compareAtPrice || '—',
          row.vendor || '—',
          row.available ? 'Yes' : 'No',
        ];
        for (const val of cells) {
          const td = document.createElement('td');
          td.textContent = val;
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      body.appendChild(table);
    }

    const footer = document.createElement('div');
    footer.className = 'di-footer';

    const note = document.createElement('span');
    note.textContent = 'Open-core preview (25 SKUs). Need full paginated store catalog scraping, price alerts & bulk CSV?';

    const proLink = document.createElement('a');
    proLink.className = 'di-pro-link';
    proLink.href = PAYHIP_URL;
    proLink.target = '_blank';
    proLink.rel = 'noopener noreferrer';
    proLink.textContent = 'Get ShelfRadar Pro ($19)';

    footer.append(note, proLink);
    card.append(header, body, footer);
    overlay.appendChild(card);

    overlay.addEventListener('click', (evt) => {
      if (evt.target === overlay) overlay.remove();
    });

    document.body.appendChild(overlay);
  }

  function mountBadge() {
    if (document.getElementById(BADGE_ID)) return;
    injectStyles();

    const btn = document.createElement('button');
    btn.id = BADGE_ID;
    btn.type = 'button';

    const dot = document.createElement('span');
    dot.className = 'di-dot';
    const label = document.createElement('span');
    label.textContent = 'Peek Catalog JSON / Export Sample';

    btn.append(dot, label);
    btn.addEventListener('click', async () => {
      label.textContent = 'Loading /products.json...';
      btn.disabled = true;
      try {
        const payload = await fetchProductsJson();
        const rows = extractShopifyProductsSummary(payload, MAX_SAMPLE_ROWS);
        renderModal(payload, rows);
      } catch (err) {
        renderModal({ products: [] }, []);
        const cardBody = document.querySelector(`#${MODAL_ID} .di-body p`);
        if (cardBody) {
          cardBody.textContent = `Could not fetch /products.json (${err?.message || 'blocked'}).`;
        }
      } finally {
        label.textContent = 'Peek Catalog JSON / Export Sample';
        btn.disabled = false;
      }
    });

    document.body.appendChild(btn);
  }

  if (isCurrentPageShopify()) {
    mountBadge();
  }
})();
