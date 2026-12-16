// Run with Node and Playwright on NODE_PATH. Uses installed Chrome, local fixtures and no account.
const { spawn } = require('node:child_process');
const { join } = require('node:path');
const { chromium } = require('playwright');

const suites = [
  'auth-flow', 'profile-flow', 'composer-drafts', 'image-editor',
  'home-likes', 'search', 'post-report', 'post-interactions',
];

function fixtureUrl(child) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Local fixture did not start')), 12000);
    child.once('error', reject);
    child.once('exit', () => {
      clearTimeout(timeout);
      reject(new Error('Local fixture stopped'));
    });
    child.stdout.on('data', chunk => {
      const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[0]);
      }
    });
  });
}

async function check(browser, url, suite, action) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === url) return route.continue();
    errors.push('Blocked non-fixture request');
    return route.abort();
  });
  try {
    await page.goto(url);
    if (suite === 'composer-drafts') {
      await page.locator('#prepare-reload').click();
      await page.waitForFunction(() => document.querySelector('#reload-status').textContent.includes('已保存'));
      await page.reload();
      await page.locator('#verify-reload').click();
      await page.waitForFunction(() => document.querySelector('#reload-status').textContent.includes('通过'));
      console.log('PASS composer-drafts reload');
    }
    await page.locator('#' + action).click();
    await page.waitForFunction(() => /^(全部|失败)/.test(document.querySelector('#status').textContent));
    const status = await page.locator('#status').innerText();
    const match = status.match(/^全部\s*(\d+)\s*项.*通过/);
    if (!match || !Number(match[1])) throw new Error(status);
    if (errors.length) throw new Error(errors[0]);
    console.log('PASS', suite, action, match[1]);
    return Number(match[1]);
  } catch (error) {
    throw new Error(errors[0] || error.message);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let total = 0;
  try {
    for (const suite of suites) {
      const child = spawn(process.execPath, [join(__dirname, suite + '-browser.cjs')], {
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      try {
        const url = await fixtureUrl(child);
        const actions = suite === 'post-interactions' ? ['run', 'discussion', 'fresh'] : ['run'];
        for (const action of actions) {
          try {
            total += await check(browser, url, suite, action);
          } catch (error) {
            console.error('FAIL', suite, action, error.message);
            process.exitCode = 1;
          }
        }
      } finally {
        child.kill();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(total, 'component checks passed in Chrome with mocked services');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
