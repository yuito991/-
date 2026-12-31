const assert = require('node:assert/strict');
const { boot, fixtures } = require('./quest.test.cjs');

const evening = '2026-11-09T12:59:00Z'; // 21:59 in Tokyo
const night = '2026-11-09T13:00:00Z';
const work = '80mAjV1XUUc';
const other = 'ZNWfZclu72c';
const sample = { ...fixtures[0], durationSeconds: 1800 };

const defaults = ["EE3av9uzrZs","v9a5bsC8uJk","d6ySodraX_I","M7oMvlnjN98","MYiTg539l_c","8fV4_iu2q3s","Lsvmd7Kys3k","4mQ8pKTBbmA","Q76v8IMsmf0","-Rf1wE_mmNI","1s_29igEqcs","ETAbAOo6IXA"];
const key = 'fischersRecoveryVideosV1';
const fresh = boot(new Map(), night);
assert.deepEqual(fresh.get('[...recoveryVideos.keys()]'), defaults, 'All twelve requested IDs are present in order');
assert.deepEqual(fresh.get('[...recoveryVideos.values()].map(video=>video.durationSeconds)'), [463,317,432,575,651,360,344,1777,496,730,1003,780]);
assert.equal(fresh.nodes.get('viewingSetup').hidden, false);
fresh.run('resumeQuest=()=>{};setViewingTime(15)');
assert.equal(fresh.nodes.get('recoveryEmpty').hidden, true);
assert.equal(fresh.run('playPreset("' + work + '")'), false);
for (const id of defaults) {
  assert.equal(fresh.run('playPreset("' + id + '")'), true, 'Can open ' + id + ' without a key');
  assert.equal(fresh.get('quest.items[0].id'), id);
  assert.equal(fresh.get('quest.viewingUntil-Date.now()'), 900000);
}
assert.equal(boot(new Map(fresh.saved), night).get('quest.presetMode'), true, 'A seeded video can be resumed after reload');

const legacy = new Map([[key, JSON.stringify([{ ...sample }, { ...sample, id: defaults[0] }])]]);
const migrated = boot(legacy, evening);
assert.deepEqual(migrated.get('[...recoveryVideos.keys()]'), [...defaults, sample.id], 'Old selections survive without duplicates');
assert.equal(migrated.run('setRecoveryVideo("' + defaults[0] + '",false)'), true);
const edited = boot(new Map(migrated.saved), evening);
assert.equal(edited.get('recoveryVideos.has("' + defaults[0] + '")'), false, 'Removing a default survives reload');
assert.equal(edited.run('setRecoveryVideo("' + defaults[0] + '",true)'), true, 'A removed default can be registered again');
assert.deepEqual(boot(new Map(edited.saved), night).get('[...recoveryVideos.keys()]'), [...defaults, sample.id]);
const unregistered = boot(new Map([[key, JSON.stringify({ added: [], removed: defaults })]]), night);
assert.equal(unregistered.nodes.get('viewingSetup').hidden, true, 'No timer setup when nothing is registered');
unregistered.run('setViewingTime(15); beginSelection()');
assert.equal(unregistered.nodes.get('planning').hidden, true);
assert.equal(unregistered.nodes.get('catalog').hidden, true);
assert.equal(unregistered.nodes.get('recoveryEmpty').hidden, false);
assert.equal(unregistered.nodes.get('presetList').innerHTML, '', 'Explicitly clearing all entries leaves the night list empty');
assert.equal(unregistered.run('playPreset("' + work + '")'), false);
assert.equal(unregistered.run('setRecoveryVideo("' + work + '",true)'), false, 'No browsing or adding ordinary videos at night');

const app = boot(new Map(), evening);
app.run('resumeQuest=()=>{};setViewingTime(20)');
assert.equal(app.run('setRecoveryVideo("' + work + '",true)'), true);
app.run('allVideos=' + JSON.stringify([sample]) + ';state.watched.add("aaaaaaaaaaa");beginSelection();selectVideo("aaaaaaaaaaa")');
assert.equal(app.get('quest.items.length'), 1);
app.advance(60000);
app.run('tick()');
assert.equal(app.nodes.get('candidatePanel').hidden, true);
assert.equal(app.nodes.get('catalog').hidden, true);
assert.equal(app.nodes.get('presetHeading').textContent, '回復動画');
assert.equal(app.nodes.get('presetPanel').hidden, false);
assert.deepEqual(app.get('quest.items'), []);
assert.equal(app.get('quest.viewingUntil'), 0);
assert.match(app.nodes.get('presetList').innerHTML, new RegExp(work));
assert.doesNotMatch(app.nodes.get('presetList').innerHTML, /aaaaaaaaaaa|ZNWfZclu72c/);
assert.equal(app.run('startPlayback([PRESET_VIDEOS.get("' + other + '")],true)'), false);
assert.equal(app.run('playPreset("' + work + '")'), true);
assert.equal(app.get('quest.viewingUntil-Date.now()'), 1200000);
assert.equal(app.run('shortenSleepTimer(5)'), true);
const deadline = app.get('quest.viewingUntil');
assert.equal(deadline - app.get('Date.now()'), 300000);
assert.equal(app.run('shortenSleepTimer(10)'), false, 'Cannot extend the deadline');
app.run('backToPresets();playPreset("' + work + '")');
assert.equal(app.get('quest.viewingUntil'), deadline);
const reload = boot(new Map(app.saved), '2026-11-09T13:03:00Z');
assert.equal(reload.get('quest.viewingUntil'), deadline, 'Reload preserves the sleep cutoff');
assert.equal(reload.get('quest.phase'), 'running');
assert.equal(reload.nodes.get('presetTimer').hidden, true);
assert.equal(reload.nodes.get('sleepControls').hidden, false);
reload.advance(120000);
reload.run('tick()');
assert.equal(reload.get('quest.fullLockUntil'), deadline + 1800000);
assert.equal(reload.get('quest.phase'), 'locked');
assert.equal(reload.nodes.get('presetPanel').hidden, true);

const live = boot(new Map(), evening);
live.run('resumeQuest=()=>{};setViewingTime(15);playPreset("' + other + '");player={destroy(){window.stopped=true}};');
const original = live.get('quest.viewingUntil');
live.advance(60000);
live.run('tick()');
assert.equal(live.get('window.stopped'), true, 'A non-recovery video stops at 22:00');
assert.equal(live.get('quest.phase'), 'planning');
assert.equal(live.get('quest.viewingUntil'), original, 'The time boundary cannot renew the viewing limit');

const marked = boot(new Map(), evening);
marked.run('resumeQuest=()=>{};setViewingTime(15);startPlayback(' + JSON.stringify([sample, { ...fixtures[1], durationSeconds: 100 }]) + ')');
assert.equal(marked.run('setRecoveryVideo("aaaaaaaaaaa",true)'), true, 'A regular playing video can be marked');
marked.advance(60000);
marked.run('tick()');
assert.deepEqual(marked.get('quest.items.map(v=>v.id)'), ['aaaaaaaaaaa'], 'The rest of the queue is removed at 22:00');
assert.equal(marked.get('quest.presetMode'), true);
assert.equal(boot(new Map(marked.saved), night).get('quest.presetMode'), true, 'Recovery videos work without the main cache');
assert.equal(marked.run('advanceQuest()'), false);
assert.equal(marked.get('quest.viewingUntil-Date.now()'), 840000);

const midnight = boot(new Map(app.saved), '2026-11-09T14:59:00Z');
midnight.run('resumeQuest=()=>{};setViewingTime(15);playPreset("' + work + '")');
midnight.advance(60000);
midnight.run('tick();backToPresets()');
assert.equal(midnight.nodes.get('planning').hidden, false, 'Normal choices return at midnight JST');
assert.equal(midnight.get('quest.viewingUntil-Date.now()'), 840000, 'Midnight does not reset an active viewing budget');
console.log('PASS: explicit recovery-only selection, 22:00 transition, queue cleanup, sleep cutoff, reload, lock and midnight');
