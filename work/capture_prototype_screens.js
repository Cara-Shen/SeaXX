const { chromium } = require('playwright');
const path = require('path');

const sourceUrl = 'file:///private/tmp/seaxx-prototype-preview.html';
const outputDir = '/Users/carashen/Desktop/SeaXX/deliverables/prototype-screens';

const captures = [
  { name: '01-home', actions: [] },
  { name: '02-discover', actions: [['click', '[data-nav="discover"]']] },
  { name: '03-resources', actions: [['click', '[data-nav="resources"]']] },
  { name: '04-global-search', actions: [['click', '[data-open-search][data-search-mode="global"]']] },
  {
    name: '05-topic-exploration',
    actions: [
      ['click', '[data-nav="discover"]'],
      ['click', '[data-open-search][data-search-mode="topic"][data-search-query="仓储与物流"]'],
    ],
  },
  {
    name: '06-resource-search',
    actions: [
      ['click', '[data-nav="resources"]'],
      ['click', '[data-open-search][data-search-mode="resource"]'],
    ],
  },
  { name: '07-post-detail', actions: [['click', '[data-open-post]']] },
  {
    name: '08-resource-detail',
    actions: [
      ['click', '[data-nav="resources"]'],
      ['click', '.sx-screen.is-active [data-open-resource]'],
    ],
  },
  { name: '09-publish', actions: [['click', '[data-nav="publish"]']] },
  { name: '10-profile', actions: [['click', '[data-nav="profile"]']] },
];

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  for (const capture of captures) {
    const context = await browser.newContext({
      viewport: { width: 520, height: 1400 },
      deviceScaleFactor: 2,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto(sourceUrl, { waitUntil: 'load' });
    const frame = page.frameLocator('#codex-visualization');
    await frame.locator('#seaxx-prototype').waitFor({ state: 'visible' });
    for (const [action, selector] of capture.actions) {
      if (action === 'click') await frame.locator(selector).first().click();
    }
    await frame.locator('.sx-phone').screenshot({
      path: path.join(outputDir, `${capture.name}.png`),
      animations: 'disabled',
    });
    await context.close();
  }

  await browser.close();
  process.stdout.write(`${captures.length} screenshots created\n`);
})();
