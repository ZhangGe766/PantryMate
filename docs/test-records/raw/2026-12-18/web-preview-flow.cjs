const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const shot = (n) => page.screenshot({ path: `/tmp/smoke/shots/${n}.png` });
  const tid = (id) => page.getByTestId(id);
  const step = async (name, fn) => { try { await fn(); console.log('OK', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); await shot('fail-' + name); throw e; } };
  try {
    await step('welcome', async () => { await page.goto('http://localhost:8081/'); await tid('welcome-get-started').waitFor({ timeout: 20000 }); await shot('01-welcome'); });
    await step('register', async () => {
      await tid('welcome-get-started').click();
      await tid('auth-email').fill('tester@example.com'); await tid('auth-password').fill('password123');
      await shot('02-register'); await tid('auth-submit').click();
    });
    await step('diet', async () => { await tid('allergy-peanuts').waitFor(); await tid('allergy-peanuts').click(); await tid('diet-halal').click(); await shot('03-diet'); await tid('diet-save').click(); });
    await step('home-empty', async () => { await tid('home-add-first').waitFor({ timeout: 15000 }); await shot('04-home-empty'); });
    const add = async (name, cat, zone, date) => {
      await page.goto('http://localhost:8081/item/new');
      await tid('item-name').waitFor(); await tid('item-name').fill(name);
      await tid('cat-' + cat).click(); await tid('zone-' + zone).click();
      if (date) await tid('item-expiry').fill(date); else await tid('item-use-reference').click();
      await page.waitForTimeout(500);
      await tid('item-save').click(); await page.waitForTimeout(800);
    };
    const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
    await step('add-items', async () => {
      await add('Tomatoes', 'vegetables', 'fridge', iso(1));
      await add('Spinach', 'vegetables', 'fridge', iso(3));
      await add('Yogurt', 'dairy', 'fridge', iso(-2));
      await page.goto('http://localhost:8081/item/new'); await tid('item-name').fill('Milk'); await tid('cat-dairy').click(); await tid('item-use-reference').click(); await page.waitForTimeout(800); await shot('05-add-reference'); await tid('item-save').click(); await page.waitForTimeout(800);
      await add('Rice', 'grains_pasta', 'pantry', iso(200));
    });
    await step('home', async () => { await page.goto('http://localhost:8081/'); await tid('tile-expired').waitFor({ timeout: 15000 }); await page.waitForTimeout(800); await shot('06-home'); });
    await step('inventory', async () => { await tid('tile-fresh').click(); await page.waitForTimeout(1000); await page.goto('http://localhost:8081/inventory'); await page.waitForTimeout(1200); await shot('07-inventory'); });
    await step('detail', async () => { await tid('item-row-Tomatoes').first().click(); await tid('detail-consumed').waitFor(); await shot('08-detail'); });
    await step('recipes-select', async () => { await page.goto('http://localhost:8081/recipes'); await tid('recipes-find').waitFor(); await page.waitForTimeout(1000); await shot('09-recipes-select'); });
    await step('recipes-results', async () => { await tid('recipes-find').click(); await page.getByText('Demo stir-fry', { exact: false }).first().waitFor({ timeout: 15000 }); await shot('10-recipe-results'); });
    await step('recipe-detail-save', async () => { await page.getByText('Demo stir-fry', { exact: false }).first().click(); await tid('recipe-save').waitFor(); await tid('recipe-save').click(); await page.getByText('Remove from saved').waitFor(); await shot('11-recipe-detail'); });
    await step('favorites', async () => { await page.goto('http://localhost:8081/recipes/favorites'); await page.getByText('Demo stir-fry', { exact: false }).first().waitFor(); await shot('12-favorites'); });
    await step('consume', async () => { await page.goto('http://localhost:8081/inventory'); await tid('item-row-Yogurt').first().click(); await tid('detail-discarded').click(); await page.waitForTimeout(1000); await page.goto('http://localhost:8081/'); await page.waitForTimeout(1500); await shot('13-home-after-discard'); });
    await step('profile', async () => { await page.goto('http://localhost:8081/profile'); await page.getByText('Halal · No peanuts').waitFor({ timeout: 10000 }); await shot('14-profile'); });
    await step('add-hub', async () => { await page.goto('http://localhost:8081/add'); await page.waitForTimeout(1000); await shot('15-add'); });
    await step('confirm-empty', async () => { await page.goto('http://localhost:8081/scan/confirm'); await page.waitForTimeout(1000); await shot('16-confirm-empty'); });
  } catch (e) {}
  console.log('ERRORS:', JSON.stringify(errors.slice(0, 15), null, 1));
  await browser.close();
})();
