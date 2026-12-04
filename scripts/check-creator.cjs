const { chromium } = require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const clips = require('../src/creator-campaign.json');
const format = require('../src/creator-video-format.json');

process.loadEnvFile('.env.local');
const origin = process.env.VITE_SUPABASE_URL;
const ref = new URL(origin).hostname.split('.')[0];
const base = process.env.TEST_APP_URL || 'http://127.0.0.1:5180';
const uid = '11111111-1111-4111-8111-111111111111';
const owner = {
  id: uid, email: 'bocadanut99@gmail.com', email_confirmed_at: '2026-11-01T10:00:00Z',
  aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Creator' },
};
const token = [
  Buffer.from('{"alg":"HS256"}').toString('base64url'),
  Buffer.from(JSON.stringify({ sub: uid, exp: 2000000000 })).toString('base64url'),
  'fixture',
].join('.');

const first = 'acte-auto-expirate';
const caption = 'Textul meu pentru clip';
const hashtags = '#Rivse #Test';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    async function setup({ local = owner, remote = local, language = 'ro', mobile = false } = {}) {
      const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1440, height: 900 }, acceptDownloads: true });
      page.setDefaultTimeout(30000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(({ ref, token, user, mobile, language }) => {
        localStorage.setItem('duevo-language', language);
        localStorage.setItem('duevo-country', 'RO');
        localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
          access_token: token, refresh_token: 'fixture', expires_at: 2000000000, token_type: 'bearer', user,
        }));
        window.__shares = [];
        window.__copied = '';
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.__copied = text; } } });
        Object.defineProperty(navigator, 'canShare', { value: mobile ? data => data.files?.every(file => file.type === 'video/mp4') : undefined });
        Object.defineProperty(navigator, 'share', { value: mobile ? async data => {
          if (window.__shareError) throw new DOMException('Canceled', 'AbortError');
          window.__shares.push({ files: data.files.map(file => ({ name: file.name, type: file.type, size: file.size })), text: data.text });
        } : undefined });
      }, { ref, token, user: local, mobile, language });
      await page.route(origin + '/**', async route => {
        const path = new URL(route.request().url()).pathname;
        await route.fulfill({ json: path === '/auth/v1/user' ? remote : [] });
      });
      return { page, errors };
    }

    const { page, errors } = await setup({ mobile: true });
    const requests = [];
    page.on('request', request => { if (request.url().endsWith('.mp4')) requests.push(request.url()); });
    await page.goto(base + '/creator', { waitUntil: 'domcontentloaded' });
    const share = page.getByRole('button', { name: 'Partajează spre TikTok', exact: true });
    const description = page.locator('#creator-description');
    const posted = page.getByRole('checkbox', { name: 'Marchează ca postat' });
    await share.waitFor();
    assert.equal(await page.locator('.du-creator-days button').count(), clips.filter(clip => clip.language === 'ro').length);
    assert(requests.length && requests.every(url => url.endsWith(`/ro/${first}.mp4`)));

    await description.fill(caption);
    await page.locator('#creator-hashtags').fill(hashtags);
    await page.getByRole('button', { name: 'Copiază text + hashtaguri', exact: true }).click();
    assert.equal(await page.evaluate(() => window.__copied), `${caption}\n\n${hashtags}`);
    await share.click();
    const [shared] = await page.evaluate(() => window.__shares);
    assert.equal(shared.files[0].name, `${first}.mp4`);
    assert.equal(shared.files[0].type, 'video/mp4');
    assert(shared.files[0].size > 0);
    assert.equal(shared.text, `${caption}\n\n${hashtags}`);
    assert.equal(await posted.isChecked(), false);

    await page.evaluate(() => { window.__shareError = true; });
    await share.click();
    await page.getByText('Partajare anulată.', { exact: true }).waitFor();
    await posted.check();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await share.waitFor();
    assert.equal(await description.inputValue(), caption);
    assert(await posted.isChecked());

    for (const [language, name] of [['ro', 'Română'], ['en', 'English']]) {
      await page.getByRole('button', { name, exact: true }).click();
      const localizedClips = clips.filter(clip => clip.language === language);
      assert.equal(await page.locator('.du-creator-days button').count(), localizedClips.length);
      for (const clip of localizedClips) {
        const clipButton = page.locator('.du-creator-days button').filter({ has: page.getByText(clip.title, { exact: true }) });
        await clipButton.click();
        await share.waitFor();
        await page.waitForFunction(id => {
          const video = document.querySelector('video');
          return video?.src.endsWith(`/${id}.mp4`) && video.readyState >= 1;
        }, clip.id);
        const video = page.locator('video');
        const media = await video.evaluate(el => [el.videoWidth, el.videoHeight, el.duration, el.getAttribute('lang')]);
        assert.deepEqual(media, [format.width, format.height, format.seconds, language]);
        const cover = await video.evaluate(async el => {
          const image = new Image();
          image.src = el.poster;
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        });
        assert.deepEqual(cover, [format.width / 2, format.height / 2]);
        assert.equal(await description.inputValue(), clip.id === first ? caption : clip.description);
      }
    }

    await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
    fs.mkdirSync('outputs/creator', { recursive: true });
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['carbon', 'obsidian']) {
        await page.locator('.du-creator').evaluate((el, value) => { el.dataset.theme = value; }, theme);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}/${theme}`);
        await page.screenshot({ path: `outputs/creator/${theme}-${width}.png`, fullPage: true });
      }
    }

    const failedAsset = `**/creator/ro/${first}.mp4`;
    await page.route(failedAsset, route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('alert').filter({ hasText: 'Clipul nu a putut fi pregătit.' }).waitFor();
    await page.unroute(failedAsset);
    await page.getByRole('button', { name: 'Încearcă din nou', exact: true }).click();
    await share.waitFor();
    assert.deepEqual(errors, []);
    await page.close();

    const desktop = await setup({ language: 'en' });
    await desktop.page.goto(base + '/creator', { waitUntil: 'domcontentloaded' });
    await desktop.page.getByRole('link', { name: 'Open TikTok', exact: true }).waitFor();
    const downloadPromise = desktop.page.waitForEvent('download', { timeout: 15000 });
    await desktop.page.getByRole('link', { name: 'Download video', exact: true }).click();
    assert.equal((await downloadPromise).suggestedFilename(), 'expired-car-documents.mp4');
    await desktop.page.goto(base + '/documents', { waitUntil: 'domcontentloaded' });
    await desktop.page.locator('.ep-account > summary').click();
    await desktop.page.getByRole('button', { name: 'Creator', exact: true }).click();
    await desktop.page.waitForURL('**/creator');
    await desktop.page.close();

    const other = { ...owner, email: 'other@example.test' };
    const unverified = { ...owner, email_confirmed_at: null };
    for (const [local, remote] of [[other, other], [owner, other], [unverified, unverified]]) {
      const denied = await setup({ local, remote });
      await denied.page.goto(base + '/creator', { waitUntil: 'domcontentloaded' });
      await denied.page.getByText('Pagina Creator nu este disponibilă pentru acest cont.', { exact: true }).waitFor();
      assert.equal(await denied.page.locator('video').count(), 0);
      await denied.page.close();
    }

    console.log(`PASS: all ${clips.length} videos and covers decode; RO/EN selection, sharing, drafts, retry, download, account access and responsive layouts.`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
