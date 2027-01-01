const assert = require('node:assert/strict');
const { boot } = require('./quest.test.cjs');
const night = '2026-11-09T13:00:00Z'; // 22:00 in Tokyo

for (const minutes of [15, 30, 60, 120]) {
  const app = boot(new Map(), night);
  app.run('resumeQuest=()=>{}');
  assert.equal(app.run('setViewingTime(' + minutes + ')'), true);
  assert.equal(app.get('quest.viewingUntil'), 0, 'Time setup is not playback');
  assert.equal(app.run('playPreset(NATURE_VIDEO.id)'), true);
  assert.equal(app.get('quest.sleepMode'), true);
  assert.equal(app.get('quest.viewingUntil-Date.now()'), minutes * 60000);
  app.run('player={stopVideo(){window.stopped=true},destroy(){window.closed=true}}');
  app.advance(minutes * 60000 - 1);
  app.run('tick()');
  assert.equal(app.get('quest.phase'), 'running', 'No early cutoff');
  app.advance(1);
  app.run('tick()');
  assert.equal(app.get('window.stopped && window.closed'), true, 'Stop the stream and dispose of the player');
  assert.equal(app.get('quest.phase'), 'planning');
  assert.equal(app.get('quest.fullLockUntil'), 0);
  assert.equal(app.get('quest.lockedUntil'), 0);
  assert.equal(app.get('player'), null);
  assert.equal(app.saved.has('fischersAllVideosLockUntilV1'), false);
  assert.match(app.nodes.get('viewingNotice').textContent, /お休みタイマー/);
}
for (const invalid of [5, 10, 14, 16, 20, 45, 61, 121]) {
  assert.equal(boot(new Map(), night).run('setViewingTime(' + invalid + ')'), false);
}
const evening = boot(new Map(), '2026-11-09T12:59:00Z');
assert.equal(evening.run('setViewingTime(120)'), false, 'Long choices are nighttime only');
evening.run('setViewingTime(20)');
const setup = boot(new Map(evening.saved), night);
assert.equal(setup.nodes.get('viewingSetup').hidden, false, 'An unused evening setting cannot skip the sleep setup');
assert.equal(setup.run('setViewingTime(120)'), true);
assert.equal(setup.run('openViewingTimeEditor()'), true);
assert.equal(setup.nodes.get('viewingMinutes').value, '120');
assert.equal(setup.run('setViewingTime(60)'), true);
const morning = boot(new Map(setup.saved), '2026-11-10T00:00:00Z');
assert.equal(morning.get('quest.viewingMinutes'), 0, 'Unused sleep settings do not replace daytime rules on reopening');
assert.equal(morning.get('quest.sleepMode'), false);
assert.equal(morning.nodes.get('viewingSetup').hidden, true);
const across = boot(new Map(), night);
across.run('resumeQuest=()=>{};setViewingTime(120);playPreset(NATURE_VIDEO.id)');
const originalDeadline = across.get('quest.viewingUntil');
across.advance(3600000);
across.run('tick();backToPresets();playPreset(NATURE_VIDEO.id)');
assert.equal(across.get('quest.viewingUntil'), originalDeadline, 'One hour of progress cannot be reset by returning to the list');
assert.equal(across.run('setSleepTimer(15)'), true);
assert.equal(across.get('quest.viewingUntil-Date.now()'), 900000);
assert.equal(across.run('setSleepTimer(5)'), false);
across.advance(900001);
assert.equal(across.run('setSleepTimer(120)'), false, 'An expired session cannot be restarted through its old player');
assert.equal(across.get('quest.phase'), 'planning');
console.log('PASS: four sleep durations, stop and destroy, no new lock, evening transition and time editor');
