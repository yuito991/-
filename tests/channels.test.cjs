const assert = require('node:assert/strict');
const { boot, fixtures } = require('./quest.test.cjs');

async function run() {
  const saved = new Map([
    ['fischers2017ViewerApiKey', 'test-key'],
    ['fischers2017ViewerCacheV5', JSON.stringify({ videos: fixtures, archiveComplete: true })],
    ['fischers2017ViewerState', JSON.stringify({ watched: [fixtures[0].id] })]
  ]);
  const evening = '2026-11-09T10:00:00Z';
  const fischers = boot(saved, evening);
  fischers.run('resumeQuest=()=>{};setViewingTime(10);playPreset("80mAjV1XUUc");backToPresets()');
  const cutoff = fischers.get('quest.viewingUntil');
  const milk = boot(saved, evening, '?channel=milk');
  assert.equal(milk.get('quest.viewingUntil'), cutoff, 'Channel switch does not restart the viewing budget');
  assert.equal(milk.get('getApiKey()'), 'test-key', 'No second API key');
  assert.equal(milk.nodes.get('yearFrom').value, '2014');
  assert.equal(milk.nodes.get('presetPanel').hidden, true, 'Fischer presets are not shown in M!LK');
  assert.equal(milk.get('state.watched.size'), 0);
  assert.deepEqual(milk.get('allVideos'), [], 'Existing Fischer cache does not populate M!LK');
  milk.run(`
    let calls = [];
    apiGet=async (path, options) => {
      calls.push([path, options]);
      if (path === 'channels') return { items:[{id:'milk-owner', contentDetails:{relatedPlaylists:{uploads:'milk-uploads'}}}] };
      return { items:[
        ['ccccccccccc', 'Official', 'milk-owner'],
        ['ddddddddddd', 'Other uploader', 'other-owner'],
        ['eeeeeeeeeee', 'Short #Shorts', 'milk-owner']
      ].map(([videoId, title, videoOwnerChannelId]) => ({
        snippet:{title, videoOwnerChannelId}, contentDetails:{videoId, videoPublishedAt:'2015-04-01T00:00:00Z'}
      })) };
    };
  `);
  await milk.run('fetchVideos()');
  assert.equal(milk.get('calls[0][1].forHandle'), '@MILK_2014');
  assert.equal(milk.get('calls[1][1].playlistId'), 'milk-uploads');
  assert.deepEqual(milk.get('filteredVideos().map(video=>video.id)'), ['ccccccccccc']);
  assert.equal(saved.has('milkViewerCacheV1'), true);
  milk.run('resumeQuest=()=>{};startPlayback([{...allVideos[0],durationSeconds:200}])');
  const reload = boot(saved, evening, '?channel=milk');
  assert.equal(reload.get('quest.items[0].id'), 'ccccccccccc', 'Only M!LK restores its video');
  const back = boot(saved, evening, '?channel=fischers');
  assert.deepEqual(back.get('quest.items'), []);
  assert.deepEqual(back.get('allVideos.map(video=>video.id)'), fixtures.map(v=>v.id));
  assert.equal(back.get('quest.viewingUntil'), cutoff);
  assert.equal(back.get('state.watched.size'), 1);
  back.advance(600000);
  back.run('tick()');
  const locked = boot(saved, '2026-11-09T10:10:00Z', '?channel=milk');
  assert.equal(locked.get('quest.phase'), 'locked', 'Full lock stays active on both channels');
  assert.equal(locked.get('quest.fullLockUntil'), cutoff + 1800000);
  console.log('PASS: channel-specific uploads, candidates, caches and queue; shared API key, cutoff and lock');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
