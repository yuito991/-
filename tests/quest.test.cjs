const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
process.env.TZ = 'Asia/Tokyo';

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const KEY = 'fischersQuestV1';
const LOCK = 'fischersQuestLockUntilV1';
const FULL_LOCK = 'fischersAllVideosLockUntilV1';
const fixtures = ['aaaaaaaaaaa', 'bbbbbbbbbbb'].map((id, index) => ({
  id, title: 'Video ' + (index + 1), description: '',
  publishedAt: '2026-11-01T00:00:00Z', year: 2026,
  thumbnail: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'
}));

function boot(saved = new Map(), startAt = '2026-11-09T09:59:00Z', search = '') {
  let now = new Date(startAt).getTime();
  const nodes = new Map();
  function element(id) {
    if (nodes.has(id)) return nodes.get(id);
    const classes = new Set();
    const node = {
      id, value: id === 'yearFrom' ? '2016' : id === 'yearTo' || id === 'libraryFilter' ? 'all' : id === 'sort' ? 'new' : '',
      hidden: false, disabled: false, textContent: '', options: [],
      classList: {
        add: (...values) => values.forEach(v => classes.add(v)),
        remove: (...values) => values.forEach(v => classes.delete(v)),
        toggle: (v, force) => force ? classes.add(v) : classes.delete(v)
      },
      addEventListener() {}, scrollIntoView() {}, focus() {}, setAttribute() {}, remove() {},
      appendChild() {}, querySelector: () => element('panel'),
      set innerHTML(value) { this.html = value; this.options = [...value.matchAll(/value="([^"]*)"/g)].map(m => ({ value: m[1] })); },
      get innerHTML() { return this.html || ''; }
    };
    nodes.set(id, node);
    return node;
  }
  const context = vm.createContext({
    console, URL, URLSearchParams, Intl, Set, Map,
    Date: class extends Date { static now() { return now; } },
    document: { getElementById: element, body: element('body'), head: element('head'), createElement: element, addEventListener() {} },
    window: { setTimeout: () => 1, clearTimeout() {}, setInterval() {}, addEventListener() {} },
    location: { protocol: 'https:', origin: 'https://test.example', search },
    localStorage: { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value), removeItem: key => saved.delete(key) },
    fetch: async () => ({ ok: true, json: async () => ({ items: fixtures.map((v, i) => ({ id: v.id, contentDetails: { duration: i ? 'PT2M5S' : 'PT1M5S' }, status: { embeddable: true }, snippet: { liveBroadcastContent: 'none' } })) }) })
  });
  vm.runInContext(source, context);
  return { context, nodes, saved, advance: ms => { now += ms; }, run: code => vm.runInContext(code, context), get: code => JSON.parse(vm.runInContext('JSON.stringify(' + code + ')', context)) };
}

async function main() {
  const app = boot();
  app.run('allVideos=' + JSON.stringify(fixtures));
  app.run('beginSelection()');
  app.run('selectVideo("aaaaaaaaaaa"); selectVideo("bbbbbbbbbbb");');
  assert.equal(app.nodes.get('startQuest').disabled, true);
  app.run('els.apiKey.value="test-key"');
  await app.run('loadDurations()');
  assert.equal(app.nodes.get('totalDuration').textContent, '3分10秒');
  assert.equal(app.nodes.get('startQuest').disabled, false);
  assert.match(app.nodes.get('finishTime').textContent, /11\/9.*19:02/);
  assert.match(app.run('clockTime(Date.parse("2026-11-09T15:02:00Z"))'), /11\/10.*00:02/);
  app.run('changeQueue("bbbbbbbbbbb","up")');
  assert.deepEqual(app.get('quest.items.map(v=>v.id)'), ['bbbbbbbbbbb', 'aaaaaaaaaaa']);
  app.run('resumeQuest=()=>{};startQuest();');
  app.run('selectVideo("aaaaaaaaaaa");changeQueue("aaaaaaaaaaa","up");');
  assert.deepEqual(app.get('quest.items.map(v=>v.id)'), ['bbbbbbbbbbb', 'aaaaaaaaaaa']);

  const reloaded = boot(app.saved);
  assert.equal(reloaded.get('quest.phase'), 'running');
  assert.equal(reloaded.get('quest.index'), 0);
  assert.equal(reloaded.nodes.get('catalog').hidden, true);

  app.run(`playerReady=true;hasPlayed=true;
    player={pos:90,id:'bbbbbbbbbbb',destroy(){this.destroyed=true;},
      getVideoData(){return {video_id:this.id};},getCurrentTime(){return this.pos;},
      getDuration(){return this.id==='bbbbbbbbbbb'?125:65;},
      seekTo(target){if(target<=this.pos)throw new Error('Playback must only seek forward');this.pos=target;},
      loadVideoById(value){this.id=value.videoId;this.pos=value.startSeconds;}};
    recordProgress(true);`);
  assert.equal(app.get('quest.checkpoint'), 90, 'Forward seeking is saved');
  app.run('seekForward()');
  assert.equal(app.get('player.pos'), 100, 'The forward button moves 10 seconds');
  assert.equal(boot(new Map(app.saved)).get('quest.checkpoint'), 100, 'Forward progress saves immediately');
  app.run('player.pos=42;onPlayerState({data:2});');
  assert.equal(boot(new Map(app.saved)).get('quest.checkpoint'), 100, 'A lower player position never overwrites the saved checkpoint');
  app.run('loadCurrentVideo()');
  assert.equal(app.get('player.pos'), 100, 'Resuming does not subtract time');

  const automatic = boot(new Map(app.saved));
  automatic.run(`playerReady=true;hasPlayed=true;
    player={getVideoData(){return {video_id:'bbbbbbbbbbb'};},loadVideoById(){}};
    finishCurrentVideo();`);
  assert.equal(automatic.get('quest.index'), 1, 'YouTube ended event advances even after seeking');

  assert.equal(app.nodes.get('nextVideo').hidden, false);
  assert.equal(app.nodes.get('endQuest').hidden, true);
  assert.equal(app.run('endQuest()'), false, 'Only the last item can be stopped early');
  assert.equal(app.run('advanceQuest()'), true);
  assert.equal(app.get('quest.index'), 1);
  assert.equal(app.get('quest.checkpoint'), 0);
  assert.equal(app.get('player.id'), 'aaaaaaaaaaa');
  assert.equal(app.get('state.watched.has("bbbbbbbbbbb")'), false, 'Manual skips do not mark the skipped video watched');
  assert.equal(app.nodes.get('nextVideo').hidden, true);
  assert.equal(app.nodes.get('endQuest').hidden, false);
  const stoppedEarly = boot(new Map(app.saved));
  stoppedEarly.run('player={destroy(){}};playerReady=true;');
  assert.equal(stoppedEarly.run('endQuest()'), true);
  assert.equal(stoppedEarly.get('quest.lockedUntil-Date.now()'), 1800000);
  assert.equal(stoppedEarly.get('player'), null, 'Early exit destroys the player');
  assert.equal(stoppedEarly.get('state.watched.has("aaaaaaaaaaa")'), false, 'Unfinished video is not marked watched');
  assert.equal(app.run('advanceQuest()'), false, 'There is no next-video action on the last item');
  app.run('finishCurrentVideo()');
  assert.equal(app.get('quest.phase'), 'running', 'Duplicate end events do not clear the next video');
  app.run('player.pos=65;hasPlayed=true;finishCurrentVideo();');
  assert.equal(app.get('quest.phase'), 'locked');
  assert.equal(app.nodes.get('cooldown').hidden, false);
  assert.equal(app.nodes.get('lockRemaining').textContent, '30:00');
  assert.equal(app.get('player'), null, 'No hidden player continues during lock');
  assert.equal(app.get('quest.lockedUntil-Date.now()'), 1800000);
  const locked = boot(new Map(app.saved));
  assert.equal(locked.get('quest.phase'), 'locked', 'Lock persists across reload');
  assert.equal(locked.nodes.get('presetPanel').hidden, false);
  assert.equal(locked.nodes.get('planning').hidden, true);
  locked.run('beginSelection();startQuest();');
  assert.equal(locked.get('quest.phase'), 'locked');
  const deadline = locked.get('quest.lockedUntil');
  locked.run('resumeQuest=()=>{}');
  assert.equal(locked.run('playPreset("VtKYjNo8IXI")'), true, 'A direct preset can play during cooldown');
  assert.equal(locked.get('quest.lockedUntil'), deadline);
  const lockedPreset = boot(new Map(locked.saved));
  assert.equal(lockedPreset.get('quest.presetMode'), true, 'Reload keeps the preset open during cooldown');
  assert.equal(lockedPreset.get('quest.lockedUntil'), deadline);
  assert.equal(lockedPreset.run('backToPresets()'), true);
  assert.equal(lockedPreset.get('quest.phase'), 'locked', 'Closing a preset restores the lock screen');
  assert.equal(lockedPreset.get('quest.lockedUntil'), deadline, 'Closing does not reset the timer');
  locked.advance(1800001);
  locked.run('tick()');
  assert.equal(locked.get('quest.phase'), 'running', 'Cooldown expires without interrupting a preset');
  assert.equal(locked.get('quest.lockedUntil'), 0);
  assert.equal(locked.saved.has(LOCK), false);
  locked.run('backToPresets()');
  assert.equal(locked.get('quest.phase'), 'planning');

  const failed = boot();
  failed.run('allVideos=' + JSON.stringify(fixtures));
  failed.run('beginSelection()');
  failed.run('selectVideo("aaaaaaaaaaa");els.apiKey.value="test-key";fetch=async()=>({ok:true,json:async()=>({items:[]})});');
  await failed.run('loadDurations()');
  assert.equal(failed.nodes.get('startQuest').disabled, true, 'Unavailable videos cannot start');
  assert.equal(failed.nodes.get('retryDurations').hidden, false);
  assert.equal(failed.run('parseDuration("P1DT2H3M4S")'), 93784);
  assert.equal(failed.run('parseDuration("PT0S")'), null);

  const regular = boot(new Map(automatic.saved));
  assert.equal(regular.run('backToPresets()'), false, 'The selected queue cannot use preset navigation');
  assert.equal(regular.run('playPreset("VtKYjNo8IXI")'), false);
  assert.equal(regular.run('setPresetTimer(1, 1)'), false, 'Only direct presets have focus and rest controls');

  const direct = boot();
  assert.equal(direct.nodes.get('presetPanel').hidden, false);
  assert.equal(direct.nodes.get('candidatePanel').hidden, true);
  assert.equal(direct.nodes.get('startQuest').disabled, true, 'No regular selection without an archive');
  const archives = boot();
  archives.run('resumeQuest=()=>{}');
  for (const [id, duration] of [['AV7LET05IsU', 9990], ['GufBjf0AvuU', 7693]]) {
    assert.equal(archives.run('playPreset(' + JSON.stringify(id) + ')'), true);
    assert.deepEqual(archives.get('quest.items.map(v=>[v.id,v.durationSeconds])'), [[id, duration]]);
    assert.equal(archives.get('quest.presetMode'), true);
  }
  assert.equal(direct.run('resumeQuest=()=>{};playPreset("80mAjV1XUUc")'), true);
  assert.deepEqual(direct.get('quest.items.map(v=>[v.id,v.durationSeconds])'), [['80mAjV1XUUc', 5403]]);
  assert.equal(direct.get('quest.selectionUntil'), 0);
  assert.equal(direct.nodes.get('presetPanel').hidden, true);
  assert.equal(direct.nodes.get('nextVideo').hidden, true);
  assert.equal(direct.nodes.get('endQuest').hidden, true);
  assert.equal(direct.run('endQuest()'), false, 'Direct presets have no finish-and-lock action');
  assert.equal(direct.nodes.get('backToPresets').hidden, false);
  assert.equal(direct.nodes.get('watchPresets').hidden, false);
  assert.equal(direct.nodes.get('presetTimer').hidden, false);
  assert.equal(boot(new Map(direct.saved)).get('quest.presetMode'), true, 'Single preset mode survives reload');
  direct.run(`quest.checkpoint=120;hasPlayed=true;playerReady=true;
    player={id:'80mAjV1XUUc',pos:60,getVideoData(){return {video_id:this.id};},getCurrentTime(){return this.pos;},
      getPlayerState(){return 1;},
      loadVideoById(v){this.id=v.videoId;this.pos=v.startSeconds;},destroy(){this.destroyed=true;}};
    recordProgress(true);`);
  assert.equal(direct.get('quest.checkpoint'), 60, 'A single preset allows backward seeking');
  assert.equal(direct.run('setPresetTimer(0, 1)'), false);
  assert.equal(direct.run('setPresetTimer(1, 0)'), false);
  assert.equal(direct.run('setPresetTimer(1, 2)'), true);
  const schedule = direct.get('focusSchedule');
  assert.equal(schedule.restAt - schedule.focusAt, 120000);
  assert.deepEqual(boot(new Map(direct.saved)).get('focusSchedule'), schedule);
  direct.advance(59000);
  direct.run('tick()');
  assert.equal(direct.nodes.get('presetTimerRemaining').textContent, '集中 残り 00:01 · 休憩 2分');
  assert.equal(direct.nodes.get('restScreen').hidden, true);
  assert.equal(direct.run('playPreset("VtKYjNo8IXI")'), true, 'An open preset can switch directly to another');
  assert.equal(direct.get('player.id'), 'VtKYjNo8IXI');
  assert.equal(direct.get('player.pos'), 0);
  assert.deepEqual(direct.get('focusSchedule'), schedule, 'Switching keeps both deadlines');
  direct.advance(1000);
  assert.equal(direct.run('cancelPresetTimer()'), false, 'Rest cannot be cancelled even before the next tick');
  direct.run('player.pos=40;hasPlayed=true;tick();tick()');
  assert.equal(direct.get('player'), null, 'Rest removes the player at focus expiry');
  assert.equal(direct.get('quest.checkpoint'), 40);
  assert.equal(direct.nodes.get('restRemaining').textContent, '02:00');
  assert.equal(direct.nodes.get('app').inert, true);
  assert.equal(direct.run('backToPresets()'), false);
  assert.equal(direct.run('playPreset("ZNWfZclu72c")'), false, 'Other presets cannot open during rest');
  assert.equal(direct.run('startPlayback(quest.items)'), false, 'Ordinary playback is blocked too');
  const restReload = boot(new Map(direct.saved));
  restReload.advance(65000);
  restReload.run('tick()');
  assert.equal(restReload.nodes.get('restRemaining').textContent, '01:55', 'Reload uses the same rest deadline');
  direct.advance(120000);
  direct.run('tick()');
  assert.equal(direct.get('focusSchedule'), null);
  assert.equal(direct.nodes.get('app').inert, false);
  assert.equal(direct.nodes.get('restScreen').hidden, true);
  assert.equal(direct.get('player'), null, 'Rest expiry does not autoplay');
  assert.equal(direct.saved.has(LOCK), false);
  assert.equal(direct.run('playPreset("ZNWfZclu72c")'), true);
  direct.run('setPresetTimer(1, 1);cancelPresetTimer();');
  assert.equal(direct.get('focusSchedule'), null);
  direct.run('setPresetTimer(1, 1)');
  assert.equal(direct.run('backToPresets()'), true);
  assert.equal(direct.get('focusSchedule'), null, 'Leaving during focus clears the timer');
  assert.equal(direct.get('player'), null);
  assert.equal(direct.get('quest.phase'), 'planning');
  assert.equal(direct.nodes.get('viewingSetup').hidden, false, 'A new evening session needs a time setting');
  assert.equal(direct.nodes.get('presetPanel').hidden, true);
  assert.equal(direct.saved.has(LOCK), false, 'Returning early does not lock the site');
  assert.equal(app.run('backToPresets()'), false, 'Cooldown cannot be dismissed');
  assert.ok(app.saved.has(KEY));
  console.log('PASS: selection, duration API, seeking/resume, next button, automatic advance, duplicate ends, cooldown, expiry');
}
function testEveningPlayback() {
  const evening = boot(new Map(), '2026-11-09T09:59:59Z');
  evening.run(`resumeQuest=()=>{};startPlayback([{...PRESET_VIDEOS.get('80mAjV1XUUc')}]);
    playerReady=true;hasPlayed=true;
    player={getPlayerState(){return 1;},getVideoData(){return {video_id:'80mAjV1XUUc'};},getCurrentTime(){return 45;},destroy(){}};
  `);
  evening.advance(1000);
  evening.run('tick()');
  assert.equal(evening.run('currentVideoMatches()'), true, '19:00 does not interrupt playback');

  evening.advance(90 * 60000);
  evening.run('tick()');
  assert.equal(evening.run('currentVideoMatches()'), true, '20:30 does not interrupt playback');
  assert.equal(evening.nodes.get('restScreen').hidden, true);
  assert.equal(evening.get('quest.checkpoint'), 45);

  const at2032 = '2026-11-09T11:32:00Z';
  const reload = boot(new Map(evening.saved), at2032);
  assert.equal(reload.nodes.get('viewingSetup').hidden, false, 'An unbudgeted video needs time setup on an evening reload');
  reload.run('setViewingTime(15)');
  assert.equal(reload.nodes.get('watchArea').hidden, false, 'Time setup allows resume from the daytime checkpoint');
  assert.equal(reload.get('quest.checkpoint'), 45);
  assert.equal(reload.get('player'), null, 'Reload does not autoplay');

  const scheduled = new Map(evening.saved);
  scheduled.set('fischersFocusScheduleV1', JSON.stringify({
    focusAt: Date.parse('2026-11-09T11:30:00Z'), restAt: Date.parse('2026-11-09T11:36:00Z')
  }));
  const manualRest = boot(scheduled, at2032);
  assert.equal(manualRest.nodes.get('restRemaining').textContent, '04:00');
  manualRest.advance(180000);
  manualRest.run('tick()');
  assert.equal(manualRest.nodes.get('restScreen').hidden, false, '20:35 does not release a user-scheduled rest');

  console.log('PASS: no fixed evening interruption, preserved checkpoint and independent focus rest');
}
function testViewingExpiry() {
  const evening = boot(new Map(), '2026-11-09T10:00:00Z');
  assert.equal(evening.run('playPreset("80mAjV1XUUc")'), false, 'Presets also require evening time setup');
  evening.run(`resumeQuest=()=>{};setViewingTime(20);
    startPlayback([{ ...PRESET_VIDEOS.get('80mAjV1XUUc') }]);
    playerReady=true;hasPlayed=true;
    player={getPlayerState(){return 2;},getVideoData(){return {video_id:'80mAjV1XUUc'};},getCurrentTime(){return 20;},destroy(){}};
    recordProgress(true);
  `);
  const deadline = evening.get('quest.viewingUntil');
  assert.equal(deadline - evening.get('Date.now()'), 1200000);
  const stillRunning = boot(new Map(evening.saved), '2026-11-09T10:05:00Z');
  assert.equal(stillRunning.get('quest.viewingUntil'), deadline, 'Reload keeps the original end time');
  assert.equal(stillRunning.get('quest.checkpoint'), 20);
  assert.equal(stillRunning.nodes.get('viewingSetup').hidden, true);
  const expired = boot(new Map(evening.saved), '2026-11-09T10:51:00Z');
  assert.equal(expired.get('quest.phase'), 'planning', 'A long absence does not restart a cooldown');
  assert.equal(expired.nodes.get('viewingSetup').hidden, false);
  assert.deepEqual(expired.get('quest.items'), []);
  evening.advance(1200000);
  evening.run('tick()');
  assert.equal(evening.get('player'), null, 'Time expiry ends a paused video');
  assert.equal(evening.get('quest.checkpoint'), 0);
  assert.deepEqual(evening.get('quest.items'), []);
  assert.equal(evening.get('quest.viewingMinutes'), 0);
  assert.equal(evening.get('quest.phase'), 'locked');
  assert.equal(evening.get('quest.lockedUntil'), deadline + 1800000);
  assert.equal(evening.get('quest.fullLockUntil'), deadline + 1800000);
  assert.equal(evening.nodes.get('presetPanel').hidden, true);
  assert.equal(evening.run('playPreset("80mAjV1XUUc")'), false);

  const preset = boot(new Map(), '2026-11-09T10:00:00Z');
  preset.run('resumeQuest=()=>{};setViewingTime(15);playPreset("80mAjV1XUUc")');
  const presetDeadline = preset.get('quest.viewingUntil');
  preset.advance(120000);
  preset.run('playPreset("AV7LET05IsU");backToPresets()');
  assert.equal(preset.get('quest.viewingUntil'), presetDeadline, 'Switching or returning to the list keeps the original timer');
  preset.run('playPreset("GufBjf0AvuU")');
  assert.equal(preset.get('quest.viewingUntil'), presetDeadline);
  const previousPresetState = preset.saved.get(KEY);
  preset.advance(780000);
  preset.run('tick()');
  assert.deepEqual(preset.get('quest.items'), []);
  assert.equal(preset.get('quest.phase'), 'locked');
  assert.equal(preset.get('quest.fullLockUntil'), presetDeadline + 1800000);
  assert.equal(preset.nodes.get('viewingSetup').hidden, true);
  assert.equal(preset.nodes.get('presetPanel').hidden, true);
  assert.equal(preset.nodes.get('cooldown').hidden, false);
  assert.equal(preset.run('setViewingTime(15)'), false, 'The viewing budget cannot be reset during cooldown');

  const saved = new Map(preset.saved);
  assert.equal(Number(saved.get(FULL_LOCK)), presetDeadline + 1800000);
  saved.set(KEY, previousPresetState);
  const reloaded = boot(saved, '2026-11-09T10:30:00Z');
  assert.equal(reloaded.get('quest.phase'), 'locked', 'The full cooldown takes priority over older playback state');
  assert.equal(reloaded.get('quest.fullLockUntil'), presetDeadline + 1800000, 'Reload does not extend the cooldown');
  assert.equal(reloaded.run('playPreset("GufBjf0AvuU")'), false);
  reloaded.advance(899999);
  reloaded.run('tick()');
  assert.equal(reloaded.nodes.get('viewingSetup').hidden, true);
  reloaded.advance(1);
  reloaded.run('tick()');
  assert.equal(reloaded.get('quest.phase'), 'planning');
  assert.equal(reloaded.nodes.get('cooldown').hidden, true);
  assert.equal(reloaded.nodes.get('viewingSetup').hidden, false);
  assert.equal(reloaded.run('setViewingTime(15)'), true, 'Next session requires a new time');
  console.log('PASS: hard viewing cutoff, pause and reload, renewed setup and all playback paths');
}
module.exports = { boot, fixtures };
if (require.main === module) main().then(testEveningPlayback).then(testViewingExpiry).catch(error => { console.error(error); process.exitCode = 1; });
