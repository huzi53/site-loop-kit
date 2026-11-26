// Fast pass/fail UI check for a site, used by the site-loop skill each round.
// At 375px and 1440px: script errors, sideways scroll, tap targets under 44px (phone), buttons/inputs hidden under
// something else (the consent-checkbox bug), a blank page, and a big drop against the saved baseline (the blank-dashboard bug).
// usage: node tools/ui-check.mjs <url> [--baseline]      exit 0 = pass, 1 = fail
// self-check: node tools/ui-check.mjs --self-test

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const { chromium } = await import('playwright-core').catch(() => {
  console.error('playwright-core is missing: run `npm install` in ' + HERE); process.exit(2);
});
// Uses your installed Google Chrome; set CHROME_PATH to use another Chromium-based browser.
const LAUNCH = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
const WIDTHS = [[375, 812, true], [1440, 900, false]];

async function scan(page, phone) {
  return page.evaluate(async (phone) => {
    const sel = 'a[href],button,input:not([type=hidden]),select,textarea,[role=button],[onclick]';
    const shown = (el) => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0;
    };
    const name = (el) => (el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.innerText || el.value || el.name || el.id || el.tagName).trim().slice(0, 40);
    const els = [...document.querySelectorAll(sel)].filter(shown);
    const small = [], covered = [];
    for (const el of els) {
      // Inline links inside a sentence are exempt from the 44px rule (WCAG 2.5.8); a checkbox counts its label's size.
      const box = (el.type === 'checkbox' || el.type === 'radio') && el.labels?.[0] ? el.labels[0] : el;
      const r = box.getBoundingClientRect();
      const inline = el.tagName === 'A' && el.closest('p,li,td') && getComputedStyle(el).display === 'inline';
      if (phone && !inline && (r.width < 44 || r.height < 44)) small.push(`${name(el)} (${Math.round(r.width)}x${Math.round(r.height)})`);
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });  // 'smooth' sites would still be mid-scroll
      const c = el.getBoundingClientRect();
      const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      const ok = !hit || el === hit || el.contains(hit) || hit.contains(el) || [...(el.labels || [])].some((l) => l.contains(hit));
      if (!ok) covered.push(`${name(el)} under <${hit.tagName.toLowerCase()}${hit.className ? ' .' + String(hit.className).split(' ')[0] : ''}>`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    return {
      sideways: document.documentElement.scrollWidth > innerWidth + 1,
      small, covered, count: els.length,
      text: document.body?.innerText.trim().length || 0,
      height: document.documentElement.scrollHeight,
    };
  }, phone);
}

export async function check(url, { baseline = false, quiet = false } = {}) {
  const slug = url.replace(/^\w+:\/+/, '').replace(/[^\w.-]+/g, '_').slice(0, 80);
  const dir = join(HERE, 'ui-baselines'); mkdirSync(dir, { recursive: true });
  const basePath = join(dir, `${slug}.json`);
  const base = existsSync(basePath) ? JSON.parse(readFileSync(basePath, 'utf8')) : null;
  const browser = await chromium.launch({ ...LAUNCH, headless: true });
  const out = {}, fails = [];
  try {
    for (const [w, h, phone] of WIDTHS) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
      // Chrome's "Failed to load resource" line has no URL, so missing files are reported from the response instead.
      page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text().slice(0, 120)));
      page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('/favicon.ico') && errors.push(`${r.status()} ${r.url().slice(0, 100)}`));
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});  // pages that poll never go idle
      await page.waitForTimeout(500);
      const r = { ...(await scan(page, phone)), errors };
      await page.screenshot({ path: join(dir, `${slug}-${w}${baseline ? '-base' : ''}.png`), fullPage: true });
      out[w] = r;
      const f = (s) => fails.push(`${w}px: ${s}`);
      if (errors.length) f(`script/console errors: ${errors.slice(0, 3).join(' | ')}`);
      if (r.sideways) f('page scrolls sideways');
      if (r.small.length) f(`${r.small.length} tap targets under 44px: ${r.small.slice(0, 5).join(', ')}`);
      if (r.covered.length) f(`covered by something: ${r.covered.slice(0, 5).join(', ')}`);
      if (r.text < 20) f('page looks blank');
      const b = base?.[w];
      if (b && !baseline) {
        if (r.text < b.text * 0.5) f(`text dropped ${b.text} -> ${r.text} chars (half the page gone?)`);
        if (r.count < b.count * 0.7) f(`buttons/links dropped ${b.count} -> ${r.count}`);
      }
      await page.close();
    }
  } finally { await browser.close(); }
  if (baseline) writeFileSync(basePath, JSON.stringify(out, null, 1));
  if (!quiet) {
    console.log(fails.length ? `FAIL ${url}\n- ${fails.join('\n- ')}` : `PASS ${url}`);
    console.log(`${baseline ? 'baseline saved' : base ? 'compared to baseline' : 'no baseline yet (run with --baseline)'}; screenshots in ${dir}`);
  }
  return fails;
}

if (process.argv[2] === '--self-test') {
  const bad = pathToFileURL(join(HERE, 'ui-check-fixture.html')).href;
  const fails = await check(bad, { quiet: true });
  const want = ['scrolls sideways', 'under 44px', 'covered by something', 'errors', 'Below the fold'];
  const missing = want.filter((w) => !fails.some((f) => f.includes(w)));
  console.log(missing.length ? `SELF-TEST FAIL, not caught: ${missing.join(', ')}\n${fails.join('\n')}` : `SELF-TEST PASS (${fails.length} problems caught)`);
  process.exit(missing.length ? 1 : 0);
} else if (process.argv[2]) {
  process.exit((await check(process.argv[2], { baseline: process.argv.includes('--baseline') })).length ? 1 : 0);
}
