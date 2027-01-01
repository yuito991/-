async page => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const first = 'aaaaaaaaaaa';
  const nature = 'uva9CMtXc7Y';
  const piano = 'SbEoiPwADM4';
  const second = 'bbbbbbbbbbb';
  const approved = ["EE3av9uzrZs","v9a5bsC8uJk","d6ySodraX_I","M7oMvlnjN98","MYiTg539l_c","8fV4_iu2q3s","Lsvmd7Kys3k","4mQ8pKTBbmA","Q76v8IMsmf0","-Rf1wE_mmNI","1s_29igEqcs","ETAbAOo6IXA"];
  const secondPreset = 'ZNWfZclu72c';
  const workVideo = '80mAjV1XUUc';
  const milestoneLive = 'AV7LET05IsU';
  const movingLive = 'GufBjf0AvuU';
  await page.clock.install({ time: new Date('2026-11-09T09:00:00Z') });
  await page.addInitScript(({ first, second }) => {
    localStorage.setItem('fischers2017ViewerCacheV5', JSON.stringify({
      videos: [
        { id: first, title: '通常の候補 A', durationSeconds: 583 },
        { id: second, title: '通常の候補 B', durationSeconds: 779 }
      ].map(video => ({ ...video, publishedAt: '2024-01-01T00:00:00Z' })),
      archiveComplete: true,
      savedAt: new Date().toISOString()
    }));
  }, { first, second });
  let dataApiCalls = 0;
  await page.route('**/www.googleapis.com/youtube/v3/**', route => { dataApiCalls++; return route.abort(); });
  await page.route('**/www.youtube.com/iframe_api', route => route.fulfill({
    contentType: 'application/javascript', body: `
      window.YT={Player:class {
        constructor(id,config){window.testPlayerVars=config.playerVars;this.events=config.events;this.pos=0;this.state=2;
          this.frame=document.createElement('iframe');this.frame.id=id;
          document.getElementById(id).replaceWith(this.frame);
          setTimeout(()=>this.events.onReady({target:this}),0);}
        getIframe(){return this.frame;}
        loadVideoById(data){clearTimeout(this.timer);this.id=data.videoId;this.pos=data.startSeconds||0;this.playVideo();}
        playVideo(){this.start=Date.now()-this.pos*1000;this.state=1;this.events.onStateChange({data:1});
          clearTimeout(this.timer);this.timer=setTimeout(()=>{this.pos=this.getDuration();this.state=0;this.events.onStateChange({data:0});},(this.getDuration()-this.pos)*1000);}
        getVideoData(){return {video_id:this.id};}
        getCurrentTime(){return this.state===1?Math.min(this.getDuration(),(Date.now()-this.start)/1000):this.pos;}
        pauseVideo(){this.pos=this.getCurrentTime();this.state=2;clearTimeout(this.timer);this.events.onStateChange({data:2});}
        getPlayerState(){return this.state;}
        getDuration(){return {'${first}':583,'${second}':779,'${secondPreset}':779,'${workVideo}':5403,'${milestoneLive}':9990,'${movingLive}':7693,'${approved[6]}':344,'${nature}':7200,'${piano}':4482}[this.id];}
        seekTo(value){this.pos=value;if(this.state===1)this.playVideo();}
        stopVideo(){clearTimeout(this.timer);this.state=0;window.testStopCalled=true;}
        destroy(){clearTimeout(this.timer);this.frame.remove();}
      }};window.onYouTubeIframeAPIReady();`
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:8876/?channel=milk', { waitUntil: 'domcontentloaded' });
  check(await page.getByRole('navigation', { name: 'YouTubeチャンネル' }).count() === 0, 'Legacy channel URLs open the Fischer-only app');
  check(await page.locator('#presetList button:visible').count() === 6, 'Six presets shown before selection');
  check(await page.locator('#selectionDock').isHidden(), 'No timer until selection starts');
  await page.screenshot({ path: 'output/playwright/quest-mobile-presets.png' });
  for (const [id, duration] of [[milestoneLive, '2時間46分30秒'], [movingLive, '2時間8分13秒']]) {
    await page.locator('#presetList [data-select="' + id + '"]').click();
    await page.locator('#pauseQuest').waitFor();
    check(await page.locator('#playerMeta').innerText() === duration, 'Live archive plays as a preset with its recorded duration');
    await page.locator('#backToPresets').click();
  }
  await page.getByRole('button', { name: '選択スタート', exact: true }).click();
  check(await page.locator('#presetPanel').isHidden(), 'Presets are hidden during normal selection');
  await page.locator('#grid .thumb-btn[data-select="' + first + '"]').click();
  await page.locator('#grid .thumb-btn[data-select="' + second + '"]').click();
  await page.clock.runFor(500);
  check(await page.locator('#totalDuration').innerText() === '22分42秒', 'Total duration without a key');
  check(await page.locator('#playSelection').isEnabled(), 'Manual play is available before time runs out');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile overflow');
  await page.screenshot({ path: 'output/playwright/quest-mobile-selection.png', fullPage: true });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.screenshot({ path: 'output/playwright/quest-desktop-selection.png', fullPage: true });
  await page.clock.runFor(10000);
  await page.clock.runFor(500);
  check(await page.locator('#catalog').isHidden(), 'Catalog hidden during playback');
  check(await page.locator('#playerProgress').innerText() === '1 / 2 本', 'First video');
  check(await page.locator('#endQuest').isHidden(), 'No finish button until the last video');
  check(await page.evaluate(() => window.testPlayerVars.controls === 0 && window.testPlayerVars.disablekb === 1), 'YouTube seek bar and keyboard shortcuts are disabled');
  check(await page.locator('#backToPresets').isHidden() && await page.locator('#watchPresets').isHidden(), 'Preset navigation is unavailable in the queue');
  check(await page.locator('#presetTimer').isHidden(), 'Pause timer is unavailable in the queue');
  await page.locator('#pauseQuest').click();
  const checkpoint = () => page.evaluate(() => JSON.parse(localStorage.getItem('fischersQuestV1')).checkpoint);
  const pausedAt = await checkpoint();
  await page.locator('#seekForward').click();
  check(await checkpoint() >= pausedAt + 10, 'Forward seek is saved while paused');
  await page.locator('#resumeQuest').click();
  await page.clock.runFor(583000);
  check(await page.locator('#playerProgress').innerText() === '2 / 2 本', 'Automatic next video');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: '視聴を終了', exact: true }).click();
  check(await page.locator('#cooldown').isVisible(), 'Finish button locks immediately during the last video');
  check(await page.locator('iframe').count() === 0, 'No hidden player');
  check(await page.locator('#planning').isHidden() && await page.locator('#catalog').isHidden(), 'Normal viewing stays locked');
  check(await page.locator('#presetList button:visible').count() === 6, 'Locked screen still offers the presets');
  const lockUntil = () => page.evaluate(() => localStorage.getItem('fischersQuestLockUntilV1'));
  const originalLock = await lockUntil();
  await page.screenshot({ path: 'output/playwright/quest-mobile-locked.png' });
  await page.reload();
  check(await page.locator('#cooldown').isVisible(), 'Lock survives reload');
  await page.locator('#presetList [data-select="' + workVideo + '"]').click();
  await page.clock.runFor(500);
  check(await page.locator('#watchArea').isVisible(), 'Preset opens immediately without selection');
  check(await page.locator('#endQuest').isHidden(), 'No finish-and-lock button for presets');
  check(await page.locator('#playerProgress').innerText() === '1 / 1 本', 'Only the tapped video plays');
  check(await page.locator('#playerMeta').innerText() === '1時間30分3秒', 'New preset shows its actual duration');
  check(await page.locator('#pauseQuest').isVisible(), 'Preset starts playing');
  check(await page.locator('#selectionDock').isHidden(), 'Direct playback skips the selection timer');
  check(await page.evaluate(() => window.testPlayerVars.controls === 1 && window.testPlayerVars.disablekb === 0), 'Direct presets use normal YouTube seeking');
  check(await page.locator('#watchPresetList button:visible').count() === 6, 'Preset choices remain available while playing');
  check(await page.locator('#watchPresetList [data-select="' + workVideo + '"]').isDisabled(), 'Current preset is marked');
  await page.locator('#presetTimerMinutes').fill('1');
  await page.locator('#presetRestMinutes').fill('1');
  await page.locator('#presetTimerStart').click();
  check(await page.locator('#presetTimerRemaining').isVisible(), 'Focus schedule shows remaining time');
  await page.screenshot({ path: 'output/playwright/quest-mobile-preset-player.png' });
  await page.locator('#watchPresetList [data-select="' + secondPreset + '"]').click();
  check(await page.locator('#playerMeta').innerText() === '12分59秒', 'Switches to a different preset');
  check(await page.locator('iframe').count() === 1, 'Only one player after switching');
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await page.locator('#backToPresets').isVisible(), 'Preset navigation remains after reload');
  check(await page.locator('#cooldown').isVisible() && await lockUntil() === originalLock, 'Preset reload keeps the original cooldown');
  check(await page.locator('#presetTimerCancel').isVisible(), 'Pause timer survives switching and reload');
  await page.locator('#resumeQuest').click();
  await page.clock.runFor(500);
  await page.locator('iframe').waitFor();
  await page.clock.runFor(60000);
  check(await page.locator('#restScreen').isVisible(), 'Focus expiry opens rest');
  check(await page.locator('iframe').count() === 0, 'No playback during rest');
  check(await page.locator('#app').evaluate(app => app.inert), 'Rest blocks app controls');
  await page.screenshot({ path: 'output/playwright/quest-mobile-rest.png' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await page.locator('#restScreen').isVisible(), 'Rest survives reload');
  await page.clock.runFor(60000);
  check(await page.locator('#restScreen').isHidden() && await page.locator('#resumeQuest').isEnabled(), 'Focus rest ends without a tap challenge');
  check(await page.locator('iframe').count() === 0, 'No autoplay after rest');
  await page.locator('#resumeQuest').click();
  await page.locator('#pauseQuest').waitFor();
  await page.clock.fastForward(779000);
  check(await page.locator('#playerMessage').innerText() === '再生が終了しました。', 'Preset finished normally');
  check(await page.locator('#watchPresets').isVisible() && await lockUntil() === originalLock, 'Finishing a preset does not extend the cooldown');
  await page.locator('#backToPresets').click();
  check(await page.locator('#presetPanel').isVisible() && await page.locator('#watchArea').isHidden(), 'Back returns to the list');
  check(await page.locator('iframe').count() === 0 && await page.locator('#cooldown').isVisible(), 'Back stops the preset and keeps the original lock');
  await page.locator('#presetList [data-select="' + workVideo + '"]').click();
  await page.clock.runFor(500);
  await page.clock.fastForward(1801000);
  check(await page.locator('#cooldown').isHidden() && await page.locator('#pauseQuest').isVisible(), 'Cooldown expires without stopping playback');
  await page.locator('#backToPresets').click();
  check(await page.locator('#catalog').isVisible() && await page.locator('#startQuest').isEnabled(), 'Ordinary selection is available again');
  await page.clock.setSystemTime(new Date('2026-11-09T11:29:00Z'));
  await page.clock.runFor(1000);
  check(await page.locator('#viewingSetup').isVisible() && await page.locator('#planning').isHidden(), 'Evening viewing time is set first');
  check((await page.locator('#viewingMinutes option').evaluateAll(options => options.map(o => o.value))).join(',') === '15,16,17,18,19,20', 'Only 15 through 20 minutes are offered');
  check(await page.locator('#viewingMinutes').inputValue() === '15', '15 minutes is the default');
  await page.screenshot({ path: 'output/playwright/quest-mobile-viewing-time.png' });
  await page.locator('#viewingMinutes').selectOption('20');
  await page.locator('#viewingForm button[type=submit]').click();
  await page.locator('#changeViewingTime').click();
  check(await page.locator('#viewingMinutes').inputValue() === '20', 'Editing opens with the chosen duration');
  await page.locator('#viewingMinutes').selectOption('19');
  await page.locator('#viewingForm button[type=submit]').click();
  await page.locator('#startQuest').click();
  await page.locator('#grid .thumb-btn[data-select="' + second + '"]').click();
  await page.locator('#playSelection').click();
  await page.locator('#pauseQuest').waitFor();
  check(await page.locator('#watchArea').isVisible(), 'Evening selections play immediately');
  check(await page.locator('#viewingRemaining').isVisible(), 'Playback shows the time remaining');
  check(await page.locator('#changeViewingTime').isHidden(), 'Playback cannot reopen the viewing time editor');
  const viewingState = () => page.evaluate(() => JSON.parse(localStorage.getItem('fischersQuestV1')));
  const deadline = (await viewingState()).viewingUntil;
  await page.clock.runFor(65000);
  check(await page.locator('#restScreen').isHidden() && await page.locator('#pauseQuest').isVisible(), 'Playback continues past 20:30');
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await page.locator('#restScreen').isHidden() && await page.locator('#resumeQuest').isVisible(), 'The former rest window does not block resume after reloading');
  check(await page.locator('iframe').count() === 0 && await checkpoint() > 0, 'Reload stays paused and saves progress');
  check((await viewingState()).viewingUntil === deadline, 'Reload preserves the original viewing cutoff');
  await page.locator('#resumeQuest').click();
  await page.locator('#pauseQuest').waitFor();
  await page.locator('#pauseQuest').click();
  await page.clock.setSystemTime(new Date(deadline));
  await page.clock.runFor(1000);
  check(await page.locator('iframe').count() === 0 && await page.locator('#watchArea').isHidden(), 'Paused playback closes at the cutoff');
  const ended = await viewingState();
  check(ended.items.length === 0 && ended.checkpoint === 0 && ended.viewingMinutes === 0, 'Cutoff resets the queue and viewing progress');
  check(ended.fullLockUntil === deadline + 1800000, 'Evening countdown locks all videos for 30 minutes from expiry');
  check(await page.locator('#lockTitle').innerText() === 'すべての動画をロック中', 'The full lock is clearly indicated');
  check(await page.locator('#presetPanel').isHidden() && await page.locator('#viewingSetup').isHidden(), 'Full lock hides presets and time setup');
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await page.locator('#cooldown').isVisible() && await page.locator('#presetPanel').isHidden() && await page.locator('iframe').count() === 0, 'Reload keeps every video unavailable');
  check((await viewingState()).fullLockUntil === ended.fullLockUntil, 'Reload preserves the original unlock time');
  await page.clock.setSystemTime(new Date(ended.fullLockUntil));
  await page.clock.runFor(1000);
  check(await page.locator('#cooldown').isHidden() && await page.locator('#viewingSetup').isVisible(), 'Next session starts with a fresh time setting');
  check(await page.locator('iframe').count() === 0, 'Unlock does not autoplay');
  check(await page.locator('#viewingMinutes').inputValue() === '15', 'Each new session defaults to 15 minutes');
  await page.locator('#viewingForm button[type=submit]').click();
  await page.setViewportSize({ width: 360, height: 780 });
  await page.locator('#startQuest').click();
  check(await page.locator('#selectionCountdown').isHidden(), 'Selection has no countdown after 20:30 JST');
  await page.locator('#grid .thumb-btn[data-select="' + first + '"]').click();
  await page.clock.runFor(15000);
  check(await page.locator('#candidatePanel').isVisible() && await page.locator('iframe').count() === 0, 'Untimed selection does not autoplay');
  check((await viewingState()).viewingUntil === 0, 'Selection does not use the viewing budget');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Untimed selection fits on mobile');
  await page.locator('#changeViewingTimeBottom').click();
  check(await page.locator('#viewingMinutes').inputValue() === '15', 'The selection dock can reopen time setup');
  await page.locator('#viewingMinutes').selectOption('20');
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  check((await viewingState()).viewingMinutes === 15 && (await viewingState()).items[0]?.id === first, 'Back keeps the previous time and selected video');
  check(await page.locator('#candidatePanel').isVisible(), 'Back returns to the selection screen');
  await page.getByRole('button', { name: '選択をやめる', exact: true }).click();
  check(await page.locator('#presetPanel').isVisible(), 'Cancelling selection shows the presets again');
  await page.locator('#presetList [data-select="' + workVideo + '"]').click();
  await page.locator('#pauseQuest').waitFor();
  const presetDeadline = (await viewingState()).viewingUntil;
  await page.clock.setSystemTime(new Date(presetDeadline));
  await page.clock.runFor(1000);
  check(await page.locator('iframe').count() === 0 && await page.locator('#presetPanel').isHidden(), 'Time expiry stops a playing preset and locks the rest');
  check((await viewingState()).fullLockUntil === presetDeadline + 1800000, 'Preset-only playback gets the same full lock');
  check(await page.locator('#intervalPanel, #restTapButton').count() === 0, 'Obsolete controls are not rendered');
  check(dataApiCalls === 0, 'Preset selection and playback do not call the Data API');
  await page.clock.setSystemTime(new Date('2026-11-10T12:59:30Z'));
  await page.clock.runFor(1000);
  await page.locator('#viewingForm button[type=submit]').click();
  await page.locator('#recoverySettings summary').click();
  await page.locator('#recoveryOptions input').first().waitFor();
  check(await page.locator('#recoveryOptions input:checked').count() === 14, 'The twelve recovery videos and both nature entries are enabled initially');
  check(await page.locator('#naturePanel').isHidden(), 'Nature does not change the daytime choices');
  await page.locator('#recoveryOptions [data-recovery="' + workVideo + '"]').check();
  await page.locator('#presetList [data-select="' + secondPreset + '"]').click();
  await page.locator('#pauseQuest').waitFor();
  await page.clock.setSystemTime(new Date('2026-11-10T13:00:00Z'));
  await page.clock.runFor(1000);
  check(await page.locator('iframe').count() === 0 && await page.locator('#catalog').isHidden(), '22:00 stops other videos and hides the catalog');
  check(await page.locator('#viewingHeading').innerText() === 'お休みタイマー', 'Nighttime has a separate timer setup');
  check((await page.locator('#viewingMinutes option').evaluateAll(options => options.map(o => o.value))).join(',') === '15,30,60,120', 'Sleep durations are 15, 30, 60 and 120 minutes');
  await page.locator('#viewingMinutes').selectOption('120');
  await page.locator('#viewingForm button[type=submit]').click();
  const choices = await page.locator('#presetList button:visible').evaluateAll(buttons => buttons.map(b => b.dataset.select));
  check(choices.join(',') === [...approved, workVideo].join(',') && await page.locator('#recoverySettings').isHidden(), 'At night only the twelve requested videos and a manual addition remain');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'The full recovery list fits on mobile');
  await page.screenshot({ path: 'output/playwright/recovery-list-mobile.png', fullPage: true });
  const natureIds = await page.locator('#natureList button:visible').evaluateAll(buttons => buttons.map(b => b.dataset.select));
  check(await page.locator('#natureHeading').innerText() === '自然音' && natureIds.join(',') === [nature, piano].join(','), 'Both nature videos are grouped separately and in order');
  await page.locator('#natureList [data-select="' + nature + '"]').click();
  await page.locator('#pauseQuest').waitFor();
  check((await viewingState()).items[0].id === nature && (await viewingState()).items[0].durationSeconds === 7200, 'The supplied two-hour video opens from the nature group');
  const originalDeadline = (await viewingState()).viewingUntil;
  check(await page.evaluate(() => quest.sleepMode && Math.abs(quest.viewingUntil-Date.now()-7200000)<5000), 'The two-hour timer is independent of the evening limit');
  check(await page.locator('#watchNatureList [data-select="' + nature + '"]').isDisabled(), 'Currently playing nature video is marked');
  await page.locator('#watchNatureList [data-select="' + piano + '"]').click();
  await page.locator('#pauseQuest').waitFor();
  const switched = await viewingState();
  check(switched.items[0].id === piano && switched.items[0].durationSeconds === 4482, 'The YouTube Music link opens as the second nature entry');
  check(switched.viewingUntil === originalDeadline && await page.locator('iframe').count() === 1, 'Switching nature videos keeps one player and the original sleep timer');
  check(await page.locator('#watchNatureList [data-select="' + piano + '"]').isDisabled(), 'The second nature entry is marked during playback');
  await page.locator('#watchPresetList [data-select="' + approved[6] + '"]').click();
  await page.locator('#pauseQuest').waitFor();
  check((await viewingState()).items[0].id === approved[6], 'The second URL in the joined pair opens independently');
  check((await viewingState()).viewingUntil === originalDeadline, 'Changing to a supplied video cannot extend the timer');
  await page.locator('#backToPresets').click();
  check(await page.locator('#natureHeading').evaluate(el => el === document.activeElement), 'Back returns to the first night heading');
  await page.locator('#presetList [data-select="' + workVideo + '"]').click();
  await page.locator('#pauseQuest').waitFor();
  check((await viewingState()).viewingUntil === originalDeadline, 'Entering night mode does not reset the viewing deadline');
  await page.locator('#sleepMinutes').selectOption('30');
  await page.locator('#sleepControls button[type=submit]').click();
  const sleepUntil = (await viewingState()).viewingUntil;
  check(await page.locator('#viewingRemaining').innerText().then(s => s.includes('お休みタイマー')), 'Sleep countdown is shown');
  check(await page.evaluate(() => Math.abs(quest.viewingUntil-Date.now()-1800000)<5000), 'Manual timer change counts from the button press');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'The sleep controls fit the phone');
  await page.screenshot({ path: 'output/playwright/quest-night-recovery.png', fullPage: true });
  await page.clock.setSystemTime(new Date(sleepUntil));
  await page.clock.runFor(1000);
  check(await page.evaluate(() => window.testStopCalled && !document.querySelector('iframe')), 'Sleep expiry stops audio and removes the embedded player');
  check(await page.locator('#cooldown').isHidden() && await page.locator('#viewingSetup').isVisible(), 'Sleep expiry does not lock the app');
  check((await viewingState()).fullLockUntil === 0 && (await viewingState()).viewingUntil === 0, 'No extra lock or autoplay after sleep');
  await page.locator('#viewingMinutes').selectOption('60');
  await page.locator('#viewingForm button[type=submit]').click();
  check(await page.locator('#natureList button:visible').count() === 2 && await page.locator('iframe').count() === 0, 'A new timer shows both nature videos without autoplay');
  check(dataApiCalls === 0, 'Night mode only uses saved recovery videos');
  console.log('PASS browser: evening cutoff during paused and preset playback, full lock across reload, and fresh setup after unlock');
}
