const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const B = 'http://localhost:8081';
(async () => {
  const browser = await chromium.launch();
  const results = [];
  const texts = {};
  for (const [lang, browserLocale, tagline, other] of [
    ['zh', 'zh-CN', '在食物过期前', 'th'],
    ['th', 'th-TH', 'ใช้ของที่มีอยู่', 'en'],
    ['en', 'en-US', 'Use what you have', 'zh'],
  ]) {
    const ctx = await browser.newContext({ locale: browserLocale, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const tid = (id) => page.getByTestId(id);
    const shot = (n) => page.screenshot({ path: `${OUT}/shots/${lang}-${n}.png` });
    const grab = async (n) => { await page.waitForTimeout(900); texts[`${lang}/${n}`] = await page.evaluate(() => document.body.innerText); await shot(n); };
    const step = async (name, fn) => {
      try { await fn(); results.push(`OK   ${lang} ${name}`); }
      catch (e) { results.push(`FAIL ${lang} ${name}: ${e.message.split('\n')[0]}`); await shot('fail-' + name).catch(() => {}); throw e; }
    };
    const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
    try {
      await step('welcome follows browser language', async () => { await page.goto(B + '/'); await page.getByText(tagline).first().waitFor({ timeout: 20000 }); await grab('01-welcome'); });
      await step('register', async () => { await tid('welcome-get-started').click(); await tid('auth-email').fill(`${lang}-${Date.now()}@example.com`); await tid('auth-password').fill('short'); await tid('auth-submit').click(); await grab('02-register-error'); await tid('auth-password').fill('password123'); await tid('auth-submit').click(); });
      await step('diet', async () => { await tid('allergy-peanuts').waitFor({ timeout: 15000 }); await tid('allergy-peanuts').click(); await tid('diet-halal').click(); await grab('03-diet'); await tid('diet-save').click(); });
      await step('home-empty', async () => { await tid('home-add-first').waitFor({ timeout: 15000 }); await grab('04-home-empty'); });
      await step('add with storage reference', async () => {
        await page.goto(B + '/item/new'); await tid('item-name').waitFor(); await tid('item-name').fill('Tomatoes'); await tid('cat-vegetables').click(); await tid('item-use-reference').click(); await page.waitForTimeout(1000); await grab('05-add-reference'); await tid('item-save').click(); await page.waitForTimeout(800);
        for (const [n, c, z, d] of [['Spinach', 'vegetables', 'fridge', 2], ['Yogurt', 'dairy', 'fridge', -2]]) {
          await page.goto(B + '/item/new'); await tid('item-name').waitFor(); await tid('item-name').fill(n); await tid('cat-' + c).click(); await tid('zone-' + z).click(); await tid('item-expiry').fill(iso(d)); await tid('item-save').click(); await page.waitForTimeout(800);
        }
      });
      await step('home', async () => { await page.goto(B + '/'); await tid('tile-expired').waitFor({ timeout: 15000 }); await grab('06-home'); });
      await step('inventory', async () => { await page.goto(B + '/inventory'); await tid('item-row-Spinach').first().waitFor({ timeout: 15000 }); await grab('07-inventory'); });
      await step('detail', async () => { await tid('item-row-Yogurt').first().click(); await tid('detail-consumed').waitFor(); await grab('08-detail-expired'); });
      await step('recipes', async () => { await page.goto(B + '/recipes'); await tid('recipes-find').waitFor(); await grab('09-recipes'); await tid('recipes-find').click(); await page.getByText('Demo', { exact: false }).first().waitFor({ timeout: 15000 }); await grab('10-results'); await page.locator('[data-testid^="recipe-"]').first().click(); await tid('recipe-save').waitFor(); await grab('11-recipe-detail'); });
      await step('add hub, reminders, confirm-empty', async () => { await page.goto(B + '/add'); await grab('12-add'); await page.goto(B + '/settings/notifications'); await grab('13-reminders'); await page.goto(B + '/scan/confirm'); await grab('14-confirm-empty'); });
      await step('profile', async () => { await page.goto(B + '/profile'); await tid('profile-language').waitFor({ timeout: 15000 }); await grab('15-profile'); });
      await step(`switch to ${other} and back`, async () => {
        await tid('profile-language').click(); await tid('lang-system').waitFor(); await grab('16-language');
        await tid(`lang-${other}`).click(); await page.waitForTimeout(800); await grab('17-language-switched');
        await page.reload(); await tid('lang-system').waitFor({ timeout: 15000 }); await grab('18-after-reload');
        await tid('lang-system').click(); await page.waitForTimeout(800);
      });
    } catch (e) {}
    results.push(`     ${lang} page errors: ${errors.length}${errors.length ? ' ' + JSON.stringify(errors.slice(0, 5)) : ''}`);
    await ctx.close();
  }
  fs.writeFileSync(`${OUT}/texts.json`, JSON.stringify(texts, null, 1));
  console.log(results.join('\n'));
  await browser.close();
})();
