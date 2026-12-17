// ==UserScript==
// @name         YC Directory CSV Export (Open-Core)
// @namespace    https://github.com/alexgootvn4-0605/devintel-userscripts
// @version      1.0.0
// @description  Extracts currently visible startup cards on ycombinator.com/companies into an instant CSV download.
// @author       DevIntel
// @license      MIT
// @match        https://www.ycombinator.com/companies*
// @match        https://ycombinator.com/companies*
// @grant        GM_addStyle
// @run-at       document-idle
// @homepageURL  https://github.com/alexgootvn4-0605/devintel-userscripts
// @supportURL   https://github.com/alexgootvn4-0605/devintel-userscripts/issues
// @updateURL    https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/yc-directory-csv-export.user.js
// @downloadURL  https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/yc-directory-csv-export.user.js
// ==/UserScript==

(function () {
  'use strict';

  const PAYHIP_URL = 'https://payhip.com/DevIntelStore';
  const BAR_ID = 'devintel-yc-export-bar';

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

  function normalizeYcCompany(raw) {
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

  function dedupeYcCompanies(companies) {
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

  function ycCompaniesToCsv(companies) {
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

  function extractVisibleYcCompanies() {
    const links = Array.from(document.querySelectorAll('a[href^="/companies/"]')).filter((a) => {
      const href = a.getAttribute('href') || '';
      return /^\/companies\/[^/?#]+$/.test(href) && !href.startsWith('/companies/industry') && !href.startsWith('/companies/batch');
    });

    const records = [];
    for (const anchor of links) {
      const href = anchor.getAttribute('href') || '';
      const url = `https://www.ycombinator.com${href}`;
      const spans = Array.from(anchor.querySelectorAll('span')).map((el) => el.textContent.trim()).filter(Boolean);
      const nameEl = anchor.querySelector('[class*="coName"], span[class*="font-bold"], h2, h3');
      const name = (nameEl?.textContent || spans[0] || '').trim();
      if (!name) continue;

      const pills = Array.from(anchor.querySelectorAll('[class*="pill"], a[href*="batch="], a[href*="industry="], span[class*="rounded"]'))
        .map((el) => el.textContent.trim())
        .filter(Boolean);

      const batchRegex = /^(W|S|F|IK)\d{2}$|^Summer \d{4}$|^Winter \d{4}$|^Fall \d{4}$|^Spring \d{4}$/i;
      const batch = pills.find((p) => batchRegex.test(p)) || spans.find((s) => batchRegex.test(s)) || '';
      const tags = pills.filter((p) => p !== batch);

      const locationEl = anchor.querySelector('[class*="coLocation"]');
      const location = (locationEl?.textContent || spans[1] || '').trim();

      const descEl = anchor.querySelector('[class*="coDescription"]');
      const description = (descEl?.textContent || spans[2] || '').trim();

      records.push({ name, location, batch, description, tags, url });
    }

    return dedupeYcCompanies(records);
  }

  function triggerDownload(filename, content) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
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
    if (document.getElementById('devintel-yc-styles')) return;
    const css = `
      #${BAR_ID} {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 2147483640;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 12px;
        padding: 10px 12px;
        font: 12px/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 12px 30px rgba(2, 6, 23, 0.45);
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-width: 280px;
      }
      #${BAR_ID} .di-yc-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #${BAR_ID} .di-yc-btn {
        background: #f26522;
        color: #ffffff;
        border: none;
        border-radius: 6px;
        padding: 7px 10px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        width: 100%;
      }
      #${BAR_ID} .di-yc-btn:hover {
        background: #ea580c;
      }
      #${BAR_ID} .di-yc-pro {
        color: #fbbf24;
        font-weight: 600;
        text-decoration: none;
        font-size: 11px;
      }
      #${BAR_ID} .di-yc-pro:hover {
        text-decoration: underline;
      }
    `;
    if (typeof GM_addStyle === 'function') {
      GM_addStyle(css);
    } else {
      const style = document.createElement('style');
      style.id = 'devintel-yc-styles';
      style.textContent = css;
      document.head.appendChild(style);
    }
  }

  function mountWidget() {
    injectStyles();
    let bar = document.getElementById(BAR_ID);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = BAR_ID;

      const header = document.createElement('div');
      header.className = 'di-yc-row';

      const title = document.createElement('strong');
      title.textContent = 'YC Visible CSV Export';

      const countEl = document.createElement('span');
      countEl.id = 'devintel-yc-count';
      countEl.style.color = '#94a3b8';

      header.append(title, countEl);

      const exportBtn = document.createElement('button');
      exportBtn.type = 'button';
      exportBtn.className = 'di-yc-btn';
      exportBtn.textContent = 'Download Visible Companies CSV';
      exportBtn.addEventListener('click', () => {
        const rows = extractVisibleYcCompanies();
        if (rows.length === 0) {
          countEl.textContent = '0 cards found';
          return;
        }
        const dateTag = new Date().toISOString().slice(0, 10);
        triggerDownload(`yc-visible-${rows.length}-${dateTag}.csv`, ycCompaniesToCsv(rows));
      });

      const proLink = document.createElement('a');
      proLink.className = 'di-yc-pro';
      proLink.href = PAYHIP_URL;
      proLink.target = '_blank';
      proLink.rel = 'noopener noreferrer';
      proLink.textContent = 'Unlock 6,416-company YC Master Database ($29) →';

      bar.append(header, exportBtn, proLink);
      document.body.appendChild(bar);
    }

    const countEl = document.getElementById('devintel-yc-count');
    if (countEl) {
      countEl.textContent = `${extractVisibleYcCompanies().length} visible`;
    }
  }

  let timer = null;
  function refresh() {
    clearTimeout(timer);
    timer = setTimeout(mountWidget, 300);
  }

  refresh();
  const observer = new MutationObserver(refresh);
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
