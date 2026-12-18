const assert = require('node:assert/strict');
const { boot, fixtures } = require('./quest.test.cjs');

const KEY = 'fischersQuestV1';
const CACHE = 'fischers2017ViewerCacheV5';

function setup(startAt) {
  return boot(new Map([[CACHE, JSON.stringify({ videos: fixtures, archiveComplete: true })]]), startAt);
}

async function main() {
  const app = setup();
  assert.equal(app.nodes.get('candidatePanel').hidden, true);
  app.run('selectVideo("aaaaaaaaaaa");beginSelection()');
  assert.equal(app.nodes.get('presetPanel').hidden, true, 'Presets are hidden during selection');
  app.run('selectVideo("VtKYjNo8IXI")');
  assert.equal(app.run('playPreset("VtKYjNo8IXI")'), false, 'Preset playback cannot interrupt selection');
  assert.deepEqual(app.get('quest.items'), []);
  assert.equal(app.nodes.get('selectionTime').textContent, '00:10');
  const deadline = JSON.parse(app.saved.get(KEY)).selectionUntil;
  assert.equal(deadline - app.get('Date.now()'), 10000);
  app.advance(5000);
  app.run('redrawCandidateList();beginSelection();tick()');
  assert.equal(app.get('quest.selectionUntil'), deadline);
  assert.equal(app.nodes.get('selectionTime').textContent, '00:05');

  const reloaded = boot(new Map(app.saved));
  reloaded.advance(5000);
  reloaded.run('tick()');
  assert.equal(reloaded.nodes.get('selectionTime').textContent, '00:05');
  reloaded.advance(5000);
  reloaded.run('selectVideo("aaaaaaaaaaa");tick()');
  assert.equal(reloaded.get('quest.phase'), 'planning');
  assert.deepEqual(reloaded.get('quest.items'), []);
  assert.equal(reloaded.nodes.get('selectionDock').hidden, true);
  assert.equal(reloaded.nodes.get('presetPanel').hidden, false);
  assert.equal(reloaded.nodes.get('startQuest').disabled, false);
  reloaded.run('beginSelection()');
  assert.equal(reloaded.nodes.get('selectionTime').textContent, '00:10');

  const pending = setup();
  pending.run('beginSelection();selectVideo("bbbbbbbbbbb");els.apiKey.value="test-key";resumeQuest=()=>{};');
  pending.advance(10000);
  pending.run('tick();changeQueue("bbbbbbbbbbb","remove");selectVideo("aaaaaaaaaaa");');
  assert.equal(pending.get('quest.phase'), 'planning', 'Wait for duration, not another selection');
  assert.equal(pending.nodes.get('candidatePanel').hidden, true);
  assert.deepEqual(pending.get('quest.items.map(v=>v.id)'), ['bbbbbbbbbbb']);
  await pending.run('loadDurations()');
  assert.equal(pending.get('quest.phase'), 'running');
  assert.equal(pending.get('quest.selectionUntil'), 0);
  assert.equal(pending.nodes.get('selectionDock').hidden, true);
  assert.equal(pending.nodes.get('cooldown').hidden, true);
  console.log('PASS: timed start, no reset from reroll/reload, no selection after expiry, wait for duration then play');

  const evening = setup('2026-11-09T10:00:00Z');
  assert.equal(evening.nodes.get('viewingSetup').hidden, false);
  assert.equal(evening.nodes.get('planning').hidden, true);
  evening.run('beginSelection()');
  assert.equal(evening.get('quest.selectionUntil'), 0);
  for (const minutes of [10, 14, 14.99, 15.5, 21]) {
    assert.equal(evening.run('setViewingTime(' + minutes + ')'), false);
  }
  assert.equal(evening.run('setViewingTime(20)'), true);
  assert.equal(evening.get('quest.viewingUntil'), 0, 'Time spent choosing does not use the viewing budget');
  assert.equal(evening.nodes.get('planning').hidden, false);
  evening.run('beginSelection();selectVideo("aaaaaaaaaaa");els.apiKey.value="test-key";resumeQuest=()=>{};');
  await evening.run('loadDurations()');
  assert.equal(evening.run('startQuest()'), true);
  assert.equal(evening.get('quest.phase'), 'running', 'Playback starts immediately once time and videos are chosen');
  assert.equal(evening.get('quest.viewingUntil-Date.now()'), 1200000);

  const oldState = new Map(evening.saved);
  oldState.set(KEY, JSON.stringify({ phase: 'waiting', items: evening.get('quest.items'), playAfter: Date.parse('2026-11-09T10:05:00Z') }));
  const waitingReload = boot(oldState, '2026-11-09T10:01:00Z');
  assert.equal(waitingReload.get('quest.phase'), 'running');
  assert.deepEqual(waitingReload.get('quest.items.map(v=>v.id)'), ['aaaaaaaaaaa']);
  assert.equal(waitingReload.nodes.get('viewingSetup').hidden, false);
  assert.equal(waitingReload.run('setViewingTime(15)'), true);
  assert.equal(waitingReload.nodes.get('watchArea').hidden, false, 'Previously waiting videos can resume after time setup');
  assert.equal(waitingReload.get('playerAPI'), null, 'Reloading a previously waiting queue does not autoplay');

  console.log('PASS: evening time setup, 15–20 minute budget and migration of waiting queues');

  const before = setup('2026-11-09T11:29:40Z');
  before.run('setViewingTime(15);beginSelection();selectVideo("aaaaaaaaaaa");els.apiKey.value="test-key";resumeQuest=()=>{}');
  const selectionDeadline = before.get('quest.selectionUntil');
  assert.equal(before.run('openViewingTimeEditor()'), true);
  assert.equal(before.nodes.get('viewingSetup').hidden, false);
  assert.equal(before.nodes.get('viewingMinutes').value, '15');
  assert.equal(before.run('startQuest()'), false, 'No playback while the time editor is open');
  before.advance(2000);
  assert.equal(before.run('setViewingTime(17)'), true);
  assert.equal(before.get('quest.selectionUntil'), selectionDeadline, 'Editing does not extend the selection timer');
  assert.deepEqual(before.get('quest.items.map(v=>v.id)'), ['aaaaaaaaaaa']);
  await before.run('loadDurations()');
  before.advance(8000);
  before.run('tick()');
  assert.equal(before.get('quest.phase'), 'running', 'Before 20:30 a timed selection still auto-plays');
  assert.equal(before.get('quest.viewingUntil-Date.now()'), 17 * 60000);
  assert.equal(before.run('openViewingTimeEditor()'), false, 'An active viewing deadline cannot be changed');

  const crossing = setup('2026-11-09T11:29:55Z');
  crossing.run('setViewingTime(15);beginSelection();selectVideo("aaaaaaaaaaa");els.apiKey.value="test-key"');
  await crossing.run('loadDurations()');
  assert.equal(crossing.nodes.get('selectionCountdown').hidden, false);
  crossing.advance(5000);
  crossing.run('tick()');
  assert.equal(crossing.nodes.get('selectionCountdown').hidden, true, '20:30 lifts an active countdown');
  assert.equal(crossing.nodes.get('candidatePanel').hidden, false);

  const resumed = boot(new Map(crossing.saved), '2026-11-09T11:35:00Z');
  assert.equal(resumed.get('quest.phase'), 'planning', 'Reload after the original selection deadline does not auto-play');
  assert.equal(resumed.nodes.get('cancelSelection').hidden, false);
  assert.deepEqual(resumed.get('quest.items.map(v=>v.id)'), ['aaaaaaaaaaa']);
  assert.equal(resumed.get('quest.viewingUntil'), 0, 'The viewing clock does not run during selection');
  resumed.run('resumeQuest=()=>{}');
  assert.equal(resumed.run('startQuest()'), true);
  assert.equal(resumed.get('quest.viewingUntil-Date.now()'), 900000);
  resumed.advance(900000);
  resumed.run('tick()');
  assert.equal(resumed.get('quest.fullLockUntil-Date.now()'), 1800000, 'The viewing cutoff still locks all videos');

  const late = setup('2026-11-09T11:30:00Z');
  late.run('setViewingTime(15);beginSelection();selectVideo("bbbbbbbbbbb")');
  assert.equal(late.get('quest.selectionUntimed'), true);
  assert.equal(late.get('quest.selectionUntil'), 0);
  late.advance(60000);
  late.run('tick()');
  assert.equal(late.nodes.get('candidatePanel').hidden, false);
  assert.equal(late.run('openViewingTimeEditor()'), true);
  assert.equal(late.nodes.get('cancelViewingChange').hidden, false);
  late.run('closeViewingTimeEditor()');
  assert.equal(late.get('quest.viewingMinutes'), 15, 'Returning without saving preserves the previous time');
  assert.deepEqual(late.get('quest.items.map(v=>v.id)'), ['bbbbbbbbbbb']);
  assert.equal(late.nodes.get('candidatePanel').hidden, false, 'Returning restores untimed selection');
  late.run('cancelSelection()');
  assert.deepEqual(late.get('quest.items'), []);
  assert.equal(late.nodes.get('presetPanel').hidden, false, 'Cancel returns to the home view');
  assert.equal(late.get('quest.viewingUntil'), 0);
  console.log('PASS: untimed selection at 20:30 JST, boundary and reload, cancel, manual start and viewing lock');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
