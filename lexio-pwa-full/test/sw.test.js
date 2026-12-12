'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
const registrations = {};
const entries = new Map();
let fetchCalls = 0;
let putDelayMs = 0;
let onPutFinished = () => {};

function requestKey(request) {
  return typeof request === 'string' ? request : request.url;
}
const cache = {
  async match(request) {
    const response = entries.get(requestKey(request));
    return response ? response.clone() : undefined;
  },
  async put(request, response) {
    if (putDelayMs) await new Promise(resolve => setTimeout(resolve, putDelayMs));
    entries.set(requestKey(request), response.clone());
    onPutFinished();
  },
  async keys() {
    return [...entries.keys()].map(url => ({ url }));
  },
};
const cacheStorage = { open: async () => cache, keys: async () => [] };
const ctx = {
  URL,
  Request,
  Response,
  caches: cacheStorage,
  setTimeout,
  clearTimeout,
  console,
  fetch: async request => {
    fetchCalls++;
    const range = request instanceof Request && request.headers.get('range');
    if (range) {
      return new Response('par', {
        status: 206,
        headers: { 'Content-Range': 'bytes 3-5/11', 'Content-Type': 'audio/mpeg' },
      });
    }
    return new Response('network-mp3', {
      status: 200,
      headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes' },
    });
  },
  self: {
    registration: { scope: 'https://lexio.test/' },
    location: { origin: 'https://lexio.test' },
    clients: { claim: async () => {} },
    addEventListener(type, listener) { registrations[type] = listener; },
  },
};
vm.runInNewContext(source, ctx);

(async () => {
  const shell = vm.runInNewContext('SHELL_URLS', ctx);
  const bulk = vm.runInNewContext('bulkAssets', ctx);
  assert.equal(vm.runInNewContext('CACHE_NAME', ctx), 'lexio-shell-v124-word-audio-batch-008');
  assert.ok(shell.includes('./data/daily-conversation.json'));
  assert.ok(!shell.includes('./media/install-guide.mp4'), 'install guide video is lazy-loaded, not part of the shell');
  assert.ok(bulk.length > 25000, 'full offline pack remains available as an opt-in');
  const sentenceManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'media', 'voice', 'sentence-audio-manifest.json'), 'utf8'));
  const batch020 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-020-us-grade-examples');
  assert.ok(batch020, 'batch 020 has a published offline manifest');
  assert.equal(batch020.items.length, 80);
  const batch020Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch020Assets', ctx));
  assert.equal(batch020Paths.length, 80, 'all 80 batch-020 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch020Paths.slice().sort(), batch020.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch020Paths) {
    assert.ok(bulk.includes(url), `batch-020 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-020 offline asset is missing: ${url}`);
  }
  const batch021 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-021-us-grade-examples');
  assert.ok(batch021, 'batch 021 has a published offline manifest');
  assert.equal(batch021.items.length, 80);
  const batch021Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch021Assets', ctx));
  assert.equal(batch021Paths.length, 80, 'all 80 batch-021 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch021Paths.slice().sort(), batch021.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch021Paths) {
    assert.ok(bulk.includes(url), `batch-021 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-021 offline asset is missing: ${url}`);
  }

  const batch022 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-022-us-grade-examples');
  assert.ok(batch022, 'batch 022 has a published offline manifest');
  assert.equal(batch022.items.length, 80);
  const batch022Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch022Assets', ctx));
  assert.equal(batch022Paths.length, 80, 'all 80 batch-022 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch022Paths.slice().sort(), batch022.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch022Paths) {
    assert.ok(bulk.includes(url), `batch-022 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-022 offline asset is missing: ${url}`);
  }

  const batch023 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-023-us-grade-examples');
  assert.ok(batch023, 'batch 023 has a published offline manifest');
  assert.equal(batch023.items.length, 80);
  const batch023Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch023Assets', ctx));
  assert.equal(batch023Paths.length, 80, 'all 80 batch-023 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch023Paths.slice().sort(), batch023.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch023Paths) {
    assert.ok(bulk.includes(url), `batch-023 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-023 offline asset is missing: ${url}`);
  }

  const batch024 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-024-us-grade-examples');
  assert.ok(batch024, 'batch 024 has a published offline manifest');
  assert.equal(batch024.items.length, 80);
  const batch024Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch024Assets', ctx));
  assert.equal(batch024Paths.length, 80, 'all 80 batch-024 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch024Paths.slice().sort(), batch024.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch024Paths) {
    assert.ok(bulk.includes(url), `batch-024 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-024 offline asset is missing: ${url}`);
  }

  const batch025 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-025-us-grade-examples');
  assert.ok(batch025, 'batch 025 has a published offline manifest');
  assert.equal(batch025.items.length, 80);
  const batch025Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch025Assets', ctx));
  assert.equal(batch025Paths.length, 80, 'all 80 batch-025 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch025Paths.slice().sort(), batch025.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch025Paths) {
    assert.ok(bulk.includes(url), `batch-025 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-025 offline asset is missing: ${url}`);
  }

  const batch026 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-026-us-grade-examples');
  assert.ok(batch026, 'batch 026 has a published offline manifest');
  assert.equal(batch026.items.length, 64);
  const batch026Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch026Assets', ctx));
  assert.equal(batch026Paths.length, 64, 'all 64 batch-026 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch026Paths.slice().sort(), batch026.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch026Paths) {
    assert.ok(bulk.includes(url), `batch-026 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-026 offline asset is missing: ${url}`);
  }

  const batch027 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-027-us-grade-examples');
  assert.ok(batch027, 'batch 027 has a published offline manifest');
  assert.equal(batch027.items.length, 32);
  const batch027Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch027Assets', ctx));
  assert.equal(batch027Paths.length, 32, 'all 32 batch-027 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch027Paths.slice().sort(), batch027.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch027Paths) {
    assert.ok(bulk.includes(url), `batch-027 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-027 offline asset is missing: ${url}`);
  }

  const batch028 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-028-us-grade-examples');
  assert.ok(batch028, 'batch 028 has a published offline manifest');
  assert.equal(batch028.items.length, 16);
  const batch028Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch028Assets', ctx));
  assert.equal(batch028Paths.length, 16, 'all 16 batch-028 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch028Paths.slice().sort(), batch028.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch028Paths) {
    assert.ok(bulk.includes(url), `batch-028 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-028 offline asset is missing: ${url}`);
  }

  const batch029 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-029-us-grade-examples');
  assert.ok(batch029, 'batch 029 has a published offline manifest');
  assert.equal(batch029.items.length, 12);
  const batch029Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch029Assets', ctx));
  assert.equal(batch029Paths.length, 12, 'all 12 batch-029 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch029Paths.slice().sort(), batch029.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch029Paths) {
    assert.ok(bulk.includes(url), `batch-029 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-029 offline asset is missing: ${url}`);
  }

  const batch030 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-030-us-grade-examples');
  assert.ok(batch030, 'batch 030 has a published offline manifest');
  assert.equal(batch030.items.length, 6);
  const batch030Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch030Assets', ctx));
  assert.equal(batch030Paths.length, 6, 'all six batch-030 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch030Paths.slice().sort(), batch030.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch030Paths) {
    assert.ok(bulk.includes(url), `batch-030 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-030 offline asset is missing: ${url}`);
  }

  const batch031 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-031-us-grade-omission-followup');
  assert.ok(batch031, 'batch 031 omission follow-up has a published offline manifest');
  assert.equal(batch031.items.length, 2);
  const batch031Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch031Assets', ctx));
  assert.equal(batch031Paths.length, 2, 'both batch-031 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch031Paths.slice().sort(), batch031.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch031Paths) {
    assert.ok(bulk.includes(url), `batch-031 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-031 offline asset is missing: ${url}`);
  }
  assert.equal(batch031.heldRows.count, 1);
  assert.equal(batch031.heldRows.items[0].wordId, 'school-us9-penalise');
  assert.ok(!batch031Paths.includes('./media/voice/s-886e9a798cdc42cf.mp3'), 'held penalise audio is never warmed or published');

  const batch032 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-032-held-row-retries');
  assert.ok(batch032, 'batch 032 held-row retries have a published offline manifest');
  assert.equal(batch032.items.length, 2);
  const batch032Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch032Assets', ctx));
  assert.equal(batch032Paths.length, 2, 'both batch-032 MP3s are allowlisted for offline warming');
  assert.deepEqual(batch032Paths.slice().sort(), batch032.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch032Paths) {
    assert.ok(bulk.includes(url), `batch-032 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-032 offline asset is missing: ${url}`);
  }
  assert.equal(batch032.heldRows.count, 2);
  assert.deepEqual(batch032.heldRows.items.map(item => item.wordId), ['school-us7-pneumonia', 'school-us9-penalise']);
  assert.ok(!batch032Paths.includes('./media/voice/s-c212c19445c0f506.mp3'));
  assert.ok(!batch032Paths.includes('./media/voice/s-886e9a798cdc42cf.mp3'));

  const batch033 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-033-us-grade-example-corrections');
  assert.ok(batch033, 'batch 033 corrected-example recordings have an offline manifest');
  assert.equal(batch033.items.length, 6);
  const batch033Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch033Assets', ctx));
  assert.equal(batch033Paths.length, 6, 'only the six independently recognized batch-033 MP3s are allowlisted');
  assert.deepEqual(batch033Paths.slice().sort(), batch033.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch033Paths) {
    assert.ok(bulk.includes(url), `batch-033 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-033 offline asset is missing: ${url}`);
  }
  assert.equal(batch033.heldRows.count, 4);
  for (const held of batch033.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch033Paths.includes(heldPath), `recognizer-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `recognizer-disagreement audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `recognizer-disagreement file must not be published: ${held.wordId}`);
  }

  const batch034 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-034-us-grade-copy-corrections');
  assert.ok(batch034, 'batch 034 corrected-example recordings have an offline manifest');
  assert.equal(batch034.items.length, 5);
  const batch034Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch034Assets', ctx));
  assert.equal(batch034Paths.length, 5, 'only the five independently recognized batch-034 MP3s are allowlisted');
  assert.deepEqual(batch034Paths.slice().sort(), batch034.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch034Paths) {
    assert.ok(bulk.includes(url), `batch-034 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-034 offline asset is missing: ${url}`);
  }
  assert.equal(batch034.heldRows.count, 5);
  for (const held of batch034.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch034Paths.includes(heldPath), `batch-034 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-034 recognition-disagreement audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-034 recognition-disagreement file must not be published: ${held.wordId}`);
  }

  const batch035 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-035-us-grade-copy-correction-followup');
  assert.ok(batch035, 'batch 035 follow-up recordings have an offline manifest');
  assert.equal(batch035.items.length, 4);
  const batch035Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch035Assets', ctx));
  assert.equal(batch035Paths.length, 4, 'only the four fully validated batch-035 MP3s are allowlisted');
  assert.deepEqual(batch035Paths.slice().sort(), batch035.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch035Paths) {
    assert.ok(bulk.includes(url), `batch-035 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-035 offline asset is missing: ${url}`);
  }
  assert.equal(batch035.heldRows.count, 6);
  for (const held of batch035.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch035Paths.includes(heldPath), `batch-035 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-035 recognition-disagreement audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-035 recognition-disagreement file must not be published: ${held.wordId}`);
  }

  const batch036 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-036-us-grade-examples');
  assert.ok(batch036, 'batch 036 historical-protection audit is recorded');
  assert.equal(batch036.items.length, 0, 'batch 036 has no publishable audio');
  assert.equal(batch036.clipsPublished, 0);
  assert.equal(batch036.heldRows.count, 10);
  assert.equal(batch036.audioVerification.productionMp3sPublished, 0);
  const batch054FreshLightly = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-054-us-grade-lightly-user-selected-fresh-take');
  assert.ok(batch054FreshLightly, 'batch 054 separately authorizes only its exact held-text reconsideration');
  assert.equal(batch054FreshLightly.selectionAudit.priorHeldAudioReused, false);
  assert.equal(batch054FreshLightly.items[0].sha256, '4dec21fcb60479c1d63bbdd17d8ef8820eee9cc53c04ef1d2547c8157682fa03');
  const batch056FreshScholar = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-056-us-grade-scholar-user-selected-fresh-take');
  assert.ok(batch056FreshScholar, 'batch 056 separately authorizes only its exact scholar held-text reconsideration');
  assert.equal(batch056FreshScholar.selectionAudit.priorHeldAudioReused, false);
  assert.equal(batch056FreshScholar.selectionAudit.priorSkippedAudioReused, false);
  assert.equal(batch056FreshScholar.items[0].sha256, 'a99aa361d5d7ad3136bbd5250c661d5785ea411a4335487cf484f83f2acb8085');
  for (const held of batch036.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    if (held.wordId === 'school-us4-lightly') {
      const oldTrack = batch036.sourceTrackReports.find(track => track.wordId === held.wordId);
      assert.equal(held.reuseGeneratedTakeProhibited, true);
      assert.equal(oldTrack.published, 0);
      assert.ok(bulk.includes(heldPath), 'the deterministic lightly URL is allowlisted only for the distinct batch-054 take');
      const currentBytes = fs.readFileSync(path.join(__dirname, '..', heldPath));
      const currentHash = require('node:crypto').createHash('sha256').update(currentBytes).digest('hex');
      assert.equal(currentHash, batch054FreshLightly.items[0].sha256, 'the cached URL resolves to the exact user-selected batch-054 bytes');
      assert.notEqual(currentHash, oldTrack.finalMp3Attempt.sha256, 'the historically protected batch-036 MP3 was not published or reused');
    } else if (held.wordId === 'school-us4-scholar') {
      const oldTrack = batch036.sourceTrackReports.find(track => track.wordId === held.wordId);
      assert.equal(held.reuseGeneratedTakeProhibited, true);
      assert.equal(oldTrack.published, 0);
      assert.ok(bulk.includes(heldPath), 'the deterministic scholar URL is allowlisted only for the distinct batch-056 user-approved take');
      const currentBytes = fs.readFileSync(path.join(__dirname, '..', heldPath));
      const currentHash = require('node:crypto').createHash('sha256').update(currentBytes).digest('hex');
      assert.equal(currentHash, batch056FreshScholar.items[0].sha256, 'the cached URL resolves to the exact batch-056 user-approved bytes');
      assert.notEqual(currentHash, oldTrack.finalMp3Attempt.sha256, 'the historically protected batch-036 MP3 was not published or reused');
      assert.notEqual(batch056FreshScholar.items[0].sourceFile, oldTrack.sourceFile, 'the fresh MP3 was generated independently of the held batch-036 WAV');
    } else {
      assert.ok(!bulk.includes(heldPath), `historically protected batch-036 audio must not enter offline assets: ${held.wordId}`);
      assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `historically protected batch-036 MP3 must not be published: ${held.wordId}`);
    }
  }

  const batch037 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-037-us-grade-example-backfill');
  assert.ok(batch037, 'batch 037 independently generated examples have an offline manifest');
  assert.equal(batch037.items.length, 4);
  const batch037Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch037Assets', ctx));
  assert.equal(batch037Paths.length, 4, 'only the four final-MP3-validated batch-037 clips are allowlisted');
  assert.deepEqual(batch037Paths.slice().sort(), batch037.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch037Paths) {
    assert.ok(bulk.includes(url), `batch-037 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-037 offline asset is missing: ${url}`);
  }
  assert.equal(batch037.heldRows.count, 1);
  for (const held of batch037.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch037Paths.includes(heldPath), `batch-037 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-037 failed-recognition audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-037 failed-recognition MP3 must not be published: ${held.wordId}`);
  }

  const batch038 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-038-us-grade-corrected-example-backfill');
  assert.ok(batch038, 'batch 038 corrected US-grade examples have an offline manifest');
  assert.equal(batch038.items.length, 3);
  const batch038Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch038Assets', ctx));
  assert.equal(batch038Paths.length, 3, 'only the three final-MP3-validated batch-038 clips are allowlisted');
  assert.deepEqual(batch038Paths.slice().sort(), batch038.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch038Paths) {
    assert.ok(bulk.includes(url), `batch-038 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-038 offline asset is missing: ${url}`);
  }
  assert.equal(batch038.heldRows.count, 7);
  for (const held of batch038.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch038Paths.includes(heldPath), `batch-038 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-038 failed-recognition audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-038 failed-recognition MP3 must not be published: ${held.wordId}`);
  }

  const batch039 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-039-us-grade-reviewed-examples');
  assert.ok(batch039, 'batch 039 reviewed US-grade examples have an offline manifest');
  assert.equal(batch039.items.length, 4);
  const batch039Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch039Assets', ctx));
  assert.equal(batch039Paths.length, 4, 'only the four final-MP3-validated batch-039 clips are allowlisted');
  assert.deepEqual(batch039Paths.slice().sort(), batch039.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch039Paths) {
    assert.ok(bulk.includes(url), `batch-039 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-039 offline asset is missing: ${url}`);
  }
  assert.equal(batch039.heldRows.count, 6);
  for (const held of batch039.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch039Paths.includes(heldPath), `batch-039 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-039 failed-recognition audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-039 failed-recognition MP3 must not be published: ${held.wordId}`);
  }

  const batch040 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-040-us-grade-eligible-continuation');
  assert.ok(batch040, 'batch 040 pending sentence continuation has an offline manifest');
  assert.equal(batch040.items.length, 1);
  const batch040Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch040Assets', ctx));
  assert.equal(batch040Paths.length, 1, 'only the final-MP3-validated batch-040 clip is allowlisted');
  assert.deepEqual(batch040Paths, batch040.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch040Paths) {
    assert.ok(bulk.includes(url), `batch-040 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-040 offline asset is missing: ${url}`);
  }
  assert.equal(batch040.heldRows.count, 9);
  for (const held of batch040.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch040Paths.includes(heldPath), `batch-040 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-040 failed-recognition audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-040 failed-recognition MP3 must not be published: ${held.wordId}`);
  }

  const batch041 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-041-us-grade-eligible-continuation');
  assert.ok(batch041, 'batch 041 pending sentence continuation has an offline manifest');
  assert.equal(batch041.items.length, 3);
  const batch041Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch041Assets', ctx));
  assert.equal(batch041Paths.length, 3, 'only the three final-MP3-validated batch-041 clips are allowlisted');
  assert.deepEqual(batch041Paths.slice().sort(), batch041.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch041Paths) {
    assert.ok(bulk.includes(url), `batch-041 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-041 offline asset is missing: ${url}`);
  }
  assert.equal(batch041.heldRows.count, 7);
  for (const held of batch041.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch041Paths.includes(heldPath), `batch-041 held audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-041 held audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-041 held MP3 must not be published: ${held.wordId}`);
  }

  const batch042 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-042-us-grade-eligible-continuation');
  assert.ok(batch042, 'batch 042 pending sentence continuation has an offline manifest');
  assert.equal(batch042.items.length, 5);
  const batch042Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch042Assets', ctx));
  assert.equal(batch042Paths.length, 5, 'only the five final-MP3-validated batch-042 clips are allowlisted');
  assert.deepEqual(batch042Paths.slice().sort(), batch042.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch042Paths) {
    assert.ok(bulk.includes(url), `batch-042 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-042 offline asset is missing: ${url}`);
  }
  assert.equal(batch042.heldRows.count, 5);
  for (const held of batch042.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch042Paths.includes(heldPath), `batch-042 recognition-disagreement audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-042 failed-recognition audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-042 failed-recognition MP3 must not be published: ${held.wordId}`);
  }

  const batch043 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-043-us-grade-eligible-continuation');
  assert.ok(batch043, 'batch 043 pending sentence continuation has an offline manifest');
  assert.equal(batch043.items.length, 3);
  const batch043Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch043Assets', ctx));
  assert.equal(batch043Paths.length, 3, 'only the three final-MP3-validated batch-043 clips are allowlisted');
  assert.deepEqual(batch043Paths.slice().sort(), batch043.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of batch043Paths) {
    assert.ok(bulk.includes(url), `batch-043 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-043 offline asset is missing: ${url}`);
  }
  assert.equal(batch043.heldRows.count, 7);
  for (const held of batch043.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch043Paths.includes(heldPath), `batch-043 held audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-043 held audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-043 held MP3 must not be published: ${held.wordId}`);
  }

  const batch044 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-044-us-grade-eligible-continuation');
  assert.ok(batch044, 'batch 044 US-grade sentence continuation has an offline manifest');
  assert.equal(batch044.items.length, 1);
  assert.equal(batch044.clipsPublished, 1);
  const batch044Paths = Array.from(vm.runInNewContext('usGradeSentenceBatch044Assets', ctx));
  assert.equal(batch044Paths.length, 1, 'only the final-MP3-validated batch-044 clip is allowlisted');
  assert.deepEqual(batch044Paths, batch044.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch044Paths) {
    assert.ok(bulk.includes(url), `batch-044 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-044 offline asset is missing: ${url}`);
  }
  assert.equal(batch044.heldRows.count, 4);
  for (const held of batch044.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch044Paths.includes(heldPath), `batch-044 held audio must not be warmed: ${held.wordId}`);
    assert.ok(!bulk.includes(heldPath), `batch-044 held audio must not enter offline bulk assets: ${held.wordId}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-044 held MP3 must not be published: ${held.wordId}`);
    if (held.wordId === 'school-us9-undressed') {
      assert.equal(held.decision, 'held-content-moderation-blocked-no-audio-generated');
    }
  }

  const batch045 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-045-full-pending-continuation');
  assert.ok(batch045, 'batch 045 full-pending continuation has an offline manifest');
  assert.equal(batch045.items.length, 1);
  assert.equal(batch045.clipsPublished, 1);
  const batch045Paths = Array.from(vm.runInNewContext('sentenceBatch045Assets', ctx));
  assert.equal(batch045Paths.length, 1, 'only the final-MP3-validated batch-045 clip is allowlisted');
  assert.deepEqual(batch045Paths, batch045.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch045Paths) {
    assert.ok(bulk.includes(url), `batch-045 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-045 offline asset is missing: ${url}`);
  }
  assert.equal(batch045.heldRows.count, 4);
  const batch055FreshManifest = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-055-full-pending-manifest-user-selected-take-10');
  assert.ok(batch055FreshManifest, 'batch 055 is the only separately authorized reconsideration of a batch-045 held text');
  assert.equal(batch055FreshManifest.selectionAudit.priorHeldAudioReused, false);
  assert.equal(batch055FreshManifest.items[0].sha256, '962c6a7361150b9258a6c53532b0e3003296a12445ec2b48f73333c488b894e0');
  for (const held of batch045.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch045Paths.includes(heldPath), `batch-045 held audio must not be warmed by its original batch: ${held.source}`);
    if (held.source === 'cet6:manifest') {
      const oldTrack = batch045.sourceTrackReports.find(track => track.source === held.source);
      assert.equal(oldTrack.finalMp3Attempt, null);
      assert.ok(bulk.includes(heldPath), 'the shared deterministic URL is allowlisted only for the distinct batch-055 user-selected MP3');
      assert.notEqual(oldTrack.sourceFile, batch055FreshManifest.items[0].sourceFile, 'the batch-045 held WAV was not reused');
      const currentBytes = fs.readFileSync(path.join(__dirname, '..', heldPath));
      const currentHash = require('node:crypto').createHash('sha256').update(currentBytes).digest('hex');
      assert.equal(currentHash, batch055FreshManifest.items[0].sha256);
    } else {
      assert.ok(!bulk.includes(heldPath), `batch-045 held audio must not enter offline bulk assets: ${held.source}`);
      assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-045 held MP3 must not be published: ${held.source}`);
    }
  }

  const batch046 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-046-full-pending-continuation');
  assert.ok(batch046, 'batch 046 full-pending continuation has an offline manifest');
  assert.equal(batch046.items.length, 1);
  assert.equal(batch046.clipsPublished, 1);
  const batch046Paths = Array.from(vm.runInNewContext('sentenceBatch046Assets', ctx));
  assert.equal(batch046Paths.length, 1, 'only the final-MP3-validated batch-046 clip is allowlisted');
  assert.deepEqual(batch046Paths, batch046.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch046Paths) {
    assert.ok(bulk.includes(url), `batch-046 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-046 offline asset is missing: ${url}`);
  }
  assert.equal(batch046.heldRows.count, 2);
  assert.equal(batch046.audioVerification.productionMp3sPublished, 1);
  assert.equal(batch046.audioVerification.individuallyHeardByHuman, true);
  assert.equal(batch046.audioVerification.humanApprovedProductionMp3s, 1);
  assert.equal(batch046.humanListeningReviewCompleted, true);
  assert.equal(batch046.humanListeningReview.approvedItems.length, 1);
  assert.equal(batch046.humanListeningReview.approvedItems[0].clip, batch046.items[0].clip);
  assert.equal(batch046.humanListeningReview.approvedItems[0].sha256, batch046.items[0].sha256);
  for (const held of batch046.heldRows.items) {
    const heldPath = `./media/voice/s-${held.textSha256.slice(0, 16)}.mp3`;
    assert.ok(!batch046Paths.includes(heldPath), `batch-046 held audio must not be warmed: ${held.source}`);
    assert.ok(!bulk.includes(heldPath), `batch-046 held audio must not enter offline bulk assets: ${held.source}`);
    assert.ok(!fs.existsSync(path.join(__dirname, '..', heldPath)), `batch-046 held MP3 must not be published: ${held.source}`);
  }

  const batch047 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-047-us-grade-backward-correction');
  assert.ok(batch047, 'batch 047 reviewed correction has an offline manifest');
  assert.equal(batch047.items.length, 1);
  assert.equal(batch047.clipsPublished, 1);
  assert.equal(batch047.audioVerification.individuallyHeardByHuman, true);
  const batch047Paths = Array.from(vm.runInNewContext('sentenceBatch047Assets', ctx));
  assert.equal(batch047Paths.length, 1);
  assert.deepEqual(batch047Paths, batch047.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch047Paths) {
    assert.ok(bulk.includes(url), `batch-047 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-047 offline asset is missing: ${url}`);
  }
  assert.equal(batch047Paths[0], './media/voice/s-16cbb43ce30feea4.mp3');

  const batch048 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-048-us-grade-cascade-initial-correction-held');
  assert.ok(batch048, 'batch 048 cascade attempts held for recognition disagreement are recorded');
  assert.equal(batch048.items.length, 0);
  assert.equal(batch048.clipsPublished, 0);
  assert.equal(batch048.heldRows.count, 1);
  const batch048HeldPath = `./media/voice/s-${batch048.heldRows.items[0].textSha256.slice(0, 16)}.mp3`;
  assert.ok(!bulk.includes(batch048HeldPath), 'batch-048 held cascade candidate must not be warmed offline');
  assert.ok(!fs.existsSync(path.join(__dirname, '..', batch048HeldPath)), 'batch-048 held cascade MP3 must not be published');

  const batch049 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-049-us-grade-cascade-approved-rewrite');
  assert.ok(batch049, 'batch 049 approved cascade rewrite has an offline manifest');
  assert.equal(batch049.items.length, 1);
  assert.equal(batch049.clipsPublished, 1);
  assert.equal(batch049.audioVerification.individuallyHeardByHuman, true);
  assert.equal(batch049.audioVerification.humanApprovedProductionMp3s, 1);
  assert.equal(batch049.humanListeningReview.decision, 'approved');
  const batch049Paths = Array.from(vm.runInNewContext('sentenceBatch049Assets', ctx));
  assert.equal(batch049Paths.length, 1, 'only the user-approved batch-049 cascade MP3 is allowlisted');
  assert.deepEqual(batch049Paths, batch049.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch049Paths) {
    assert.ok(bulk.includes(url), `batch-049 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-049 offline asset is missing: ${url}`);
  }
  assert.equal(batch049Paths[0], './media/voice/s-52a107c14ecff4bb.mp3');

  const batch050 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-050-us-grade-densely-correction');
  assert.ok(batch050, 'batch 050 approved densely correction has an offline manifest');
  assert.equal(batch050.items.length, 1);
  assert.equal(batch050.clipsPublished, 1);
  assert.equal(batch050.audioVerification.individuallyHeardByHuman, true);
  assert.equal(batch050.humanListeningReview.decision, 'approved');
  const batch050Paths = Array.from(vm.runInNewContext('sentenceBatch050Assets', ctx));
  assert.equal(batch050Paths.length, 1, 'only the approved batch-050 densely MP3 is allowlisted');
  assert.deepEqual(batch050Paths, batch050.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch050Paths) {
    assert.ok(bulk.includes(url), `batch-050 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-050 offline asset is missing: ${url}`);
  }
  assert.equal(batch050Paths[0], './media/voice/s-cd11f4f87451630c.mp3');

  const batch051 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-051-us-grade-dominate-correction');
  assert.ok(batch051, 'batch 051 approved dominate correction has an offline manifest');
  assert.equal(batch051.items.length, 1);
  assert.equal(batch051.clipsPublished, 1);
  assert.equal(batch051.audioVerification.individuallyHeardByHuman, true);
  assert.equal(batch051.humanListeningReview.decision, 'approved');
  const batch051Paths = Array.from(vm.runInNewContext('sentenceBatch051Assets', ctx));
  assert.equal(batch051Paths.length, 1, 'only the approved batch-051 dominate MP3 is allowlisted');
  assert.deepEqual(batch051Paths, batch051.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch051Paths) {
    assert.ok(bulk.includes(url), `batch-051 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-051 offline asset is missing: ${url}`);
  }
  assert.equal(batch051Paths[0], './media/voice/s-dc38d86bf0f73b7e.mp3');

  const batch053 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-053-us-grade-exclaim-rainbow-correction');
  assert.ok(batch053, 'batch 053 approved rainbow exclaim take has an offline manifest');
  assert.equal(batch053.items.length, 1);
  assert.equal(batch053.clipsPublished, 1);
  assert.equal(batch053.items[0].sha256, 'c7a0486b62eb81e75aa726c94f409a0bfef1462b2371cabba80886df02706941');
  const batch053Paths = Array.from(vm.runInNewContext('sentenceBatch053Assets', ctx));
  assert.equal(batch053Paths.length, 1, 'only the user-approved batch-053 exclaim MP3 is allowlisted');
  assert.deepEqual(batch053Paths, batch053.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch053Paths) {
    assert.ok(bulk.includes(url), `batch-053 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-053 offline asset is missing: ${url}`);
  }
  assert.equal(batch053Paths[0], './media/voice/s-353a953d9e44faf2.mp3');

  const batch054 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-054-us-grade-lightly-user-selected-fresh-take');
  assert.ok(batch054, 'batch 054 exact user-selected lightly take has an offline manifest');
  assert.equal(batch054.items.length, 1);
  assert.equal(batch054.clipsPublished, 1);
  assert.equal(batch054.items[0].sha256, '4dec21fcb60479c1d63bbdd17d8ef8820eee9cc53c04ef1d2547c8157682fa03');
  const batch054Paths = Array.from(vm.runInNewContext('sentenceBatch054Assets', ctx));
  assert.equal(batch054Paths.length, 1, 'only the exact user-selected batch-054 MP3 is allowlisted');
  assert.deepEqual(batch054Paths, batch054.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch054Paths) {
    assert.ok(bulk.includes(url), `batch-054 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-054 offline asset is missing: ${url}`);
  }
  assert.equal(batch054Paths[0], './media/voice/s-2e3ad30f11d5d249.mp3');

  const batch055 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-055-full-pending-manifest-user-selected-take-10');
  assert.ok(batch055, 'batch 055 exact user-approved manifest take has an offline manifest');
  assert.equal(batch055.items.length, 1);
  assert.equal(batch055.clipsPublished, 1);
  assert.equal(batch055.heldRows.count, 9, 'only the exact approved take is published; nine alternates remain held');
  assert.equal(batch055.items[0].sha256, '962c6a7361150b9258a6c53532b0e3003296a12445ec2b48f73333c488b894e0');
  assert.equal(batch055.items[0].freePocketSphinxExactMatch, true);
  const batch055Paths = Array.from(vm.runInNewContext('sentenceBatch055Assets', ctx));
  assert.equal(batch055Paths.length, 1, 'only candidate 10 is allowlisted for batch 055');
  assert.deepEqual(batch055Paths, batch055.items.map(item => `./media/voice/${item.clip}.mp3`));
  for (const url of batch055Paths) {
    assert.ok(bulk.includes(url), `batch-055 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-055 offline asset is missing: ${url}`);
    const bytes = fs.readFileSync(path.join(__dirname, '..', url));
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), batch055.items[0].sha256);
  }
  assert.equal(batch055Paths[0], './media/voice/s-29ecd346e21a5874.mp3');

  const batch056 = sentenceManifest.generatedBatches.find(batch => batch.id === 'sentence-batch-056-us-grade-scholar-user-selected-fresh-take');
  assert.ok(batch056, 'batch 056 records the exact user-approved scholar candidate');
  assert.equal(batch056.items.length, 1);
  assert.equal(batch056.clipsPublished, 1);
  assert.equal(batch056.selectionAudit.priorSkippedAudioReused, false);
  assert.equal(batch056.selectionAudit.priorHeldAudioReused, false);
  assert.equal(batch056.items[0].sha256, 'a99aa361d5d7ad3136bbd5250c661d5785ea411a4335487cf484f83f2acb8085');
  const batch056Paths = Array.from(vm.runInNewContext('sentenceBatch056Assets', ctx));
  assert.equal(batch056Paths.length, 1, 'only the user-approved batch-056 take is allowlisted');
  assert.deepEqual(batch056Paths, batch056.items.map(item => `./media/voice/${item.clip}.mp3`));
  assert.equal(batch056Paths[0], './media/voice/s-0108f8df8b23b902.mp3');
  for (const url of batch056Paths) {
    assert.ok(bulk.includes(url), `batch-056 clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-056 offline asset is missing: ${url}`);
    const bytes = fs.readFileSync(path.join(__dirname, '..', url));
    assert.equal(bytes.length, 16318);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), batch056.items[0].sha256);
  }

  const wordManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'media', 'voice', 'word-audio-manifest.json'), 'utf8'));
  const usGradeWordBatch003 = wordManifest.generatedBatches.find(batch => batch.id === 'us-grade-1-9-voice00-batched-003-headword-backfill');
  assert.ok(usGradeWordBatch003, 'US-grade headword batch 003 is listed for offline playback');
  assert.equal(usGradeWordBatch003.items.length, 47);
  const usGradeWordBatch003Paths = Array.from(vm.runInNewContext('usGradeWordBatch003Assets', ctx));
  assert.equal(usGradeWordBatch003Paths.length, 47, 'all 47 new headword MP3s are allowlisted for offline warming');
  assert.deepEqual(usGradeWordBatch003Paths.slice().sort(), usGradeWordBatch003.items.map(item => `./media/voice/${item.clip}.mp3`).sort());
  for (const url of usGradeWordBatch003Paths) {
    assert.ok(bulk.includes(url), `batch-003 headword clip is not in bulk offline assets: ${url}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', url)), `batch-003 headword offline asset is missing: ${url}`);
  }
  const wordPaths = [...new Set(Object.values(wordManifest.clips).map(id => `./media/voice/${id}.mp3`))];
  const firstPath = wordPaths[0];
  const secondPath = wordPaths[1];
  const thirdPath = wordPaths[2];
  const progress = [];
  const client = { postMessage: message => progress.push(message) };
  let initialFetches = fetchCalls;
  const warmResult = await vm.runInNewContext('warmAssets', ctx)([firstPath, './not-in-the-offline-manifest.mp3'], 'priority', client);
  assert.deepEqual(JSON.parse(JSON.stringify(warmResult)), { done: 1, total: 1, failed: 0, complete: true, ok: true });
  assert.equal(fetchCalls, initialFetches + 1, 'priority warming fetches only explicitly selected assets');
  assert.ok(progress.some(message => message.type === 'offline-cache-progress' && message.scope === 'priority' && message.complete));

  initialFetches = fetchCalls;
  const cachedAgain = await vm.runInNewContext('warmAssets', ctx)([firstPath], 'priority', client);
  assert.equal(cachedAgain.done, 1);
  assert.equal(fetchCalls, initialFetches, 'cached audio is not downloaded again');

  initialFetches = fetchCalls;
  const [duplicateA, duplicateB] = await Promise.all([
    vm.runInNewContext('localAsset', ctx)(secondPath),
    vm.runInNewContext('localAsset', ctx)(secondPath),
  ]);
  assert.equal(fetchCalls, initialFetches + 1, 'simultaneous requests for one MP3 share a single fetch');
  assert.notEqual(duplicateA, duplicateB, 'each consumer receives its own readable Response clone');

  const audioUrl = new URL(thirdPath, 'https://lexio.test/').href;
  const pendingWaits = [];
  let networkResponsePromise;
  let cacheWriteFinished = false;
  putDelayMs = 100;
  onPutFinished = () => { cacheWriteFinished = true; };
  registrations.fetch({
    request: new Request(audioUrl),
    waitUntil(promise) { pendingWaits.push(promise); },
    respondWith(promise) { networkResponsePromise = Promise.resolve(promise); },
  });
  const firstPlayResponse = await networkResponsePromise;
  assert.equal(firstPlayResponse.status, 200);
  assert.ok(firstPlayResponse.body, 'cache misses return the original network stream');
  assert.equal(cacheWriteFinished, false, 'first playback does not wait for Cache Storage to finish');
  assert.equal(await firstPlayResponse.text(), 'network-mp3');
  await Promise.all(pendingWaits);
  assert.equal(cacheWriteFinished, true, 'network audio is cached in the background');
  putDelayMs = 0;

  const cachedRangeWaits = [];
  let cachedRangePromise;
  registrations.fetch({
    request: new Request(audioUrl, { headers: { Range: 'bytes=0-2' } }),
    waitUntil(promise) { cachedRangeWaits.push(promise); },
    respondWith(promise) { cachedRangePromise = Promise.resolve(promise); },
  });
  const cachedRange = await cachedRangePromise;
  assert.equal(cachedRange.status, 206);
  assert.equal(cachedRange.headers.get('content-range'), 'bytes 0-2/11');
  assert.equal(await cachedRange.text(), 'net');
  await Promise.all(cachedRangeWaits);

  console.log('✓ staged offline audio cache, cache-hit reuse, streaming first play, and byte-range playback');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
