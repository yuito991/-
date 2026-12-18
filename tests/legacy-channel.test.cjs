const assert = require('node:assert/strict');
const { boot, fixtures } = require('./quest.test.cjs');

const key = 'fischersQuestV1';
const start = '2026-11-09T10:00:00Z';
const cutoff = Date.parse('2026-11-09T10:14:00Z');
const removedVideo = { id: 'ccccccccccc', title: 'Old channel video', durationSeconds: 240, publishedAt: '2024-01-01T00:00:00Z' };
const cache = videos => JSON.stringify({ videos, archiveComplete: true });
const previous = { channel: 'milk', phase: 'running', viewingMinutes: 14, viewingUntil: cutoff, items: [removedVideo], index: 0 };
const saved = new Map([
  [key, JSON.stringify(previous)],
  ['milkViewerCacheV1', cache([removedVideo])],
  ['fischers2017ViewerCacheV5', cache(fixtures)],
  ['fischers2017ViewerApiKey', 'test-key']
]);

const app = boot(saved, start, '?channel=milk');
assert.deepEqual(app.get('allVideos.map(video=>video.id)'), fixtures.map(v => v.id));
assert.deepEqual(app.get('quest.items'), [], 'A removed channel cannot restore the old queue');
assert.equal(app.get('quest.phase'), 'planning');
assert.equal(app.get('getApiKey()'), 'test-key');
assert.equal(app.get('quest.viewingUntil'), cutoff, 'Do not reset a running deadline from the previous release');
app.advance(840000);
app.run('tick()');
assert.equal(app.get('quest.fullLockUntil'), cutoff + 1800000);

const oldChoice = boot(new Map([[key, JSON.stringify({ phase: 'planning', viewingMinutes: 14 })]]), start);
assert.equal(oldChoice.get('quest.viewingMinutes'), 0, 'An old budget that has not started must be picked again');
assert.equal(oldChoice.nodes.get('viewingSetup').hidden, false);
assert.equal(oldChoice.run('setViewingTime(15)'), true);
console.log('PASS: removed channel never restores its videos; saved key, Fischer cache and existing deadline are preserved');
