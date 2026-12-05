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
  evening.run('beginSelection();selectVideo("aaaaaaaaaaa");els.apiKey.value="test-key";resumeQuest=()=>{};');
  await evening.run('loadDurations()');
  assert.equal(evening.run('startQuest()'), true);
  assert.equal(evening.get('quest.phase'), 'running', '19:00 JST does not add a playback delay');

  const oldState = new Map(evening.saved);
  oldState.set(KEY, JSON.stringify({ ...evening.get('quest'), phase: 'waiting', playAfter: Date.parse('2026-11-09T10:05:00Z') }));
  const waitingReload = boot(oldState, '2026-11-09T10:01:00Z');
  assert.equal(waitingReload.get('quest.phase'), 'running');
  assert.deepEqual(waitingReload.get('quest.items.map(v=>v.id)'), ['aaaaaaaaaaa']);
  assert.equal(waitingReload.nodes.get('watchArea').hidden, false, 'Previously waiting videos can start immediately');
  assert.equal(waitingReload.get('playerAPI'), null, 'Reloading a previously waiting queue does not autoplay');

  const afterSelection = setup('2026-11-09T11:31:00Z');
  afterSelection.run('beginSelection();selectVideo("aaaaaaaaaaa");els.apiKey.value="test-key";resumeQuest=()=>{};');
  await afterSelection.run('loadDurations()');
  afterSelection.advance(10000);
  afterSelection.run('tick()');
  assert.equal(afterSelection.get('quest.phase'), 'running', 'Selection timeout plays normally in the former rest window');
  assert.equal(afterSelection.nodes.get('app').inert, false);
  console.log('PASS: evening playback without a delay and migration of waiting queues');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
