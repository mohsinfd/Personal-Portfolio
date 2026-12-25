// Optional local-device proof. Inputs must be the synthetic demo card and WAV
// created during acceptance, never a user's real recovery card or evidence.
import { createRequire } from 'node:module';
import { promises as fs } from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)(process.argv[2] || 'playwright');
const card = path.resolve(process.argv[3]), expected = await fs.readFile(process.argv[4]);
assert.equal((await fetch('http://localhost:8787/health').then(r=>r.json())).mode,'synthetic-loopback-only');
const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try {
  const context = await browser.newContext({acceptDownloads:true});
  const page = await context.newPage();
  await page.goto('http://localhost:8787/recover');
  await page.locator('#field-card').setInputFiles(card);
  await page.getByRole('button',{name:'Open securely',exact:true}).click();
  await page.locator('audio').first().waitFor();
  assert.equal(await page.getByRole('button',{name:'Check in now',exact:true}).count(),0);
  const event = page.waitForEvent('download');
  await page.getByRole('button',{name:'Save recovered audio',exact:true}).first().click();
  const output = path.join(path.dirname(card),'station-android-recovered-'+randomUUID()+'.wav');
  await (await event).saveAs(output);
  assert.ok((await fs.readFile(output)).equals(expected));
  console.log('PASS final Android file picker -> WebCrypto -> loopback disk -> independent desktop recovery; exact synthetic WAV bytes');
} finally { await browser.close(); }
