import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  parseUserScriptMeta,
  csvEscape,
  detectShopifyStore,
  extractShopifyProductsSummary,
  shopifyProductsToCsv,
  extractCveIds,
  buildKevLookupMap,
  classifyCves,
  normalizeYcCompany,
  dedupeYcCompanies,
  ycCompaniesToCsv,
} from '../lib/parsers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const EXPECTED_SCRIPTS = [
  {
    file: 'shopify-quick-catalog-peek.user.js',
    requiredMatches: ['https://*/*', 'http://*/*'],
    requiredStrings: ['https://payhip.com/DevIntelStore', 'ShelfRadar Pro', '/products.json'],
  },
  {
    file: 'github-kev-cve-badge.user.js',
    requiredMatches: [
      'https://github.com/*/*/issues*',
      'https://github.com/*/*/pull/*',
      'https://github.com/*/*/security/advisories*',
      'https://github.com/advisories*',
    ],
    requiredStrings: [
      'https://payhip.com/DevIntelStore',
      'VS Code KEV & CVE Guard',
      'Enterprise Risk Pack',
      'cisagov/kev-data',
    ],
  },
  {
    file: 'yc-directory-csv-export.user.js',
    requiredMatches: [
      'https://www.ycombinator.com/companies*',
      'https://ycombinator.com/companies*',
    ],
    requiredStrings: [
      'https://payhip.com/DevIntelStore',
      '6,416-company YC Master Database',
    ],
  },
];

const TRACKING_PATTERNS = [
  /google-analytics\.com/i,
  /googletagmanager\.com/i,
  /mixpanel\.com/i,
  /segment\.io|segment\.com/i,
  /hotjar\.com/i,
  /amplitude\.com/i,
  /posthog\.com/i,
  /plausible\.io/i,
];

test('All .user.js files have valid UserScript metadata, MIT license, syntax, and zero tracking', async () => {
  for (const spec of EXPECTED_SCRIPTS) {
    const filePath = path.join(ROOT, spec.file);
    const source = await fs.readFile(filePath, 'utf8');

    // Valid JavaScript syntax check
    assert.doesNotThrow(() => new vm.Script(source, { filename: spec.file }));

    const meta = parseUserScriptMeta(source);
    assert.equal(meta.valid, true, `${spec.file} metadata block must be valid`);
    assert.equal(meta.header.license, 'MIT', `${spec.file} must use MIT license`);
    assert.ok(meta.header.name, `${spec.file} must define @name`);
    assert.ok(meta.header.namespace, `${spec.file} must define @namespace`);
    assert.match(meta.header.version, /^\d+\.\d+\.\d+$/, `${spec.file} must use semver @version`);
    assert.ok(meta.header.description?.length > 15, `${spec.file} must define @description`);
    assert.equal(
      meta.header.downloadURL,
      `https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/${spec.file}`
    );
    assert.equal(
      meta.header.updateURL,
      `https://raw.githubusercontent.com/alexgootvn4-0605/devintel-userscripts/main/${spec.file}`
    );

    for (const matchRule of spec.requiredMatches) {
      assert.ok(
        meta.all.match.includes(matchRule),
        `${spec.file} missing @match ${matchRule}`
      );
    }

    for (const token of spec.requiredStrings) {
      assert.ok(source.includes(token), `${spec.file} missing expected token: ${token}`);
    }

    for (const tracker of TRACKING_PATTERNS) {
      assert.equal(tracker.test(source), false, `${spec.file} matched tracking pattern ${tracker}`);
    }
  }
});

test('parseUserScriptMeta handles invalid inputs gracefully', () => {
  assert.deepEqual(parseUserScriptMeta(''), { valid: false, header: {}, all: {} });
  assert.deepEqual(parseUserScriptMeta(null), { valid: false, header: {}, all: {} });
  assert.equal(parseUserScriptMeta('// ==UserScript==\n// @name Only\n// ==/UserScript==').valid, false);
});

test('csvEscape escapes commas, quotes, newlines, and formula prefixes', () => {
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('a, b'), '"a, b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvEscape('+cmd'), "'+cmd");
  assert.equal(csvEscape('line1\nline2'), 'line1 line2');
});

test('detectShopifyStore identifies Shopify storefronts and ignores generic pages', () => {
  assert.equal(detectShopifyStore({ hasWindowShopify: true }), true);
  assert.equal(detectShopifyStore({ hasShopifyMeta: true }), true);
  assert.equal(detectShopifyStore({ hostname: 'demo.myshopify.com' }), true);
  assert.equal(detectShopifyStore({ assetUrls: ['https://cdn.shopify.com/s/files/1/theme.js'] }), true);
  assert.equal(detectShopifyStore({ hostname: 'example.com', assetUrls: ['https://cdn.example.com/app.js'] }), false);
});

test('extractShopifyProductsSummary caps at 25 rows and shopifyProductsToCsv formats CSV', () => {
  const products = Array.from({ length: 30 }, (_, idx) => ({
    id: 1000 + idx,
    title: `Widget ${idx + 1}`,
    handle: `widget-${idx + 1}`,
    vendor: 'Acme',
    product_type: 'Gear',
    variants: [
      {
        sku: `SKU-${idx + 1}`,
        title: 'Default',
        price: '19.99',
        compare_at_price: '29.99',
        available: idx % 2 === 0,
      },
    ],
  }));

  const summary = extractShopifyProductsSummary({ products }, 25);
  assert.equal(summary.length, 25);
  assert.equal(summary[0].sku, 'SKU-1');
  assert.equal(summary[24].sku, 'SKU-25');

  const csv = shopifyProductsToCsv(summary);
  assert.ok(csv.startsWith('\uFEFFproduct_id,title,handle,vendor,product_type,sku,variant_title,price,compare_at_price,available'));
  assert.equal(csv.split('\n').length, 26);
});

test('extractCveIds extracts deduplicated uppercase CVEs and classifyCves flags KEV matches', () => {
  const text = 'Patched cve-2021-44228, CVE-2024-3094, and duplicate CVE-2021-44228 plus CVE-2023-23397.';
  const ids = extractCveIds(text);
  assert.deepEqual(ids, ['CVE-2021-44228', 'CVE-2024-3094', 'CVE-2023-23397']);

  const kevMap = buildKevLookupMap({
    vulnerabilities: [
      {
        cveID: 'CVE-2021-44228',
        vendorProject: 'Apache',
        product: 'Log4j2',
        vulnerabilityName: 'Log4Shell',
        dateAdded: '2021-12-10',
        dueDate: '2021-12-24',
        knownRansomwareCampaignUse: 'Known',
      },
    ],
  });

  const classified = classifyCves(ids, kevMap);
  assert.equal(classified[0].isKev, true);
  assert.equal(classified[0].kevEntry.product, 'Log4j2');
  assert.equal(classified[1].isKev, false);
  assert.equal(classified[1].kevEntry, null);
});

test('YC helpers normalize, deduplicate, and export CSV cleanly', () => {
  const raw = [
    {
      name: '  Stripe  ',
      batch: 'S09',
      location: 'South San Francisco, CA',
      description: 'Payments infrastructure for the internet',
      tags: ['Fintech', 'Payments'],
      url: 'https://www.ycombinator.com/companies/stripe',
    },
    {
      name: 'Stripe',
      batch: 'S09',
      location: 'South San Francisco, CA',
      description: 'Duplicate entry',
      tags: ['Fintech'],
      url: 'https://www.ycombinator.com/companies/stripe',
    },
    {
      name: 'OpenAI',
      batch: 'W16',
      location: 'San Francisco, CA',
      description: 'AI research, deployment',
      tags: 'AI | Infrastructure',
      url: 'https://www.ycombinator.com/companies/openai',
    },
  ];

  const normalized = normalizeYcCompany(raw[0]);
  assert.equal(normalized.name, 'Stripe');
  assert.equal(normalized.tags, 'Fintech | Payments');

  const deduped = dedupeYcCompanies(raw);
  assert.equal(deduped.length, 2);

  const csv = ycCompaniesToCsv(raw);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('\uFEFFname,batch,location,description,tags,yc_url'));
  assert.ok(lines[1].includes('"South San Francisco, CA"'));
  assert.ok(lines[2].includes('"AI research, deployment"'));
});
