import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const VIEWPORTS = [
  { name: 'laptop-1366x768', width: 1366, height: 768, expectNoVerticalScroll: true },
  { name: 'desktop-1920x1080', width: 1920, height: 1080, expectNoVerticalScroll: true },
  { name: 'mobile-iphone11-414x896', width: 414, height: 896, expectNoVerticalScroll: false },
];

const OUT_DIR = 'C:/Users/sidha/.gemini/antigravity/brain/d98eb7a8-6b9d-4690-afe7-0d48fa4eadf3/scratch';
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

async function unlockIfLocked(page) {
  await page.waitForTimeout(600);
  const doneBtn = await page.$('button:has-text("Done")');
  if (doneBtn) {
    console.log('Setup mode: Entering 1234 and Done...');
    for (const d of ['1', '2', '3', '4']) {
      await page.click(`button:has-text("${d}")`);
      await page.waitForTimeout(60);
    }
    await doneBtn.click();
    await page.waitForTimeout(300);
    console.log('Confirming 1234 and Done...');
    for (const d of ['1', '2', '3', '4']) {
      await page.click(`button:has-text("${d}")`);
      await page.waitForTimeout(60);
    }
    const doneBtn2 = await page.$('button:has-text("Done")');
    if (doneBtn2) await doneBtn2.click();
    await page.waitForTimeout(800);
  } else {
    const keypad1 = await page.$('button:has-text("1")');
    if (keypad1) {
      console.log('Keypad visible, entering 1234...');
      for (const d of ['1', '2', '3', '4']) {
        await page.click(`button:has-text("${d}")`);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(800);
    }
  }
}

async function main() {
  console.log('Launching browser to test viewports...');
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  }

  const results = [];

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({
      viewport: { width: vp.width, height: vp.height },
    });

    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    await unlockIfLocked(page);
    await page.waitForTimeout(800);

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const body = document.body;
      const main = document.querySelector('main');
      const grid = document.querySelector('[class*="dashboardGrid"]');
      return {
        windowInnerWidth: window.innerWidth,
        windowInnerHeight: window.innerHeight,
        docScrollWidth: doc.scrollWidth,
        docScrollHeight: doc.scrollHeight,
        docClientWidth: doc.clientWidth,
        docClientHeight: doc.clientHeight,
        bodyScrollWidth: body.scrollWidth,
        bodyScrollHeight: body.scrollHeight,
        mainScrollWidth: main ? main.scrollWidth : 0,
        mainClientWidth: main ? main.clientWidth : 0,
        mainScrollHeight: main ? main.scrollHeight : 0,
        mainClientHeight: main ? main.clientHeight : 0,
        gridScrollWidth: grid ? grid.scrollWidth : 0,
        gridClientWidth: grid ? grid.clientWidth : 0,
        gridScrollHeight: grid ? grid.scrollHeight : 0,
        gridClientHeight: grid ? grid.clientHeight : 0,
      };
    });

    const screenshotPath = path.join(OUT_DIR, `screenshot-${vp.name}.png`);
    await page.screenshot({ path: screenshotPath });

    const noHorizontalScroll = metrics.docScrollWidth <= metrics.windowInnerWidth && metrics.bodyScrollWidth <= metrics.windowInnerWidth;
    const noVerticalScroll = metrics.docScrollHeight <= metrics.windowInnerHeight && metrics.bodyScrollHeight <= metrics.windowInnerHeight;
    const mainNoVerticalScroll = metrics.mainScrollHeight <= metrics.mainClientHeight + 2;

    results.push({
      viewport: vp.name,
      dimensions: `${vp.width}x${vp.height}`,
      noHorizontalScroll,
      noVerticalScroll,
      mainNoVerticalScroll,
      passed: vp.expectNoVerticalScroll ? (noHorizontalScroll && noVerticalScroll && mainNoVerticalScroll) : noHorizontalScroll,
      screenshot: screenshotPath,
      metrics,
    });

    await page.close();
  }

  await browser.close();
  console.log('=== VERIFICATION RESULTS ===');
  console.log(JSON.stringify(results, null, 2));
}

main().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
