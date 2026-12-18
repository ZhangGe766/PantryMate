const { chromium } = require('playwright');
const OUT = process.argv[2]; const B = 'http://localhost:8081';
(async () => {
  const browser = await chromium.launch(); const res = [];
  const ctx = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const tid = (id) => page.getByTestId(id);
  const step = async (n, fn) => { try { await fn(); res.push('OK   ' + n); } catch (e) { res.push('FAIL ' + n + ': ' + e.message.split('\n')[0]); await page.screenshot({ path: `${OUT}/settings-fail.png` }); throw e; } };
  try {
    await step('register', async () => { await page.goto(B + '/'); await tid('welcome-get-started').click(); await tid('auth-email').fill(`s${Date.now()}@example.com`); await tid('auth-password').fill('password123'); await tid('auth-submit').click(); await tid('diet-save').click(); await tid('home-add-first').waitFor({ timeout: 15000 }); });
    await step('settings tab labelled 设置', async () => { await page.getByText('设置', { exact: true }).last().click(); await tid('settings-language').waitFor(); await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/settings-zh.png` }); });
    await step('switch to ไทย in settings', async () => { await tid('settings-lang-th').click(); await page.getByText('ตั้งค่า', { exact: true }).first().waitFor(); await page.screenshot({ path: `${OUT}/settings-th.png` }); });
    await step('switch to English in settings', async () => { await tid('settings-lang-en').click(); await page.getByText('Settings', { exact: true }).first().waitFor(); await page.screenshot({ path: `${OUT}/settings-en.png` }); });
    await step('choice kept after reload', async () => { await page.reload(); await page.getByText('Settings', { exact: true }).first().waitFor({ timeout: 15000 }); });
    await step('more options page', async () => { await tid('profile-language').click(); await tid('lang-system').waitFor(); await tid('lang-system').click(); await page.waitForTimeout(800); await page.goBack(); await page.getByText('设置', { exact: true }).first().waitFor({ timeout: 10000 }); });
  } catch (e) {}
  res.push('page errors: ' + errs.length);
  console.log(res.join('\n')); await browser.close();
})();
