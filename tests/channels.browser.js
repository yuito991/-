async page => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  await page.setViewportSize({ width: 360, height: 780 });
  await page.clock.install({ time: new Date('2026-11-09T09:00:00Z') });
  await page.addInitScript(() => {
    localStorage.setItem('fischers2017ViewerApiKey', 'test-key');
    localStorage.setItem('fischers2017ViewerCacheV5', JSON.stringify({
      videos: [{ id: 'aaaaaaaaaaa', title: 'Fischer test video', publishedAt: '2024-01-01T00:00:00Z', durationSeconds: 300 }],
      archiveComplete: true, savedAt: new Date().toISOString()
    }));
  });
  const api = [];
  await page.route('**/www.googleapis.com/youtube/v3/**', route => {
    const url = new URL(route.request().url());
    api.push(url);
    const items = url.pathname.endsWith('/channels')
      ? [{ id: 'milk-owner', contentDetails: { relatedPlaylists: { uploads: 'milk-uploads' } } }]
      : ['milk-owner', 'other-owner'].map((videoOwnerChannelId, i) => ({
        snippet: { title: i ? 'Other uploader' : 'M!LK test video', videoOwnerChannelId },
        contentDetails: { videoId: i ? 'ddddddddddd' : 'ccccccccccc', videoPublishedAt: '2015-01-01T00:00:00Z' }
      }));
    return route.fulfill({ json: { items } });
  });
  await page.route('**/i.ytimg.com/**', route => route.fulfill({
    path: 'icons/app-192.png', contentType: 'image/png'
  }));
  const nav = page.getByRole('navigation', { name: 'YouTubeチャンネル' });
  await page.goto('http://127.0.0.1:8876/-/', { waitUntil: 'domcontentloaded' });
  check(await nav.locator('[aria-current="page"]').innerText() === 'フィッシャーズ', 'The original URL opens Fischer');
  check(await page.locator('#presetList button:visible').count() === 6, 'The original presets remain available');
  await nav.getByRole('link', { name: 'M!LK', exact: true }).click();
  await page.waitForURL('**/?channel=milk');
  await page.clock.runFor(600);
  check(await nav.locator('[aria-current="page"]').innerText() === 'M!LK', 'M!LK is shown as the active channel');
  check(await page.locator('#presetPanel').isHidden(), 'No Fischer presets in the M!LK view');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Channel switch fits on mobile');
  await page.locator('#startQuest:enabled').waitFor();
  check(api[0]?.searchParams.get('forHandle') === '@MILK_2014', 'Fetch resolves the official handle');
  check(api[1]?.searchParams.get('playlistId') === 'milk-uploads', 'Fetch uses the resolved uploads');
  await page.screenshot({ path: 'output/playwright/channel-milk-mobile.png' });
  await page.locator('#startQuest').click();
  check(await page.locator('#grid .thumb-btn:visible').count() === 1, 'Only the official candidate is present');
  check(await page.locator('#grid .thumb-btn').getAttribute('data-select') === 'ccccccccccc', 'No other-channel videos in candidates');
  await page.clock.runFor(10000);
  await nav.getByRole('link', { name: 'フィッシャーズ', exact: true }).click();
  await page.waitForURL('**/?channel=fischers');
  await page.locator('#startQuest:enabled').click();
  check(await page.locator('#grid .thumb-btn:visible').count() === 1, 'Fischer keeps its own candidate list');
  check(await page.locator('#grid .thumb-btn').getAttribute('data-select') === 'aaaaaaaaaaa', 'M!LK videos do not leak back');
}
