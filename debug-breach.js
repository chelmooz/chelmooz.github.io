const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  page.on('pageerror', e => {
    console.log('=== PAGE ERROR ===');
    console.log(e.stack);
    console.log('==================');
    errors.push(e.stack);
  });
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('=== CONSOLE ERROR ===');
      console.log(msg.text());
      console.log('=====================');
    }
  });

  try {
    await page.goto('http://localhost:8000/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForFunction(() => window.__OS__?.ready === true, { timeout: 10000 });
    console.log('OS ready');
    
    // Open breach
    await page.evaluate(() => window.__OS__.wm.open('breach'));
    await new Promise(r => setTimeout(r, 500));
    
    // Click start button
    await page.click('#bp-start');
    await new Promise(r => setTimeout(r, 500));
    
    // Try keyboard interaction that might trigger the error
    await page.keyboard.press('ArrowRight');
    await new Promise(r => setTimeout(r, 100));
    await page.keyboard.press('Enter');
    await new Promise(r => setTimeout(r, 100));
    
  } catch (e) {
    console.log('Error during test:', e.stack);
  }
  
  await browser.close();
  
  if (errors.length > 0) {
    console.log('\n=== ALL ERRORS ===');
    errors.forEach((e, i) => console.log(`${i+1}. ${e}`));
  }
})();