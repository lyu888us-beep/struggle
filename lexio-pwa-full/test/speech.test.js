// Match each exact-text selected-voice recording to a playable, cached file.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const dir=path.join(__dirname,'..');
(async()=>{
  const ctx={self:{addEventListener(){}},Response};vm.runInNewContext(fs.readFileSync(path.join(dir,'sw.js'),'utf8'),ctx);
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const recordings=JSON.parse(html.match(/const selectedRecordings = (\{[\s\S]*?\});/)[1]);
  const wordRecordings=JSON.parse(html.match(/const selectedWordRecordings = (\{[\s\S]*?\});/)[1]);
  const clips=Object.values(recordings);
  const demo=vm.runInNewContext(html.match(/const SAMPLE_WORDS = (\[[\s\S]*?\n      \]);/)[1]);
  for(const w of demo)assert.ok(recordings[w.example],w.word);
  const wordbank=JSON.parse(fs.readFileSync(path.join(dir,'data/original-site-wordbank.json')));
  const revisedEntries=[
    ['cet4::negro','This term is now considered outdated and offensive.','这个词如今被认为过时且具有冒犯性。'],
    ['kaoyan::negro','This term is now considered outdated and offensive.','这个词如今被认为过时且具有冒犯性。'],
    ['cet4::fantasize','She fantasized about traveling around the world.','她幻想着环游世界。'],
    ['ielts::capillary','Water rises through narrow capillary tubes in a plant stem.','水会沿着植物茎中的狭窄毛细管上升。'],
    ['gaokao::underwear','She packed a clean pair of underwear for the trip.','她为旅行准备了一套干净的内衣。'],
    ['cet4::cripple','This word can be offensive when used to refer to people with disabilities.','这个词用于指称残障人士时可能具有冒犯性。'],
    ['kaoyan::gay','A gay couple opened a bookstore near the park.','一对同性伴侣在公园附近开了一家书店。'],
    ['cet6::odds','The odds of rain are high this afternoon.','今天下午下雨的可能性很大。'],
    ['cet6::cripple','This word can be offensive when used to refer to people with disabilities.','这个词用于指称残障人士时可能具有冒犯性。'],
    ['kaoyan::cripple','This word can be offensive when used to refer to people with disabilities.','这个词用于指称残障人士时可能具有冒犯性。'],
    ['ielts::cripple','This word can be offensive when used to refer to people with disabilities.','这个词用于指称残障人士时可能具有冒犯性。'],
    ['ielts::odds','The odds of rain are high this afternoon.','今天下午下雨的可能性很大。']
  ];
  const sourceRows=new Map(wordbank.books.flatMap(book=>book.words||[]).map(row=>[row.id,row]));
  const greetingExample="Hi, how's your day going?";
  const greetingTranslation='嗨，今天过得怎么样？';
  for(const [id,oldExample] of [
    ['cet4::hi','Sami said that Layla was his girlfriend'],
    ['school-pep-7-1-3','His glasses are blue.'],
  ]){
    const row=sourceRows.get(id),migration=wordbank.metadata.exampleTextMigrations[id];
    assert.equal(row.example,greetingExample,`${id} uses a greeting example for hi`);
    assert.equal(row.exampleTranslation,greetingTranslation);
    assert.equal(row.exampleSource,'Lexio · 日常口语');
    assert.equal(migration.from,oldExample);
    assert.equal(migration.to,greetingExample);
    assert.equal(recordings[greetingExample],'daily-1','corrected greeting example uses its exact existing voice clip');
  }
  for(const [id,text,translation] of revisedEntries){
    const row=sourceRows.get(id),migration=wordbank.metadata.exampleTextMigrations[id];
    assert.equal(row.example,text);
    assert.equal(row.exampleTranslation,translation);
    assert.equal(migration.to,text);
    assert.ok(Array.isArray(migration.alsoFrom)&&migration.alsoFrom.length>0,`${id} retains prior published text for migration`);
  }
  assert.ok(revisedEntries.every(([,text])=>Object.hasOwn(recordings,text)),'all safely revised examples have exact published audio');
  assert.equal(wordbank.metadata.stats.withExampleTranslation,26762);
  const auditedKeywordRows=[
    ['gaokao::wag',/\bwag(?:s|ged|ging)?\b/i],
    ['gaokao::goods',/\bgoods\b/i],
    ['gaokao::mop',/\bmop\b/i],
    ['gaokao::get',/\bget\b/i],
    ['school-us4-dioxide',/\bdioxide\b/i],
    ['cet4::plan',/\bplan\b/i],
    ['cet4::unit',/\bunit\b/i],
    ['cet4::comparative',/\bcomparative\b/i],
    ['cet4::ensure',/\bensure\b/i],
    ['cet4::outwards',/\boutward(?:s)?\b/i],
    ['cet4::be',/\bbe\b/i],
    ['cet4::and',/\band\b/i],
    ['cet6::composite',/\bcomposite\b/i],
    ['cet6::aggregate',/\baggregate\b/i],
    ['cet6::fir',/\bfir\b/i],
    ['cet6::ton',/\btons?\b/i],
    ['kaoyan::fin',/\bfin\b/i],
    ['kaoyan::to',/\bto\b/i],
    ['kaoyan::goodby',/\bgoodbye\b/i],
    ['ielts::steppe',/\bsteppe\b/i],
    ['school-pep-4-1-60',/\bknife\b/i],
    ['school-pep-4-2-91',/\bcheap\b/i],
    ['school-pep-7-2-74',/\beither\b[\s\S]*\bor\b/i],
    ['school-pep-9-1-413',/\bneither\b[\s\S]*\bnor\b/i],
  ];
  for(const [id,pattern] of auditedKeywordRows){const row=sourceRows.get(id);assert.ok(row,`missing audited row ${id}`);assert.match(row.example,pattern,`${id} example should contain its learning keyword`);}
  const exactAuditedAudioRows=['gaokao::wag','gaokao::goods','gaokao::mop','cet4::plan','cet4::unit','cet4::comparative','cet4::ensure','cet4::outwards','cet4::be','kaoyan::goodby','school-pep-4-1-60','school-pep-4-2-91','school-pep-7-2-74'];
  for(const id of exactAuditedAudioRows){const row=sourceRows.get(id);assert.ok(Object.hasOwn(recordings,row.example),`${id} correction should use the exact mapped sentence clip`);}
  const exactUSGradeMigrationAudio='Plants absorb carbon dioxide during photosynthesis.';
  assert.equal(sourceRows.get('school-us4-dioxide').example,exactUSGradeMigrationAudio);
  assert.ok(Object.hasOwn(recordings,exactUSGradeMigrationAudio),'the new exact US-grade clip may also satisfy this identical migrated example text');
  const deviceVoiceFallbackExamples=['The author builds up a useful composite picture of contemporary consumer culture.','The aggregate production rose by ten percent last year.','Her disappointment was manifest in the silence that followed.','The fir tree stood beside the cabin.','The aggregate of these figures is 250.','Wild horses roamed across the vast steppe.',"The stallion's get was prized for its speed.",'The analyst offered a Freudian reading of the dream.'];
  for(const text of deviceVoiceFallbackExamples){assert.ok(!Object.hasOwn(recordings,text),`new example should not point to a mismatched clip: ${text}`);assert.ok(Object.values(wordbank.metadata.exampleTextMigrations||{}).some(migration=>migration.to===text),`fallback example is explicitly migrated: ${text}`);}
  const migrationTargets=new Set(Object.values(wordbank.metadata.exampleTextMigrations||{}).map(row=>row.to));
  const exactTargets=[
    'Take a slow breath before you begin speaking.',
    "Let's count by tens: ten, twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety, and one hundred.",
    'In the Ohmic contacts of LED electrodes, carriers have different transmission mechanisms between a metal electrode and a semiconductor.',
    'She remained faithful to her promise, even when the journey became difficult.',
    'Ten movies are released every year.',
    'He is gay and proud of his partner.',
    'Show your sister the photos from the trip.',
    'The teacher was merciful when she gave the class extra time.',
    'True strength is balanced by wisdom.',
    'The speaker gave a wonderful lecture on astronomy.',
    'The past can teach us something useful about the future.',
    'The photographer was shooting portraits outdoors.',
    'Tom is teaching me how to sail.',
    'Creating something creative yourself is a way of improving your creativity.',
    'He is addicted to solving crossword puzzles.',
    'For example, our library stays open until eight.',
    "I've noticed that having fun doesn't interfere at all with your studies.",
    'She was fourteen when she joined the school orchestra.'
  ];
  exactTargets.push(
    'The puppy was wagging its tail',
    "When you're done sweeping, I'll mop",
    'The governor gave only a vague outline of his tax plan.',
    'He was now the proud owner of a bright red sports car.',
    'The goods arrived in good condition.',
    'She is a well-known singer',
    'I study comparative religion in the arts faculty of the University of Turku.',
    'Show me red.',
    'The basic unit of society is the family.',
    'I can dance and sing',
    'This truck has a maximum load of 5 tons',
    'Without a fin, a shark can no longer swim.',
    'I was late to school',
    'The group meets weekly.',
    'The meal was amazingly cheap.',
    'How are you feeling this morning?',
    'How old are your parents?',
    'Have you already been to the Korean Peninsula?',
    'I was out of town on vacation',
    'The government divides asylum seekers into economic migrants and genuine refugees.',
    'The more self-knowledge we have, the more control we can exert over our feelings and behaviour.',
    'Neither Tom nor Mary has found anything valuable',
    'You can vote either in person or by proxy.',
    'When will the test results be ready?'
  );
  exactTargets.push(
    'Am I correct in thinking thus?',
    'My daughter-in-law said that I was interfering, but I was only trying to help.',
    'It seems the banks always profit from farmers’ misfortunes.',
    'Ensure the guard is in place before operating the machine.',
    'The top door opened outward.',
    'I need to say goodbye before I leave.',
    'Strictly speaking, this sentence is grammatically incorrect',
    'Life is indeed a good thing',
    'Do you have a knife?',
    'Everything in the house was neat and tidy.'
  );
  const mappedTargets=[...migrationTargets].filter(text=>Object.hasOwn(recordings,text));
  assert.ok(exactTargets.every(text=>mappedTargets.includes(text)),'known exact migration targets stay mapped');
  assert.ok(mappedTargets.includes(greetingExample),'corrected greeting reuses its exact daily-conversation recording');
  const manifestForMigratedTargets=JSON.parse(fs.readFileSync(path.join(dir,'media/voice/sentence-audio-manifest.json')));
  const generatedSentenceTexts=new Set(manifestForMigratedTargets.generatedBatches.flatMap(batch=>batch.items.map(item=>item.text)));
  for(const text of mappedTargets.filter(text=>!exactTargets.includes(text)&&text!==greetingExample))assert.ok(generatedSentenceTexts.has(text),`unexpected migrated target map without a generated exact clip: ${text}`);
  for(const text of exactTargets){
    const id='s-'+require('node:crypto').createHash('sha256').update(text).digest('hex').slice(0,16);
    assert.equal(recordings[text],id);
  }
  console.log(`✓ ${mappedTargets.length} 个改写目标不再依赖旧音频别名；已映射文本都能对应精确 voice-00 录音`);
  const correctedExample='The hikers stayed on the trail so they would not molest the nesting birds.';
  const correctedEntry=wordbank.books.find(book=>book.id==='ielts').words.find(row=>row.id==='ielts::molest');
  assert.equal(correctedEntry.example,correctedExample);
  assert.equal(correctedEntry.exampleTranslation,'徒步者留在小径上，以免惊扰正在筑巢的鸟。');
  assert.ok(recordings[correctedExample],'safely corrected dictionary example has an exact recording map');
  assert.equal(recordings[correctedExample],'s-'+require('node:crypto').createHash('sha256').update(correctedExample).digest('hex').slice(0,16));
  const wordManifest=JSON.parse(fs.readFileSync(path.join(dir,'media/voice/word-audio-manifest.json')));
  assert.equal(wordManifest.voice_id,'voice-00');
  const reviewedThe=(wordManifest.humanReviewedWordClips||[]).find(item=>item.word==='the');
  assert.ok(reviewedThe&&reviewedThe.userConfirmed,'the crop has explicit user confirmation');
  assert.equal(reviewedThe.clipId,wordManifest.clips.the);
  assert.equal(reviewedThe.cacheRevision,'review-2026-11-20');
  assert.equal(reviewedThe.reviewedOn,'2026-11-24');
  assert.equal(reviewedThe.cropStartSeconds,133.172);
  assert.equal(reviewedThe.cropEndSeconds,134.2);
  assert.ok(html.includes("const selectedWordAudioRevisions = { the: 'review-2026-11-20' };"));
  assert.ok(html.includes('wordAudioUrl(entry.word, localWordClip)'));
  const approvedWords=wordManifest.userApprovedSampleWords;
  const generatedBatchWords=wordManifest.generatedBatches.flatMap(batch=>batch.words);
  const partialBatch=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-002-safe-partial-groups-2-4-9');
  assert.ok(partialBatch,'prior partial safe-cut batch is recorded');
  assert.equal(partialBatch.words.length,925);
  assert.equal(partialBatch.rowsConsidered,1020);
  assert.equal(partialBatch.skippedForUnsafeCutBoundaries,95);
  assert.equal(partialBatch.individuallyHumanListened,false);
  const nextBatch=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-003-safe-partial-groups-10-19');
  assert.ok(nextBatch,'current safe-cut batch is recorded');
  assert.equal(nextBatch.words.length,1082);
  assert.equal(nextBatch.rowsConsidered,1336);
  assert.equal(nextBatch.skippedAlreadyMappedBeforeGeneration,4);
  assert.equal(nextBatch.skippedForUnsafeCutBoundaries,109);
  assert.equal(nextBatch.skippedForAlignmentFailure,145);
  assert.deepEqual(nextBatch.alignmentFailedGroups,[10]);
  assert.equal(nextBatch.individuallyHumanListened,false);
  const latestBatch=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-004-safe-groups-10a-10b-20-27');
  assert.ok(latestBatch,'latest safe-cut batch is recorded');
  assert.equal(latestBatch.words.length,1250);
  assert.equal(latestBatch.rowsConsidered,1285);
  assert.equal(latestBatch.retriedAlignmentFailureRowsFromGroup10,145);
  assert.equal(latestBatch.skippedAlreadyMappedBeforeGeneration,2);
  assert.equal(latestBatch.skippedForUnsafeCutBoundaries,35);
  assert.equal(latestBatch.individuallyHumanListened,false);
  const batch005=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-005-safe-groups-28-37');
  assert.ok(batch005,'new safe-cut batch is recorded');
  assert.equal(batch005.words.length,1227);
  assert.equal(batch005.rowsConsidered,1387);
  assert.equal(batch005.skippedAlreadyMappedBeforeGeneration,0);
  assert.equal(batch005.unsafeBoundaries,83);
  assert.equal(batch005.skippedRows,160);
  assert.deepEqual(batch005.alignmentFailedGroups,[]);
  assert.equal(batch005.individuallyHumanListened,false);
  const batch006=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-006-safe-groups-38-47');
  assert.ok(batch006,'next safe-cut batch is recorded');
  assert.equal(batch006.words.length,1326);
  assert.equal(batch006.rowsConsidered,1404);
  assert.equal(batch006.skippedAlreadyMappedBeforeGeneration,0);
  assert.equal(batch006.unsafeBoundaries,40);
  assert.equal(batch006.skippedRows,78);
  assert.deepEqual(batch006.alignmentFailedGroups,[]);
  assert.equal(batch006.individuallyHumanListened,false);
  const batch007=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-007-safe-groups-48-57');
  assert.ok(batch007,'next safe-cut batch is recorded');
  assert.equal(batch007.words.length,1213);
  assert.equal(batch007.rowsConsidered,1418);
  assert.equal(batch007.skippedAlreadyMappedBeforeGeneration,4);
  assert.equal(batch007.unsafeBoundaries,110);
  assert.equal(batch007.skippedRows,205);
  assert.deepEqual(batch007.alignmentFailedGroups,[]);
  assert.equal(batch007.individuallyHumanListened,false);
  const batch008=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-008-safe-groups-58-67');
  assert.ok(batch008,'new safe-cut batch is recorded');
  assert.equal(batch008.words.length,1240);
  assert.equal(batch008.rowsConsidered,1397);
  assert.equal(batch008.skippedAlreadyMappedBeforeGeneration,0);
  assert.equal(batch008.unsafeBoundaries,87);
  assert.equal(batch008.skippedRows,157);
  assert.deepEqual(batch008.sourceGroups,[58,59,60,61,62,63,64,65,66,67]);
  assert.deepEqual(batch008.alignmentFailedGroups,[]);
  assert.equal(batch008.individuallyHumanListened,false);
  const batch009=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-009-safe-pending-words-groups-70-77');
  assert.ok(batch009,'audited safe-cut batch 009 is recorded');
  assert.equal(batch009.words.length,1051);
  assert.equal(batch009.rowsConsidered,1149);
  assert.equal(batch009.skippedAlreadyMappedBeforeGeneration,0);
  assert.equal(batch009.unsafeBoundaries,54);
  assert.equal(batch009.skippedRows,98);
  assert.equal(batch009.skippedWords.length,98);
  assert.equal(batch009.skippedWords.filter(item=>item.reason==='unsafe-boundary').length,97);
  assert.equal(batch009.skippedWords.filter(item=>item.reason==='short-or-low-signal').length,1);
  assert.deepEqual(batch009.sourceGroups,[70,71,72,73,74,75,76,77]);
  assert.deepEqual(batch009.alignmentFailedGroups,[]);
  assert.equal(batch009.individuallyHumanListened,false);
  const batch010=wordManifest.generatedBatches.find(batch=>batch.id==='next-batch-010-safe-pending-words-groups-78-82');
  assert.ok(batch010,'final safe-cut batch 010 is recorded');
  assert.equal(batch010.words.length,98);
  assert.equal(batch010.rowsConsidered,98);
  assert.equal(batch010.skippedAlreadyMappedBeforeGeneration,0);
  assert.equal(batch010.decodedClips,98);
  assert.equal(batch010.unsafeBoundaries,0);
  assert.equal(batch010.skippedRows,0);
  assert.deepEqual(batch010.skippedWords,[]);
  assert.deepEqual(batch010.sourceGroups,[78,79,80,81,82]);
  assert.deepEqual(batch010.alignmentFailedGroups,[]);
  assert.equal(batch010.individuallyHumanListened,false);
  const usGradeWordBatch=wordManifest.generatedBatches.find(batch=>batch.id==='us-grade-1-voice00-standalone-001');
  assert.ok(usGradeWordBatch,'US Grade 1 standalone voice-00 batch is recorded');
  assert.equal(usGradeWordBatch.sourcePack,'us-grade-1');
  assert.equal(usGradeWordBatch.voice_id,'voice-00');
  assert.equal(usGradeWordBatch.language,'en-US');
  assert.equal(usGradeWordBatch.rowsConsidered,10);
  assert.equal(usGradeWordBatch.generatedClips,10);
  assert.equal(usGradeWordBatch.decodedClips,10);
  assert.equal(usGradeWordBatch.individuallyHumanListened,false);
  assert.equal(usGradeWordBatch.items.length,10);
  assert.deepEqual(usGradeWordBatch.words,usGradeWordBatch.items.map(item=>item.text));
  for(const item of usGradeWordBatch.items){
    const id='w-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(wordRecordings[item.text],id);
    assert.equal(wordManifest.clips[item.text],id);
    assert.equal(item.ffmpegDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
  }
  const usGradeBatch002Retry=wordManifest.generatedBatches.find(batch=>batch.id==='us-grade-1-9-voice00-batched-002-retry');
  assert.ok(usGradeBatch002Retry,'US Grade 1–9 grouped voice-00 retry batch is recorded');
  assert.equal(usGradeBatch002Retry.sourcePack,'us-grade-1-9');
  assert.equal(usGradeBatch002Retry.voice_id,'voice-00');
  assert.equal(usGradeBatch002Retry.language,'en-US');
  assert.equal(usGradeBatch002Retry.rowsConsidered,656);
  assert.equal(usGradeBatch002Retry.eligibleRows,634);
  assert.equal(usGradeBatch002Retry.generatedSourceClips,10);
  assert.equal(usGradeBatch002Retry.decodedSourceClips,10);
  assert.equal(usGradeBatch002Retry.generatedClips,609);
  assert.equal(usGradeBatch002Retry.decodedClips,609);
  assert.equal(usGradeBatch002Retry.unsafeBoundaries,15);
  assert.equal(usGradeBatch002Retry.skippedRows,47);
  assert.equal(usGradeBatch002Retry.individuallyHumanListened,false);
  assert.deepEqual(usGradeBatch002Retry.sourceGroups,[0,1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(usGradeBatch002Retry.alignmentFailedGroups,[]);
  assert.equal(usGradeBatch002Retry.items.length,609);
  assert.deepEqual(usGradeBatch002Retry.words,usGradeBatch002Retry.items.map(item=>item.text));
  assert.equal(usGradeBatch002Retry.skippedWords.filter(item=>item.reason==='alignment-pronunciation-unavailable').length,22);
  assert.equal(usGradeBatch002Retry.skippedWords.filter(item=>item.reason==='unsafe-boundary').length,25);
  for(const item of usGradeBatch002Retry.items){
    const id='w-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(wordRecordings[item.text],id);
    assert.equal(wordManifest.clips[item.text],id);
    assert.equal(item.ffmpegDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
  }
  const usGradeWordBatch003=wordManifest.generatedBatches.find(batch=>batch.id==='us-grade-1-9-voice00-batched-003-headword-backfill');
  assert.ok(usGradeWordBatch003,'US grade pending headword backfill batch 003 is recorded');
  assert.equal(usGradeWordBatch003.sourcePack,'us-grade-1-9');
  assert.equal(usGradeWordBatch003.voice_id,'voice-00');
  assert.equal(usGradeWordBatch003.language,'en-US');
  assert.equal(usGradeWordBatch003.rowsConsidered,47);
  assert.equal(usGradeWordBatch003.eligibleRows,47);
  assert.equal(usGradeWordBatch003.generatedSourceClips,8);
  assert.equal(usGradeWordBatch003.decodedSourceClips,8);
  assert.equal(usGradeWordBatch003.generatedClips,47);
  assert.equal(usGradeWordBatch003.decodedClips,47);
  assert.equal(usGradeWordBatch003.unsafeBoundaries,0);
  assert.equal(usGradeWordBatch003.skippedRows,0);
  assert.deepEqual(usGradeWordBatch003.skippedWords,[]);
  assert.deepEqual(usGradeWordBatch003.sourceGroups,[0,1,2,3,4,5,6,7]);
  assert.deepEqual(usGradeWordBatch003.alignmentFailedGroups,[]);
  assert.equal(usGradeWordBatch003.individuallyHumanListened,false);
  assert.equal(usGradeWordBatch003.items.length,47);
  assert.deepEqual(usGradeWordBatch003.words,usGradeWordBatch003.items.map(item=>item.text));
  assert.deepEqual(usGradeWordBatch003.selectionAudit.selectionByGrade,{'us-grade-3':15,'us-grade-4':6,'us-grade-6':1,'us-grade-7':7,'us-grade-8':9,'us-grade-9':9});
  assert.equal(usGradeWordBatch003.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeWords,true);
  assert.equal(usGradeWordBatch003.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(usGradeWordBatch003.selectionAudit.priorSkippedHeadwordRowsAudited,145);
  assert.equal(usGradeWordBatch003.selectionAudit.priorSkippedHeadwordTextsReprocessed,47);
  assert.deepEqual(usGradeWordBatch003.selectionAudit.priorSkippedHeadwordRecoveryReasons,{'alignment-pronunciation-unavailable':22,'unsafe-boundary':25});
  assert.equal(usGradeWordBatch003.selectionAudit.priorExcludedHeadwordRowsAudited,0);
  assert.equal(usGradeWordBatch003.selectionAudit.priorHeldHeadwordRowsAudited,0);
  assert.equal(usGradeWordBatch003.selectionAudit.priorDeferredHeadwordRowsAudited,0);
  assert.equal(usGradeWordBatch003.priorSkipRecovery.sourceBatchId,usGradeBatch002Retry.id);
  assert.equal(usGradeWordBatch003.priorSkipRecovery.recoveredRows,47);
  assert.equal(usGradeWordBatch003.recoveredPriorSkippedRows.length,47);
  assert.deepEqual(usGradeWordBatch003.recoveredPriorSkippedRows.map(item=>item.word).sort(),usGradeWordBatch003.items.map(item=>item.text).sort());
  for(const recovered of usGradeWordBatch003.recoveredPriorSkippedRows){
    assert.equal(recovered.previousBatchId,usGradeBatch002Retry.id);
    assert.equal(usGradeBatch002Retry.skippedWords.find(item=>item.word===recovered.word)?.reason,recovered.previousReason);
  }
  assert.equal(usGradeWordBatch003.sourceTrackReports.length,8);
  assert.equal(usGradeWordBatch003.sourceTrackReports.flatMap(track=>track.boundaryAudit).length,39);
  assert.ok(usGradeWordBatch003.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.ok(usGradeWordBatch003.sourceTrackReports.flatMap(track=>track.boundaryAudit).every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  assert.equal(usGradeWordBatch003.audioVerification.individualFilesFfmpegDecoded,47);
  assert.equal(usGradeWordBatch003.audioVerification.pocketsphinxExactWordOrderAligned,47);
  assert.equal(usGradeWordBatch003.audioVerification.uniqueFileSha256,47);
  assert.equal(usGradeWordBatch003.audioVerification.individuallyHeardByHuman,false);
  assert.equal(usGradeWordBatch003.audioVerification.sourceCutBoundariesCheckedUsing20msRms,39);
  assert.equal(usGradeWordBatch003.audioVerification.originalOverThresholdBoundariesRejected,0);
  const batch003WordsById=new Map(usGradeWordBatch003.items.map(item=>[item.wordId,item]));
  assert.equal(batch003WordsById.size,47);
  for(const item of usGradeWordBatch003.items){
    const id='w-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.alignedTokens,1);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(wordRecordings[item.text],id);
    assert.equal(wordManifest.clips[item.text],id);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
  }
  assert.equal(wordManifest.count,10496);
  const expectedWords=[...approvedWords,...generatedBatchWords].sort();
  assert.equal(wordManifest.count,expectedWords.length);
  assert.deepEqual(Object.keys(wordRecordings).sort(),expectedWords);
  assert.deepEqual(Object.keys(wordManifest.clips).sort(),expectedWords);
  for(const word of expectedWords){
    const id='w-'+require('node:crypto').createHash('sha256').update(word).digest('hex').slice(0,16);
    assert.equal(wordRecordings[word],id);
    assert.equal(wordManifest.clips[word],id);
  }
  assert.ok(html.includes("selectedWordRecordings[String(entry.word).trim().toLowerCase()]"));
  const phrases=JSON.parse(fs.readFileSync(path.join(dir,'data/daily-conversation.json'))).phrases;
  assert.equal(phrases.length,1100);for(const p of phrases)assert.ok(recordings[p.en],p.en);
  console.log('✓ 24 张演示词卡和 11 个口语场景全部 1,100 句均有对应录音');
  const cached=vm.runInNewContext('bulkAssets',ctx);
  const usGradeBooks=wordbank.books.filter(book=>/^us-grade-[1-9]$/.test(book.id));
  const usGradeWords=usGradeBooks.flatMap(book=>book.words||[]);
  const mappedUSHeadwords=usGradeWords.filter(word=>Object.hasOwn(wordRecordings,String(word.word).trim().toLowerCase()));
  assert.equal(mappedUSHeadwords.length,2300,'all 2,300 US-grade headwords have exact voice-00 clips');
  const usExamples=usGradeWords.filter(word=>String(word.example||'').trim());
  const mappedUSExamples=usExamples.filter(word=>Object.hasOwn(recordings,word.example));
  assert.equal(usGradeWords.length,2300);
  assert.equal(usExamples.length,1942);
  const usExampleSentenceManifest=JSON.parse(fs.readFileSync(path.join(dir,'media/voice/sentence-audio-manifest.json')));
  const usGradeExampleBatch015=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-015-us-grade-examples');
  const usGradeExampleBatch016=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-016-us-grade-examples');
  const usGradeExampleBatch017=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-017-us-grade-examples');
  const usGradeExampleBatch018=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-018-us-grade-examples');
  const usGradeExampleBatch019=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-019-us-grade-examples');
  const usGradeExampleBatch020=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-020-us-grade-examples');
  const usGradeExampleBatch021=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-021-us-grade-examples');
  const usGradeExampleBatch022=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-022-us-grade-examples');
  const usGradeExampleBatch023=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-023-us-grade-examples');
  const usGradeExampleBatch024=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-024-us-grade-examples');
  const usGradeExampleBatch025=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-025-us-grade-examples');
  const usGradeExampleBatch026=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-026-us-grade-examples');
  assert.ok(usGradeExampleBatch015,'US grade exact-text sentence batch 015 is recorded');
  assert.ok(usGradeExampleBatch016,'US grade exact-text sentence batch 016 is recorded');
  assert.ok(usGradeExampleBatch017,'US grade exact-text sentence batch 017 is recorded');
  assert.ok(usGradeExampleBatch018,'US grade exact-text sentence batch 018 is recorded');
  assert.ok(usGradeExampleBatch019,'US grade exact-text sentence batch 019 is recorded');
  assert.ok(usGradeExampleBatch020,'US grade exact-text sentence batch 020 is recorded');
  assert.ok(usGradeExampleBatch021,'US grade exact-text sentence batch 021 is recorded');
  assert.ok(usGradeExampleBatch022,'US grade exact-text sentence batch 022 is recorded');
  assert.ok(usGradeExampleBatch023,'US grade exact-text sentence batch 023 is recorded');
  assert.ok(usGradeExampleBatch024,'US grade exact-text sentence batch 024 is recorded');
  assert.ok(usGradeExampleBatch025,'US grade exact-text sentence batch 025 is recorded');
  assert.ok(usGradeExampleBatch026,'US grade exact-text sentence batch 026 is recorded');
  assert.equal(usGradeExampleBatch015.clipsPublished,454);
  assert.equal(usGradeExampleBatch016.clipsPublished,356);
  assert.equal(usGradeExampleBatch017.clipsPublished,74);
  assert.equal(usGradeExampleBatch018.clipsPublished,80);
  assert.equal(usGradeExampleBatch019.clipsPublished,80);
  assert.equal(usGradeExampleBatch020.clipsPublished,80);
  assert.equal(usGradeExampleBatch021.clipsPublished,80);
  assert.equal(usGradeExampleBatch022.clipsPublished,80);
  assert.equal(usGradeExampleBatch023.clipsPublished,80);
  assert.equal(usGradeExampleBatch024.clipsPublished,80);
  assert.equal(usGradeExampleBatch025.clipsPublished,80);
  assert.equal(usGradeExampleBatch026.clipsPublished,64);
  assert.equal(mappedUSExamples.length,1590);
  const expectedMappedUSExamples=['I feel warm.','The meal was amazingly cheap.',...usGradeExampleBatch015.items.map(item=>item.text),...usGradeExampleBatch016.items.map(item=>item.text),...usGradeExampleBatch017.items.map(item=>item.text),...usGradeExampleBatch018.items.map(item=>item.text),...usGradeExampleBatch019.items.map(item=>item.text),...usGradeExampleBatch020.items.map(item=>item.text),...usGradeExampleBatch021.items.map(item=>item.text),...usGradeExampleBatch022.items.map(item=>item.text),...usGradeExampleBatch023.items.map(item=>item.text),...usGradeExampleBatch024.items.map(item=>item.text),...usGradeExampleBatch025.items.map(item=>item.text),...usGradeExampleBatch026.items.map(item=>item.text)].sort();
  assert.deepEqual(mappedUSExamples.map(word=>word.example).sort(),expectedMappedUSExamples);
  for(const word of mappedUSExamples){
    const clip=recordings[word.example],url=`./media/voice/${clip}.mp3`;
    assert.ok(cached.includes(url),`US example is not listed for offline playback: ${word.example}`);
    assert.ok(fs.readFileSync(path.join(dir,url)).length>1000,`US example clip is missing: ${word.example}`);
  }
  console.log('✓ 1,942 条美国年级例句中，2 条原有精确映射、1,588 条新增 voice-00 录音；78 条内容排除与历史保护项均未重试');
  for(const clip of clips){const url=`./media/voice/${clip}.mp3`;assert.ok(cached.includes(url));const mp3=fs.readFileSync(path.join(dir,url));assert.ok(mp3.length>1000);
    const buf=mp3.buffer.slice(mp3.byteOffset,mp3.byteOffset+mp3.length);
    for(const [range,status,size] of [['bytes=0-1',206,2],['bytes=-9',206,9],[`bytes=${buf.byteLength}-`,416,0],[null,200,buf.byteLength]]){
      const r=ctx.mediaResponse(buf,new Request('https://example.org/',{headers:range?{Range:range}:{}}),'audio/mpeg');assert.equal(r.status,status);assert.equal((await r.arrayBuffer()).byteLength,size);
    }
  }
  console.log(`✓ ${clips.length} 条所选录音均已纳入离线资源，支持媒体范围读取`);
  for(const [word,clip] of Object.entries(wordRecordings)){
    const fileUrl=`./media/voice/${clip}.mp3`;
    const cacheUrl=word==='the'?`${fileUrl}?rev=${reviewedThe.cacheRevision}`:fileUrl;
    assert.ok(cached.includes(cacheUrl),`${word} missing from offline resources`);
    const mp3=fs.readFileSync(path.join(dir,fileUrl));
    assert.ok(mp3.length>1000,`${word} clip is missing or implausibly small`);
  }
  console.log(`✓ ${Object.keys(wordRecordings).length} 个单词音频已纳入 en-US 播放和离线资源（5 个原始确认样音 + ${generatedBatchWords.length} 个生成片段；the 修复版另经用户确认）`);
  const sentenceManifest=JSON.parse(fs.readFileSync(path.join(dir,'media/voice/sentence-audio-manifest.json')));
  assert.equal(sentenceManifest.voice_id,'voice-00');
  assert.equal(sentenceManifest.language,'en-US');
  const sentenceBatch001=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-001');
  assert.ok(sentenceBatch001,'first exact-text sentence batch is recorded');
  assert.equal(sentenceBatch001.itemsConsidered,10);
  assert.equal(sentenceBatch001.clipsPublished,10);
  assert.equal(sentenceBatch001.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch001.individuallyHumanListened,false);
  assert.equal(sentenceBatch001.items.length,10);
  for(const item of sentenceBatch001.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 001：10 条逐词对齐、MP3 哈希和离线映射均通过（未人工听检）');
  const sentenceBatch002=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-002');
  assert.ok(sentenceBatch002,'safe correction sentence batch is recorded');
  assert.equal(sentenceBatch002.itemsConsidered,1);
  assert.equal(sentenceBatch002.clipsPublished,1);
  assert.equal(sentenceBatch002.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch002.individuallyHumanListened,false);
  assert.equal(sentenceBatch002.items.length,1);
  const correctedItem=sentenceBatch002.items[0];
  const correctedId='s-'+require('node:crypto').createHash('sha256').update(correctedExample).digest('hex').slice(0,16);
  assert.equal(correctedItem.text,correctedExample);
  assert.equal(correctedItem.source,'ielts:molest');
  assert.equal(correctedItem.clip,correctedId);
  assert.equal(correctedItem.alignment,'PocketSphinx exact token sequence');
  assert.equal(correctedItem.ffmpegDecoded,true);
  const correctedBytes=fs.readFileSync(path.join(dir,'media/voice',`${correctedId}.mp3`));
  assert.equal(correctedBytes.length,correctedItem.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(correctedBytes).digest('hex'),correctedItem.sha256);
  assert.ok(cached.includes(`./media/voice/${correctedId}.mp3`));
  console.log('✓ 被审核阻止的词典例句已替换并以精确文本映射发布（未重试原文、未人工听检）');
  const sentenceBatch003=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-003');
  assert.ok(sentenceBatch003,'exact-text sentence batch 003 is recorded');
  assert.equal(sentenceBatch003.itemsConsidered,5);
  assert.equal(sentenceBatch003.clipsPublished,5);
  assert.equal(sentenceBatch003.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch003.individuallyHumanListened,false);
  assert.equal(sentenceBatch003.items.length,5);
  const batch003Texts=[
    'Creating something creative yourself is a way of improving your creativity.',
    'He is addicted to solving crossword puzzles.',
    'For example, our library stays open until eight.',
    "I've noticed that having fun doesn't interfere at all with your studies.",
    'She was fourteen when she joined the school orchestra.'
  ];
  assert.deepEqual(sentenceBatch003.items.map(item=>item.text).sort(),batch003Texts.slice().sort());
  for(const item of sentenceBatch003.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 003：5 条逐词对齐、MP3 双解码、哈希及离线映射通过（未人工听检）');
  const sentenceBatch004=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-004');
  assert.ok(sentenceBatch004,'grouped exact-text sentence batch 004 is recorded');
  assert.equal(sentenceBatch004.itemsConsidered,180);
  assert.equal(sentenceBatch004.clipsPublished,180);
  assert.equal(sentenceBatch004.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch004.individuallyHumanListened,false);
  assert.deepEqual(sentenceBatch004.sourceAudioGroups,['safe-001','safe-002','safe-003','safe-004','safe-005','safe-006','safe-007','safe-008','safe-009','safe-010']);
  assert.equal(sentenceBatch004.items.length,180);
  assert.equal(new Set(sentenceBatch004.items.map(item=>item.text)).size,180);
  for(const item of sentenceBatch004.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 004：180 条精确对齐、低能量切分、双解码、哈希及离线映射通过（未人工听检）');
  const sentenceBatch005=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-005');
  assert.ok(sentenceBatch005,'grouped exact-text sentence batch 005 is recorded');
  assert.equal(sentenceBatch005.itemsConsidered,179);
  assert.equal(sentenceBatch005.clipsPublished,179);
  assert.equal(sentenceBatch005.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch005.individuallyHumanListened,false);
  assert.deepEqual(sentenceBatch005.sourceAudioGroups,['safe-001','safe-002','safe-003','safe-004','safe-005','safe-006','safe-007','safe-008','safe-009','safe-010']);
  assert.equal(sentenceBatch005.items.length,179);
  assert.equal(new Set(sentenceBatch005.items.map(item=>item.text)).size,179);
  const batch005GroupCounts=Object.fromEntries([...new Set(sentenceBatch005.items.map(item=>item.group))].map(group=>[group,sentenceBatch005.items.filter(item=>item.group===group).length]));
  assert.equal(batch005GroupCounts['safe-001'],17);
  for(const group of sentenceBatch005.sourceAudioGroups.slice(1))assert.equal(batch005GroupCounts[group],18);
  for(const item of sentenceBatch005.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 005：179 条精确对齐、低能量切分、双解码、哈希及离线映射通过（未人工听检）');
  const sentenceBatch006=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-006');
  assert.ok(sentenceBatch006,'grouped and isolated exact-text sentence batch 006 is recorded');
  assert.equal(sentenceBatch006.itemsConsidered,58);
  assert.equal(sentenceBatch006.clipsPublished,58);
  assert.equal(sentenceBatch006.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch006.individuallyHumanListened,false);
  assert.equal(sentenceBatch006.isolatedReviewItemsPublished,7);
  assert.deepEqual(sentenceBatch006.sourceAudioGroups,['safe-011','safe-012','safe-013','isolated-017','isolated-018','isolated-020','isolated-024','isolated-032','isolated-033','isolated-042']);
  assert.equal(sentenceBatch006.items.length,58);
  assert.equal(new Set(sentenceBatch006.items.map(item=>item.text)).size,58);
  const batch006GroupCounts=Object.fromEntries([...new Set(sentenceBatch006.items.map(item=>item.group))].map(group=>[group,sentenceBatch006.items.filter(item=>item.group===group).length]));
  assert.equal(batch006GroupCounts['safe-011'],18);
  assert.equal(batch006GroupCounts['safe-012'],18);
  assert.equal(batch006GroupCounts['safe-013'],15);
  for(const group of sentenceBatch006.sourceAudioGroups.slice(3))assert.equal(batch006GroupCounts[group],1);
  for(const item of sentenceBatch006.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 006：58 条对齐、切分检查、双解码、哈希及离线映射通过（7 条隔离例句单独生成；未人工听检）');
  const sentenceBatch007=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-007');
  assert.ok(sentenceBatch007,'context-reviewed isolated exact-text sentence batch 007 is recorded');
  assert.equal(sentenceBatch007.itemsConsidered,10);
  assert.equal(sentenceBatch007.clipsPublished,10);
  assert.equal(sentenceBatch007.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch007.individuallyHumanListened,false);
  assert.equal(sentenceBatch007.isolatedReviewItemsPublished,10);
  assert.equal(sentenceBatch007.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch007.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch007.contextualReview.items.length,10);
  assert.deepEqual(sentenceBatch007.contextualReview.items.map(item=>item.group),['isolated-015','isolated-016','isolated-025','isolated-026','isolated-027','isolated-030','isolated-038','isolated-043','isolated-048','isolated-049']);
  assert.deepEqual(sentenceBatch007.sourceAudioGroups,['isolated-015','isolated-016','isolated-025','isolated-026','isolated-027','isolated-030','isolated-038','isolated-043','isolated-048','isolated-049']);
  assert.equal(sentenceBatch007.items.length,10);
  assert.equal(new Set(sentenceBatch007.items.map(item=>item.text)).size,10);
  for(const item of sentenceBatch007.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 007：10 条隔离例句单独录制、精确对齐、双解码、哈希及离线映射通过（未人工听检）');
  const sentenceBatch008=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-008');
  assert.ok(sentenceBatch008,'context-reviewed isolated exact-text sentence batch 008 is recorded');
  assert.equal(sentenceBatch008.itemsConsidered,10);
  assert.equal(sentenceBatch008.clipsPublished,10);
  assert.equal(sentenceBatch008.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch008.individuallyHumanListened,false);
  assert.equal(sentenceBatch008.isolatedReviewItemsPublished,10);
  assert.equal(sentenceBatch008.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch008.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch008.contextualReview.items.length,10);
  assert.deepEqual(sentenceBatch008.contextualReview.items.map(item=>item.group),['isolated-041','isolated-050','isolated-052','isolated-056','isolated-057','isolated-060','isolated-063','isolated-064','isolated-066','isolated-067']);
  assert.deepEqual(sentenceBatch008.sourceAudioGroups,['isolated-041','isolated-050','isolated-052','isolated-056','isolated-057','isolated-060','isolated-063','isolated-064','isolated-066','isolated-067']);
  assert.equal(sentenceBatch008.items.length,10);
  assert.equal(new Set(sentenceBatch008.items.map(item=>item.text)).size,10);
  for(const item of sentenceBatch008.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 008：10 条隔离例句单独录制、精确对齐、双解码、哈希及离线映射通过（未人工听检）');
  const sentenceBatch009=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-009');
  assert.ok(sentenceBatch009,'context-reviewed and safely revised batch 009 is recorded');
  assert.equal(sentenceBatch009.itemsConsidered,10);
  assert.equal(sentenceBatch009.clipsPublished,9);
  assert.equal(sentenceBatch009.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch009.deferredAfterGenerationFailure,1);
  assert.equal(sentenceBatch009.individuallyHumanListened,false);
  assert.equal(sentenceBatch009.isolatedReviewItemsPublished,9);
  assert.equal(sentenceBatch009.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch009.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch009.contextualReview.items.length,10);
  assert.deepEqual(sentenceBatch009.sourceAudioGroups,['isolated-019','isolated-028','isolated-036','isolated-054','isolated-058','isolated-068','isolated-069','isolated-073','isolated-079']);
  assert.deepEqual(sentenceBatch009.reviewedSourceGroups,['isolated-019','isolated-028','isolated-036','isolated-054','isolated-058','isolated-068','isolated-069','isolated-073','isolated-079','isolated-084']);
  assert.equal(sentenceBatch009.items.length,9);
  assert.equal(new Set(sentenceBatch009.items.map(item=>item.text)).size,9);
  const capillaryDeferred='Water rises through narrow capillary tubes in a plant stem.';
  assert.equal(sentenceBatch009.generationFailureReplacements.length,1);
  assert.equal(sentenceBatch009.generationFailureReplacements[0].source,'ielts:capillary');
  assert.equal(sentenceBatch009.generationFailureReplacements[0].replacementText,capillaryDeferred);
  assert.equal(sentenceBatch009.generationFailureReplacements[0].originalRetried,false);
  assert.ok(!sentenceBatch009.items.some(item=>item.text===capillaryDeferred),'batch 009 correctly records the replacement as deferred at that time');
  const sentenceBatch010=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-010');
  assert.ok(sentenceBatch010,'deferred safe replacement is completed in its own batch');
  assert.equal(sentenceBatch010.itemsConsidered,1);
  assert.equal(sentenceBatch010.clipsPublished,1);
  assert.equal(sentenceBatch010.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch010.resolvesDeferredReplacementFrom,'sentence-batch-009 / isolated-084');
  assert.equal(sentenceBatch010.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch010.contextualReview.items.length,1);
  assert.equal(sentenceBatch010.generationFailureReplacements[0].originalRetried,false);
  assert.equal(sentenceBatch010.generationFailureReplacements[0].replacementText,capillaryDeferred);
  const capillaryItem=sentenceBatch010.items[0];
  const capillaryId='s-'+require('node:crypto').createHash('sha256').update(capillaryDeferred).digest('hex').slice(0,16);
  assert.equal(capillaryItem.text,capillaryDeferred);
  assert.equal(capillaryItem.source,'ielts:capillary');
  assert.equal(capillaryItem.clip,capillaryId);
  assert.equal(recordings[capillaryDeferred],capillaryId);
  assert.equal(capillaryItem.alignment,'PocketSphinx exact token sequence');
  assert.equal(capillaryItem.ffmpegDecoded,true);
  assert.equal(capillaryItem.miniaudioDecoded,true);
  const capillaryBytes=fs.readFileSync(path.join(dir,'media/voice',`${capillaryId}.mp3`));
  assert.equal(capillaryBytes.length,capillaryItem.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(capillaryBytes).digest('hex'),capillaryItem.sha256);
  assert.ok(cached.includes(`./media/voice/${capillaryId}.mp3`));
  for(const item of sentenceBatch009.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 009：9 条精确对齐和双解码发布；安全 capillary 替代录音在批次 010 后续补齐（原句未重试；未人工听检）');
  console.log('✓ 句子补录批次 010：此前递延的 capillary 替代句独立录制、精确对齐、双解码，并发布到离线资源（未人工听检）');
  const sentenceBatch011=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-011');
  assert.ok(sentenceBatch011,'next context-reviewed sentence batch is recorded');
  assert.equal(sentenceBatch011.itemsConsidered,9);
  assert.equal(sentenceBatch011.clipsPublished,9);
  assert.equal(sentenceBatch011.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch011.individuallyHumanListened,false);
  assert.equal(sentenceBatch011.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch011.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch011.contextualReview.items.length,9);
  assert.deepEqual(sentenceBatch011.sourceAudioGroups,['isolated-next-001','isolated-next-002','isolated-next-003','isolated-next-004','isolated-next-005','isolated-next-006','isolated-next-007','isolated-next-008','isolated-next-009']);
  assert.equal(sentenceBatch011.items.length,9);
  assert.equal(new Set(sentenceBatch011.items.map(item=>item.text)).size,9);
  for(const item of sentenceBatch011.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 011：9 条逐项语境复核、精确对齐、双解码及离线资源验证通过（未人工听检）');
  const sentenceBatch012=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-012');
  assert.ok(sentenceBatch012,'next context-reviewed sentence batch is recorded');
  assert.equal(sentenceBatch012.itemsConsidered,10);
  assert.equal(sentenceBatch012.clipsPublished,10);
  assert.equal(sentenceBatch012.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch012.individuallyHumanListened,false);
  assert.equal(sentenceBatch012.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch012.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch012.contextualReview.items.length,10);
  assert.deepEqual(sentenceBatch012.sourceAudioGroups,['isolated-next-010','isolated-next-011','isolated-next-012','isolated-next-013','isolated-next-014','isolated-next-015','isolated-next-016','isolated-next-017','isolated-next-018','isolated-next-019']);
  assert.equal(sentenceBatch012.items.length,10);
  assert.equal(new Set(sentenceBatch012.items.map(item=>item.text)).size,10);
  for(const item of sentenceBatch012.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 012：10 条逐项语境复核、精确对齐、双解码及离线资源验证通过（未人工听检）');
  const sentenceBatch013=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-013');
  assert.ok(sentenceBatch013,'context-reviewed and revised example batch 013 is recorded');
  assert.equal(sentenceBatch013.itemsConsidered,10);
  assert.equal(sentenceBatch013.clipsPublished,10);
  assert.equal(sentenceBatch013.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch013.individuallyHumanListened,false);
  assert.equal(sentenceBatch013.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch013.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch013.contextualReview.items.length,10);
  assert.equal(sentenceBatch013.safeExampleRevisions.length,8);
  assert.ok(sentenceBatch013.safeExampleRevisions.every(row=>row.originalRetried===false));
  assert.deepEqual(sentenceBatch013.sourceAudioGroups,['isolated-next-020','isolated-next-021','isolated-next-022','isolated-next-023','isolated-next-024','isolated-next-025','isolated-next-026','isolated-next-027','isolated-next-028','isolated-next-029']);
  assert.equal(sentenceBatch013.items.length,10);
  assert.equal(new Set(sentenceBatch013.items.map(item=>item.text)).size,10);
  for(const item of sentenceBatch013.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  for(const revision of sentenceBatch013.safeExampleRevisions)assert.ok(!Object.hasOwn(recordings,revision.previousText),`retired wording has no stale audio alias: ${revision.source}`);
  console.log('✓ 句子补录批次 013：10 条逐项复核、8 条多词库安全例句迁移、精确对齐、双解码及离线资源验证通过（未人工听检）');
  const sentenceBatch014=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-014');
  assert.ok(sentenceBatch014,'final pending sentence batch is recorded');
  assert.equal(sentenceBatch014.itemsConsidered,7);
  assert.equal(sentenceBatch014.clipsPublished,7);
  assert.equal(sentenceBatch014.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch014.individuallyHumanListened,false);
  assert.equal(sentenceBatch014.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch014.contextualReview.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch014.contextualReview.items.length,7);
  assert.deepEqual(sentenceBatch014.sourceAudioGroups,['isolated-next-030','isolated-next-031','isolated-next-032','isolated-next-033','isolated-next-034','isolated-next-035','isolated-next-036']);
  assert.equal(sentenceBatch014.items.length,7);
  assert.equal(new Set(sentenceBatch014.items.map(item=>item.text)).size,7);
  for(const item of sentenceBatch014.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.miniaudioDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 句子补录批次 014：最后 7 条逐项语境复核、精确对齐、双解码及离线资源验证通过（未人工听检）');
  const sentenceBatch015=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-015-us-grade-examples');
  const sentenceBatch016=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-016-us-grade-examples');
  const sentenceBatch017=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-017-us-grade-examples');
  const sentenceBatch018=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-018-us-grade-examples');
  const sentenceBatch019=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-019-us-grade-examples');
  const sentenceBatch020=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-020-us-grade-examples');
  const sentenceBatch021=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-021-us-grade-examples');
  const sentenceBatch022=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-022-us-grade-examples');
  const sentenceBatch023=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-023-us-grade-examples');
  const sentenceBatch024=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-024-us-grade-examples');
  const sentenceBatch025=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-025-us-grade-examples');
  assert.ok(sentenceBatch015,'US grade exact-text sentence batch 015 is recorded');
  assert.equal(sentenceBatch015.itemsConsidered,486);
  assert.equal(sentenceBatch015.clipsPublished,454);
  assert.equal(sentenceBatch015.skippedAfterSafetyChecks,32);
  assert.equal(sentenceBatch015.unsafeBoundaries,6);
  assert.deepEqual(sentenceBatch015.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch015.generatedSourceClips,10);
  assert.equal(sentenceBatch015.decodedSourceClips,10);
  assert.equal(sentenceBatch015.individuallyHumanListened,false);
  assert.equal(sentenceBatch015.items.length,454);
  assert.equal(sentenceBatch015.skippedItems.length,32);
  assert.equal(sentenceBatch015.groupReports.length,10);
  assert.ok(sentenceBatch015.groupReports.every(group=>group.aligned));
  assert.equal(sentenceBatch015.groupReports.reduce((sum,group)=>sum+group.rows,0),486);
  assert.equal(sentenceBatch015.groupReports.reduce((sum,group)=>sum+group.published,0),454);
  assert.equal(sentenceBatch015.groupReports.reduce((sum,group)=>sum+group.skipped,0),32);
  assert.equal(new Set(sentenceBatch015.items.map(item=>item.text)).size,454);
  assert.equal(sentenceBatch015.contentSafetyReview.candidateSentencesReviewed,486);
  assert.equal(sentenceBatch015.contentSafetyReview.excludedCandidates,22);
  assert.equal(sentenceBatch015.contentSafetyReview.excludedAlreadyWithheldBySafeCut,2);
  assert.equal(sentenceBatch015.contentSafetyReview.additionalAlignedClipsWithheld,20);
  assert.equal(sentenceBatch015.contentSafetyReview.moderationBlockedPhraseMatches,0);
  assert.equal(sentenceBatch015.contentSafetyReview.excludedTextSha256.length,22);
  assert.equal(sentenceBatch015.contentSafetyReview.individualTextDecisions.length,22);
  assert.equal(sentenceBatch015.contentSafetyReview.individualTextDecisions.filter(item=>item.alreadyWithheldBySafeCut).length,2);
  assert.equal(sentenceBatch015.skippedItems.filter(item=>item.reason==='unsafe-boundary').length,12);
  assert.equal(sentenceBatch015.skippedItems.filter(item=>item.reason==='content-screen').length,20);
  assert.equal(new Set(sentenceBatch015.skippedItems.map(item=>item.textSha256)).size,32);
  assert.ok(sentenceBatch015.skippedItems.every(item=>!Object.hasOwn(item,'text')),'excluded source text is not published in the manifest');
  assert.ok(!JSON.stringify(sentenceBatch015).includes('The community works to prevent rape.'));
  const speechPolicySource=html.match(/const SPEECH_EXCLUDED_TEXTS = \[[\s\S]*?\];\s*function normalizeSpeechCheckText\(text\) \{[\s\S]*?\n      \}\s*function isSpeechExcludedText\(text\) \{[\s\S]*?\n      \}/);
  assert.ok(speechPolicySource,'content-screened examples are blocked by the app speech policy');
  const speechPolicyContext={};
  vm.runInNewContext(`${speechPolicySource[0]};globalThis.policy={texts:SPEECH_EXCLUDED_TEXTS,test:isSpeechExcludedText};`,speechPolicyContext);
  const speechExcludedTexts=Array.from(speechPolicyContext.policy.texts);
  const contentScreenExcludedTexts=speechExcludedTexts.filter(text=>text!=='men who molest young boys');
  assert.equal(contentScreenExcludedTexts.length,78);
  assert.ok(speechExcludedTexts.every(text=>speechPolicyContext.policy.test(text)));
  assert.equal(speechPolicyContext.policy.test('The hikers stayed on the trail so they would not molest the nesting birds.'),false);
  const textHash=text=>require('node:crypto').createHash('sha256').update(text).digest('hex');
  const clipId=text=>'s-'+textHash(text).slice(0,16);
  assert.equal(sentenceBatch015.contentSafetyReview.excludedTextSha256.length,22);
  assert.equal(sentenceBatch016.contentSafetyReview.excludedTextSha256.length,56);
  const allReviewedExcludedHashes=[...sentenceBatch015.contentSafetyReview.excludedTextSha256,...sentenceBatch016.contentSafetyReview.excludedTextSha256];
  const allReviewedExcludedClipIds=[...sentenceBatch015.contentSafetyReview.excludedClipIds,...sentenceBatch016.contentSafetyReview.excludedClipIds];
  assert.equal(new Set(allReviewedExcludedHashes).size,78);
  assert.deepEqual(allReviewedExcludedHashes.slice().sort(),contentScreenExcludedTexts.map(textHash).sort());
  assert.deepEqual(allReviewedExcludedClipIds.slice().sort(),contentScreenExcludedTexts.map(clipId).sort());
  for(const text of contentScreenExcludedTexts){
    assert.ok(!Object.hasOwn(recordings,text),`content-screened text must not map to an audio clip: ${text}`);
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clipId(text)}.mp3`)),`content-screened clip must not be published: ${text}`);
    assert.ok(!cached.includes(`./media/voice/${clipId(text)}.mp3`),`content-screened clip must not be cached: ${text}`);
  }
  for(const item of sentenceBatch015.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.ok(usExamples.some(word=>word.example===item.text),`published clip is not a US grade example: ${item.text}`);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  let batch015SafeCutRecoveries=0;
  for(const item of sentenceBatch015.skippedItems){
    assert.match(item.textSha256,/^[a-f0-9]{64}$/);
    assert.equal(item.clip,`s-${item.textSha256.slice(0,16)}`);
    assert.ok(usExamples.some(word=>textHash(word.example)===item.textSha256),'skipped hash must match an exact US grade example');
    assert.ok(['unsafe-boundary','content-screen'].includes(item.reason));
    const recovered=sentenceBatch016.items.find(candidate=>candidate.clip===item.clip);
    if(item.reason==='content-screen'){
      assert.ok(!recovered,'content-screened batch 015 text is never retried');
      assert.ok(!Object.values(recordings).includes(item.clip),'content-screened clip must not be mapped');
      assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${item.clip}.mp3`)),'content-screened clip must not be published');
      assert.ok(!cached.includes(`./media/voice/${item.clip}.mp3`),'content-screened clip must not be cached');
    }else if(recovered){
      batch015SafeCutRecoveries++;
      assert.equal(recovered.safe,true,'a prior unsafe boundary can only be recovered after a new independent safe cut');
      assert.equal(recovered.alignment,'PocketSphinx exact token sequence');
      assert.equal(recordings[recovered.text],item.clip);
      assert.ok(cached.includes(`./media/voice/${item.clip}.mp3`));
    }else if(sentenceBatch017.items.some(candidate=>candidate.clip===item.clip)){
      const recoveredLater=sentenceBatch017.items.find(candidate=>candidate.clip===item.clip);
      assert.equal(item.reason,'unsafe-boundary','only a prior boundary-only skip may be recovered later');
      assert.equal(recoveredLater.safe,true);
      assert.equal(recoveredLater.alignment,'PocketSphinx exact token sequence');
      assert.equal(recordings[recoveredLater.text],item.clip);
      assert.ok(cached.includes(`./media/voice/${item.clip}.mp3`));
    }else{
      assert.ok(!Object.values(recordings).includes(item.clip),'unrecovered unsafe clip must not be mapped');
      assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${item.clip}.mp3`)),'unrecovered unsafe clip must not be published');
      assert.ok(!cached.includes(`./media/voice/${item.clip}.mp3`),'unrecovered unsafe clip must not be cached');
    }
  }
  assert.equal(batch015SafeCutRecoveries,7,'only seven prior boundary-only skips were re-aligned and independently passed a new safe cut');
  assert.equal(sentenceBatch016.priorBatch015SafeCutRecovery.priorBatchId,'sentence-batch-015-us-grade-examples');
  assert.equal(sentenceBatch016.priorBatch015SafeCutRecovery.recoveredCount,batch015SafeCutRecoveries);
  assert.equal(sentenceBatch016.priorBatch015SafeCutRecovery.recoveredItems.length,batch015SafeCutRecoveries);
  console.log('✓ 例句批次 015：486 条逐词对齐，454 条通过内容筛查与安全切片并映射；22 条内容排除、6 个不安全边界均未强切（未人工听检）');
  assert.ok(sentenceBatch016,'US grade exact-text sentence batch 016 is recorded');
  assert.equal(sentenceBatch016.itemsConsidered,390);
  assert.equal(sentenceBatch016.clipsPublished,356);
  assert.equal(sentenceBatch016.skippedAfterSafetyChecks,34);
  assert.equal(sentenceBatch016.unsafeBoundaries,2);
  assert.deepEqual(sentenceBatch016.alignmentFailedGroups,[8,9]);
  assert.equal(sentenceBatch016.generatedSourceClips,10);
  assert.equal(sentenceBatch016.decodedSourceClips,10);
  assert.equal(sentenceBatch016.individuallyHumanListened,false);
  assert.equal(sentenceBatch016.items.length,356);
  assert.equal(new Set(sentenceBatch016.items.map(item=>item.text)).size,356);
  assert.equal(sentenceBatch016.groupReports.length,10);
  assert.deepEqual(sentenceBatch016.groupReports.map(group=>group.rows),[49,44,44,42,40,39,35,36,35,26]);
  assert.deepEqual(sentenceBatch016.groupReports.map(group=>group.alignedRows),[49,44,44,42,40,39,35,36,31,0]);
  assert.deepEqual(sentenceBatch016.groupReports.map(group=>group.published),[47,44,44,40,40,39,35,36,31,0]);
  assert.equal(sentenceBatch016.groupReports.reduce((sum,group)=>sum+group.rows,0),390);
  assert.equal(sentenceBatch016.groupReports.reduce((sum,group)=>sum+group.alignedRows,0),360);
  assert.equal(sentenceBatch016.groupReports.reduce((sum,group)=>sum+group.published,0),356);
  assert.equal(sentenceBatch016.groupReports.reduce((sum,group)=>sum+group.skipped,0),34);
  assert.equal(sentenceBatch016.contentSafetyReview.candidateSentencesReviewed,486);
  assert.equal(sentenceBatch016.contentSafetyReview.excludedCandidates,56);
  assert.equal(sentenceBatch016.contentSafetyReview.excludedTextSha256.length,56);
  assert.equal(sentenceBatch016.contentSafetyReview.individualTextDecisions.length,56);
  assert.equal(sentenceBatch016.contentSafetyReview.candidatesClearedForSafety,430);
  assert.equal(sentenceBatch016.contentSafetyReview.alignmentPronunciationExcludedRows,11);
  assert.equal(sentenceBatch016.contentSafetyReview.eligibleAfterReviewAndPreflight,419);
  assert.equal(sentenceBatch016.contentSafetyReview.selectedForSynthesis,390);
  assert.equal(sentenceBatch016.contentSafetyReview.heldForLater,29);
  assert.equal(sentenceBatch016.heldRows.count,29);
  assert.equal(sentenceBatch016.unsafeBoundaryDetails.length,2);
  assert.ok(sentenceBatch016.unsafeBoundaryDetails.every(boundary=>boundary.minimum20msRms>boundary.thresholdRms));
  assert.equal(sentenceBatch016.skippedItems.length,34);
  assert.equal(sentenceBatch016.skippedItems.filter(item=>item.reason==='unsafe-boundary').length,4);
  assert.equal(sentenceBatch016.skippedItems.filter(item=>item.reason==='ambiguous-source-content').length,30);
  assert.ok(sentenceBatch016.skippedItems.every(item=>!Object.hasOwn(item,'text')));
  const sourceTrack9=sentenceBatch016.sourceTrackReports.find(track=>track.index===9);
  assert.equal(sourceTrack9.exactSequenceRows,0);
  assert.equal(sourceTrack9.published,0);
  assert.equal(sourceTrack9.exactTokenSequenceMatched,false);
  for(const item of sentenceBatch016.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(item.source.startsWith('us-grade:'),true);
    assert.ok(usExamples.some(word=>word.example.trim()===item.text),`published clip is not a US grade example: ${item.text}`);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  for(const item of sentenceBatch016.skippedItems){
    assert.match(item.textSha256,/^[a-f0-9]{64}$/);
    assert.equal(item.clip,`s-${item.textSha256.slice(0,16)}`);
    assert.ok(usExamples.some(word=>require('node:crypto').createHash('sha256').update(word.example.trim()).digest('hex')===item.textSha256));
    assert.ok(['unsafe-boundary','ambiguous-source-content'].includes(item.reason));
    const recovered=sentenceBatch017.items.find(candidate=>candidate.clip===item.clip);
    if(recovered){
      assert.equal(item.reason,'unsafe-boundary','only a previously boundary-only skip can be independently recovered');
      assert.equal(recovered.safe,true);
      assert.equal(recovered.alignment,'PocketSphinx exact token sequence');
      assert.equal(recordings[recovered.text],item.clip);
      assert.ok(cached.includes(`./media/voice/${item.clip}.mp3`));
    }else{
      assert.ok(!Object.values(recordings).includes(item.clip));
      assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${item.clip}.mp3`)));
      assert.ok(!cached.includes(`./media/voice/${item.clip}.mp3`));
    }
  }
  console.log('✓ 例句批次 016：390 条先筛查；356 条通过精确对齐、安静切点和解码发布；56 条内容排除与 34 条不安全/歧义行均未发布（未人工听检）');
  assert.ok(sentenceBatch017,'US grade exact-text sentence batch 017 is recorded');
  assert.equal(sentenceBatch017.itemsConsidered,82);
  assert.equal(sentenceBatch017.eligibleRows,82);
  assert.equal(sentenceBatch017.clipsPublished,74);
  assert.equal(sentenceBatch017.skippedAfterSafetyChecks,8);
  assert.equal(sentenceBatch017.unsafeBoundaries,4);
  assert.deepEqual(sentenceBatch017.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch017.generatedSourceClips,9);
  assert.equal(sentenceBatch017.decodedSourceClips,10);
  assert.deepEqual(sentenceBatch017.reusedPreviouslyGeneratedSourceTrackIndices,[0]);
  assert.equal(sentenceBatch017.individuallyHumanListened,false);
  assert.equal(sentenceBatch017.items.length,74);
  assert.equal(new Set(sentenceBatch017.items.map(item=>item.text)).size,74);
  assert.equal(sentenceBatch017.groupReports.length,10);
  assert.deepEqual(sentenceBatch017.groupReports.map(group=>group.rows),[1,1,10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch017.groupReports.map(group=>group.alignedRows),[1,1,10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch017.groupReports.map(group=>group.published),[1,1,10,10,8,8,10,6,10,10]);
  assert.deepEqual(sentenceBatch017.groupReports.map(group=>group.skipped),[0,0,0,0,2,2,0,4,0,0]);
  assert.deepEqual(sentenceBatch017.groupReports.map(group=>group.unsafeBoundaries),[0,0,0,0,1,1,0,2,0,0]);
  assert.equal(sentenceBatch017.groupReports.reduce((sum,group)=>sum+group.rows,0),82);
  assert.equal(sentenceBatch017.groupReports.reduce((sum,group)=>sum+group.alignedRows,0),82);
  assert.equal(sentenceBatch017.groupReports.reduce((sum,group)=>sum+group.published,0),74);
  assert.equal(sentenceBatch017.groupReports.reduce((sum,group)=>sum+group.skipped,0),8);
  assert.equal(sentenceBatch017.sourceTrackReports.length,10);
  assert.ok(sentenceBatch017.sourceTrackReports.every(track=>track.exactTokenSequenceMatched&&track.decoded));
  assert.equal(sentenceBatch017.sourceTrackReports.filter(track=>track.sourceOrigin==='generated-this-batch').length,9);
  assert.equal(sentenceBatch017.sourceTrackReports.filter(track=>track.sourceOrigin==='previously-generated-probe-reused').length,1);
  assert.equal(sentenceBatch017.contentSafetyReview.candidateSentencesReviewed,82);
  assert.equal(sentenceBatch017.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch017.contentSafetyReview.recoveredPreviouslyScreenedSafeCutSkips,2);
  assert.equal(sentenceBatch017.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch017.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch017.contentSafetyReview.excludedTextSha256.length,0);
  assert.equal(sentenceBatch017.contentSafetyReview.individualTextDecisions.length,82);
  assert.ok(sentenceBatch017.contentSafetyReview.individualTextDecisions.every(item=>item.decision==='cleared'));
  assert.equal(sentenceBatch017.priorBatch016SafeCutRecovery.priorBatchId,'sentence-batch-016-us-grade-examples');
  assert.equal(sentenceBatch017.priorBatch016SafeCutRecovery.recoveredCount,2);
  assert.equal(sentenceBatch017.priorBatch016SafeCutRecovery.recoveredItems.length,2);
  assert.match(sentenceBatch017.priorBatch016SafeCutRecovery.method,/as its own voice-00\/en-US utterance/);
  const prior016UnsafeClips=new Set(sentenceBatch016.skippedItems.filter(item=>item.reason==='unsafe-boundary').map(item=>item.clip));
  assert.deepEqual(sentenceBatch017.priorBatch016SafeCutRecovery.recoveredItems.map(item=>item.clip).sort(),['s-c47a364a8572f72a','s-d16c9f9f7e66bbaf'].sort());
  for(const item of sentenceBatch017.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex').slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(item.source.startsWith('us-grade:'),true);
    assert.ok(usExamples.some(word=>word.example.trim()===item.text),`published clip is not a US grade example: ${item.text}`);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.ok(!allReviewedExcludedHashes.includes(require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex')),'protected content-screened text is never retried');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  const sentenceBatch017SkippedClips=new Set();
  for(const item of sentenceBatch017.skippedItems){
    assert.match(item.textSha256,/^[a-f0-9]{64}$/);
    assert.equal(item.clip,`s-${item.textSha256.slice(0,16)}`);
    assert.equal(item.reason,'unsafe-boundary');
    assert.ok(usExamples.some(word=>require('node:crypto').createHash('sha256').update(word.example.trim()).digest('hex')===item.textSha256));
    assert.ok(!Object.values(recordings).includes(item.clip));
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${item.clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${item.clip}.mp3`));
    sentenceBatch017SkippedClips.add(item.clip);
  }
  assert.ok(sentenceBatch017.skippedItems.every(item=>!Object.hasOwn(item,'text')),'skipped source sentences stay withheld from the release manifest');
  assert.equal(sentenceBatch017.unsafeBoundaryDetails.length,4);
  for(const boundary of sentenceBatch017.unsafeBoundaryDetails){
    assert.ok(boundary.minimum20msRms>boundary.thresholdRms);
    assert.equal(boundary.thresholdRms,160);
    assert.ok(sentenceBatch017SkippedClips.has(boundary.leftClip));
    assert.ok(sentenceBatch017SkippedClips.has(boundary.rightClip));
  }
  for(const item of sentenceBatch017.priorBatch016SafeCutRecovery.recoveredItems){
    assert.ok(prior016UnsafeClips.has(item.clip),'only prior batch-016 boundary-only skips are retried');
    assert.ok(!allReviewedExcludedHashes.includes(item.textSha256),'a protected content exclusion is never recovered');
  }
  console.log('✓ 例句批次 017：82 条精确对齐，74 条解码并发布；4 个不安全切点关联的 8 条保留跳过；恢复 2 条旧边界暂缓句；未人工听检');
  assert.ok(sentenceBatch018,'US grade exact-text sentence batch 018 is recorded');
  assert.equal(sentenceBatch018.itemsConsidered,80);
  assert.equal(sentenceBatch018.eligibleRows,80);
  assert.equal(sentenceBatch018.clipsPublished,80);
  assert.equal(sentenceBatch018.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch018.unsafeBoundaries,1,'one source boundary above threshold is explicitly rejected, not forced');
  assert.deepEqual(sentenceBatch018.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch018.generatedSourceClips,10);
  assert.equal(sentenceBatch018.decodedSourceClips,10);
  assert.equal(sentenceBatch018.individuallyHumanListened,false);
  assert.equal(sentenceBatch018.items.length,80);
  assert.equal(new Set(sentenceBatch018.items.map(item=>item.text)).size,80);
  assert.equal(sentenceBatch018.groupReports.length,8);
  assert.deepEqual(sentenceBatch018.groupReports.map(group=>group.rows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch018.groupReports.map(group=>group.alignedRows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch018.groupReports.map(group=>group.published),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch018.groupReports.map(group=>group.skipped),[0,0,0,0,0,0,0,0]);
  assert.deepEqual(sentenceBatch018.groupReports.map(group=>group.unsafeBoundaries),[0,0,0,0,0,0,1,0]);
  assert.equal(sentenceBatch018.groupReports.reduce((sum,group)=>sum+group.rows,0),80);
  assert.equal(sentenceBatch018.groupReports.reduce((sum,group)=>sum+group.alignedRows,0),80);
  assert.equal(sentenceBatch018.groupReports.reduce((sum,group)=>sum+group.published,0),80);
  assert.equal(sentenceBatch018.groupReports.reduce((sum,group)=>sum+group.skipped,0),0);
  assert.ok(sentenceBatch018.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch018.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch018.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8,9]);
  assert.ok(sentenceBatch018.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched));
  assert.equal(sentenceBatch018.sourceTrackReports.reduce((sum,track)=>sum+track.published,0),80);
  const batch018ProblemTrack=sentenceBatch018.sourceTrackReports.find(track=>track.index===6);
  assert.equal(batch018ProblemTrack.unsafeBoundaries,1);
  assert.equal(batch018ProblemTrack.safeCutsVerified,false);
  const rejectedBatch018Boundary=batch018ProblemTrack.boundaryAudit.find(boundary=>!boundary.safe);
  assert.equal(rejectedBatch018Boundary.boundaryAfterRow,4);
  assert.ok(rejectedBatch018Boundary.minimum20msRms>rejectedBatch018Boundary.thresholdRms);
  assert.equal(rejectedBatch018Boundary.thresholdRms,160);
  assert.match(batch018ProblemTrack.unsafeBoundaryDisposition,/independently synthesized/);
  const isolatedBatch018Tracks=sentenceBatch018.sourceTrackReports.filter(track=>track.sourceRole==='independent-recovery-utterance');
  assert.deepEqual(isolatedBatch018Tracks.map(track=>track.index),[8,9]);
  assert.ok(isolatedBatch018Tracks.every(track=>track.safeCutsVerified&&track.published===1));
  const batch018UnsafeDetail=sentenceBatch018.unsafeBoundaryDetails[0];
  assert.equal(sentenceBatch018.unsafeBoundaryDetails.length,1);
  assert.equal(batch018UnsafeDetail.group,6);
  assert.equal(batch018UnsafeDetail.boundaryAfterRow,4);
  assert.ok(batch018UnsafeDetail.minimum20msRms>batch018UnsafeDetail.thresholdRms);
  assert.equal(batch018UnsafeDetail.thresholdRms,160);
  assert.match(batch018UnsafeDetail.resolution,/no forced cut/);
  assert.equal(sentenceBatch018.skippedItems.length,0);
  assert.equal(sentenceBatch018.heldRows.count,0);
  assert.equal(sentenceBatch018.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch018.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch018.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch018.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch018.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch018.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch018.contentSafetyReview.excludedTextSha256.length,0);
  assert.equal(sentenceBatch018.contentSafetyReview.individualTextDecisions.length,80);
  assert.ok(sentenceBatch018.contentSafetyReview.individualTextDecisions.every(item=>item.decision==='cleared'));
  const batch018PriorSkipHashes=new Set([...sentenceBatch015.skippedItems,...sentenceBatch016.skippedItems,...sentenceBatch017.skippedItems].map(item=>item.textSha256));
  const batch018PriorHeldHashes=new Set(sentenceBatch016.heldRows.items.map(item=>item.textSha256));
  for(const item of sentenceBatch018.items){
    const id='s-'+require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex').slice(0,16);
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(item.source.startsWith('us-grade:'),true);
    assert.ok(usExamples.some(word=>word.example.trim()===item.text),`published clip is not a US grade example: ${item.text}`);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.ok(!allReviewedExcludedHashes.includes(hash),'protected content-screened text is never retried');
    assert.ok(!batch018PriorSkipHashes.has(hash),'historically skipped unsafe/ambiguous text is not retried');
    assert.ok(!batch018PriorHeldHashes.has(hash),'historically held text is not re-queued');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  assert.deepEqual(sentenceBatch018.items.filter(item=>item.group===6&&item.sourceTrack>=8).map(item=>item.sourceTrack).sort(),[8,9]);
  console.log('✓ 例句批次 018：80 条精确对齐并发布；1 个 RMS 超限边界未强切、两句独立重录；历史跳过/暂缓与内容排除均未重试（未人工听检）');
  assert.ok(sentenceBatch019,'US grade exact-text sentence batch 019 is recorded');
  assert.equal(sentenceBatch019.itemsConsidered,80);
  assert.equal(sentenceBatch019.eligibleRows,80);
  assert.equal(sentenceBatch019.clipsPublished,80);
  assert.equal(sentenceBatch019.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch019.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch019.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch019.generatedSourceClips,10);
  assert.equal(sentenceBatch019.decodedSourceClips,10);
  assert.equal(sentenceBatch019.individuallyHumanListened,false);
  assert.equal(sentenceBatch019.items.length,80);
  assert.equal(new Set(sentenceBatch019.items.map(item=>item.text)).size,80);
  assert.equal(sentenceBatch019.groupReports.length,8);
  assert.deepEqual(sentenceBatch019.groupReports.map(group=>group.rows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch019.groupReports.map(group=>group.alignedRows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch019.groupReports.map(group=>group.published),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch019.groupReports.map(group=>group.skipped),[0,0,0,0,0,0,0,0]);
  assert.deepEqual(sentenceBatch019.groupReports.map(group=>group.unsafeBoundaries),[0,0,0,0,0,0,0,0]);
  assert.ok(sentenceBatch019.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch019.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch019.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8,9]);
  assert.ok(sentenceBatch019.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch019.sourceTrackReports.reduce((sum,track)=>sum+track.published,0),80);
  assert.equal(sentenceBatch019.sourceAudioGroups.length,10);
  assert.deepEqual(sentenceBatch019.unsafeBoundaryDetails,[]);
  const batch019Group1Track=sentenceBatch019.sourceTrackReports.find(track=>track.index===1);
  assert.equal(batch019Group1Track.published,8);
  const batch019NearBoundary=batch019Group1Track.boundaryAudit.find(boundary=>boundary.boundaryAfterRow===9);
  assert.ok(batch019NearBoundary.minimum20msRms<batch019NearBoundary.thresholdRms);
  assert.equal(batch019NearBoundary.thresholdRms,160);
  assert.equal(batch019NearBoundary.safe,true);
  assert.equal(batch019NearBoundary.usedForPublishedCut,false,'a near-threshold but technically safe boundary is conservatively avoided');
  const isolatedBatch019Tracks=sentenceBatch019.sourceTrackReports.filter(track=>track.sourceRole==='independent-recovery-utterance');
  assert.deepEqual(isolatedBatch019Tracks.map(track=>track.index),[8,9]);
  assert.ok(isolatedBatch019Tracks.every(track=>track.safeCutsVerified&&track.published===1));
  assert.deepEqual(sentenceBatch019.items.filter(item=>item.sourcePart==='independently synthesized').map(item=>item.sourceTrack),[8,9]);
  assert.equal(sentenceBatch019.skippedItems.length,0);
  assert.equal(sentenceBatch019.heldRows.count,0);
  assert.equal(sentenceBatch019.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch019.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch019.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch019.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch019.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch019.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch019.contentSafetyReview.excludedTextSha256.length,0);
  assert.equal(sentenceBatch019.contentSafetyReview.individualTextDecisions.length,80);
  assert.ok(sentenceBatch019.contentSafetyReview.individualTextDecisions.every(item=>item.decision==='cleared'));
  const previousUSGradeBatches=[sentenceBatch015,sentenceBatch016,sentenceBatch017,sentenceBatch018];
  const batch019PriorSkipHashes=new Set(previousUSGradeBatches.flatMap(batch=>batch.skippedItems||[]).map(item=>item.textSha256));
  const batch019PriorHeldHashes=new Set(previousUSGradeBatches.flatMap(batch=>batch.heldRows?.items||[]).map(item=>item.textSha256));
  for(const item of sentenceBatch019.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(item.source.startsWith('us-grade:'),true);
    assert.ok(usExamples.some(word=>word.example.trim()===item.text),`published clip is not a US grade example: ${item.text}`);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.ok(!allReviewedExcludedHashes.includes(hash),'protected content-screened text is never retried');
    assert.ok(!batch019PriorSkipHashes.has(hash),'historically skipped unsafe/ambiguous text is not retried');
    assert.ok(!batch019PriorHeldHashes.has(hash),'historically held text is not re-queued');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 019：80 条精确对齐并发布；历史排除/跳过/暂缓均未重试，近阈值切点保守地由相邻两句独立录制（未人工听检）');
  assert.ok(sentenceBatch020,'US grade exact-text sentence batch 020 is recorded');
  assert.equal(sentenceBatch020.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch020.voice_id,'voice-00');
  assert.equal(sentenceBatch020.language,'en-US');
  assert.equal(sentenceBatch020.itemsConsidered,80);
  assert.equal(sentenceBatch020.eligibleRows,80);
  assert.equal(sentenceBatch020.clipsPublished,80);
  assert.equal(sentenceBatch020.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch020.unsafeBoundaries,1,'the over-threshold join is recorded as rejected, not forced');
  assert.deepEqual(sentenceBatch020.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch020.generatedSourceClips,10);
  assert.equal(sentenceBatch020.decodedSourceClips,10);
  assert.equal(sentenceBatch020.individuallyHumanListened,false);
  assert.equal(sentenceBatch020.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch020.items.length,80);
  assert.equal(new Set(sentenceBatch020.items.map(item=>item.text)).size,80);
  assert.equal(sentenceBatch020.groupReports.length,8);
  assert.deepEqual(sentenceBatch020.groupReports.map(group=>group.rows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch020.groupReports.map(group=>group.alignedRows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch020.groupReports.map(group=>group.published),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch020.groupReports.map(group=>group.skipped),[0,0,0,0,0,0,0,0]);
  assert.deepEqual(sentenceBatch020.groupReports.map(group=>group.unsafeBoundaries),[0,0,0,0,0,0,0,1]);
  assert.ok(sentenceBatch020.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch020.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch020.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8,9]);
  assert.ok(sentenceBatch020.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched));
  assert.equal(sentenceBatch020.sourceTrackReports.reduce((sum,track)=>sum+track.published,0),80);
  assert.equal(sentenceBatch020.sourceAudioGroups.length,10);
  assert.deepEqual(sentenceBatch020.sourceTrackReports.slice(0,8).map(track=>track.sourceRole),Array(8).fill('full-group-source'));
  const batch020ProblemTrack=sentenceBatch020.sourceTrackReports.find(track=>track.index===7);
  assert.equal(batch020ProblemTrack.unsafeBoundaries,1);
  assert.equal(batch020ProblemTrack.published,8);
  assert.equal(batch020ProblemTrack.safeCutsVerified,true,'the rejected join does not invalidate the separately verified tail cuts');
  const batch020RejectedBoundary=batch020ProblemTrack.boundaryAudit.find(boundary=>boundary.boundaryAfterRow===1);
  assert.ok(batch020RejectedBoundary.minimum20msRms>batch020RejectedBoundary.thresholdRms);
  assert.equal(batch020RejectedBoundary.minimum20msRms,198.43460824664632);
  assert.equal(batch020RejectedBoundary.thresholdRms,160);
  assert.equal(batch020RejectedBoundary.safe,false);
  assert.equal(batch020RejectedBoundary.usedForPublishedCut,false);
  const isolatedBatch020Tracks=sentenceBatch020.sourceTrackReports.filter(track=>track.sourceRole==='independent-recovery-utterance');
  assert.deepEqual(isolatedBatch020Tracks.map(track=>track.index),[8,9]);
  assert.ok(isolatedBatch020Tracks.every(track=>track.safeCutsVerified&&track.published===1));
  assert.deepEqual(sentenceBatch020.items.filter(item=>item.sourcePart==='independently synthesized').map(item=>item.sourceTrack),[8,9]);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails.length,1);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails[0].group,7);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails[0].boundaryAfterRow,1);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails[0].safe,false);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails[0].usedForPublishedCut,false);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails[0].leftClip,sentenceBatch020.items.find(item=>item.group===7&&item.index===0).clip);
  assert.equal(sentenceBatch020.unsafeBoundaryDetails[0].rightClip,sentenceBatch020.items.find(item=>item.group===7&&item.index===1).clip);
  assert.match(sentenceBatch020.unsafeBoundaryDetails[0].resolution,/generated as independent/);
  assert.equal(sentenceBatch020.skippedItems.length,0);
  assert.equal(sentenceBatch020.heldRows.count,0);
  assert.equal(sentenceBatch020.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch020.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch020.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch020.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch020.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch020.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch020.contentSafetyReview.excludedTextSha256.length,0);
  assert.equal(sentenceBatch020.contentSafetyReview.individualTextDecisions.length,80);
  assert.ok(sentenceBatch020.contentSafetyReview.individualTextDecisions.every(item=>item.decision==='cleared'));
  assert.equal(sentenceBatch020.selectionAudit.strictAutomaticallyFilteredCandidatePool,222);
  assert.equal(sentenceBatch020.selectionAudit.selectedForRecording,80);
  assert.equal(sentenceBatch020.selectionAudit.selectedSentencesIndividuallyReviewed,80);
  assert.equal(sentenceBatch020.selectionAudit.selectedWordIds.length,80);
  assert.equal(sentenceBatch020.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch020.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(sentenceBatch020.selectionAudit.priorContentExcludedHashesSelected,0);
  assert.equal(sentenceBatch020.selectionAudit.priorSkippedHashesSelected,0);
  assert.equal(sentenceBatch020.selectionAudit.priorHeldHashesSelected,0);
  assert.equal(sentenceBatch020.audioVerification.individualFilesFfmpegDecoded,80);
  assert.equal(sentenceBatch020.audioVerification.pocketsphinxExactWordOrderAligned,80);
  assert.equal(sentenceBatch020.audioVerification.uniqueFileSha256,80);
  assert.equal(sentenceBatch020.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch020.audioVerification.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch020.audioVerification.sourceCutBoundariesCheckedUsing20msRms,72);
  assert.equal(sentenceBatch020.audioVerification.rejectedUnsafeBoundaries,1);
  assert.equal(sentenceBatch020.audioVerification.usedCutBoundariesVerifiedRmsAtMost,160);
  const previousUSGradeBatches020=[sentenceBatch015,sentenceBatch016,sentenceBatch017,sentenceBatch018,sentenceBatch019];
  const batch020PriorSkipHashes=new Set(previousUSGradeBatches020.flatMap(batch=>batch.skippedItems||[]).map(item=>item.textSha256));
  const batch020PriorHeldHashes=new Set(previousUSGradeBatches020.flatMap(batch=>batch.heldRows?.items||[]).map(item=>item.textSha256));
  const batch020PriorExcludedHashes=new Set(previousUSGradeBatches020.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  for(const item of sentenceBatch020.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-020 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.ok(!allReviewedExcludedHashes.includes(hash),'protected content-screened text is never retried');
    assert.ok(!batch020PriorExcludedHashes.has(hash),'historical content exclusions are not retried');
    assert.ok(!batch020PriorSkipHashes.has(hash),'historically skipped unsafe/ambiguous text is not retried');
    assert.ok(!batch020PriorHeldHashes.has(hash),'historically held text is not re-queued');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  assert.equal(sentenceBatch020.audioVerification.sourceTracksFfmpegDecoded,10);
  console.log('✓ 例句批次 020：80 条逐项内容复核、精确对齐并纳入离线资源；1 个超限切点未强切、相邻句独立生成；历史排除/跳过/暂缓项未重试；未逐条人工听检');
  assert.ok(sentenceBatch021,'US grade exact-text sentence batch 021 is recorded');
  assert.equal(sentenceBatch021.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch021.voice_id,'voice-00');
  assert.equal(sentenceBatch021.language,'en-US');
  assert.equal(sentenceBatch021.itemsConsidered,80);
  assert.equal(sentenceBatch021.eligibleRows,80);
  assert.equal(sentenceBatch021.clipsPublished,80);
  assert.equal(sentenceBatch021.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch021.unsafeBoundaries,4,'all four over-threshold original joins must remain rejected');
  assert.deepEqual(sentenceBatch021.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch021.generatedSourceClips,9);
  assert.equal(sentenceBatch021.decodedSourceClips,9);
  assert.equal(sentenceBatch021.individuallyHumanListened,false);
  assert.equal(sentenceBatch021.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch021.items.length,80);
  assert.equal(new Set(sentenceBatch021.items.map(item=>item.text)).size,80);
  assert.equal(new Set(sentenceBatch021.items.map(item=>item.clip)).size,80);
  assert.equal(sentenceBatch021.groupReports.length,8);
  assert.deepEqual(sentenceBatch021.groupReports.map(group=>group.rows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch021.groupReports.map(group=>group.alignedRows),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch021.groupReports.map(group=>group.published),[10,10,10,10,10,10,10,10]);
  assert.deepEqual(sentenceBatch021.groupReports.map(group=>group.skipped),[0,0,0,0,0,0,0,0]);
  assert.deepEqual(sentenceBatch021.groupReports.map(group=>group.unsafeBoundaries),[0,2,0,1,0,0,0,1]);
  assert.ok(sentenceBatch021.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch021.sourceTrackReports.length,9);
  assert.deepEqual(sentenceBatch021.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8]);
  assert.ok(sentenceBatch021.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch021.sourceTrackReports.reduce((sum,track)=>sum+track.published,0),80);
  assert.equal(sentenceBatch021.sourceAudioGroups.length,9);
  assert.deepEqual(sentenceBatch021.sourceTrackReports.slice(0,8).map(track=>track.sourceRole),Array(8).fill('full-group-source'));
  const batch021RecoveryTrack=sentenceBatch021.sourceTrackReports[8];
  assert.equal(batch021RecoveryTrack.sourceRole,'regrouped-recovery-source');
  assert.equal(batch021RecoveryTrack.published,8);
  assert.equal(batch021RecoveryTrack.recoveredRows.length,8);
  assert.equal(batch021RecoveryTrack.boundaryAudit.length,7);
  assert.ok(batch021RecoveryTrack.boundaryAudit.every(boundary=>boundary.safe&&boundary.minimum20msRms<=160));
  const batch021OriginalUnsafeBoundaries=sentenceBatch021.sourceTrackReports.slice(0,8).flatMap(track=>track.boundaryAudit).filter(boundary=>!boundary.safe);
  assert.equal(batch021OriginalUnsafeBoundaries.length,4);
  assert.ok(batch021OriginalUnsafeBoundaries.every(boundary=>boundary.minimum20msRms>boundary.thresholdRms&&!boundary.usedForPublishedCut));
  assert.equal(sentenceBatch021.unsafeBoundaryDetails.length,4);
  for(const boundary of sentenceBatch021.unsafeBoundaryDetails){
    assert.equal(boundary.safe,false);
    assert.equal(boundary.usedForPublishedCut,false);
    assert.ok(boundary.minimum20msRms>boundary.thresholdRms);
    assert.equal(boundary.recoverySourceTrack,8);
    assert.match(boundary.resolution,/regrouped voice-00\/en-US recovery track/);
    const left=sentenceBatch021.items.find(item=>item.group===boundary.group&&item.index===boundary.boundaryAfterRow-1);
    const right=sentenceBatch021.items.find(item=>item.group===boundary.group&&item.index===boundary.boundaryAfterRow);
    assert.equal(boundary.leftClip,left.clip);
    assert.equal(boundary.rightClip,right.clip);
  }
  const batch021RecoveredItems=sentenceBatch021.items.filter(item=>item.sourceTrack===8);
  assert.equal(batch021RecoveredItems.length,8);
  assert.ok(batch021RecoveredItems.every(item=>item.sourcePart==='regrouped-recovery'));
  assert.deepEqual(batch021RecoveredItems.map(item=>[item.group,item.index]),[[1,2],[1,3],[1,6],[1,7],[3,6],[3,7],[7,6],[7,7]]);
  assert.equal(sentenceBatch021.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch021.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch021.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch021.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch021.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch021.contentSafetyReview.priorHeldRowsRetried,0);
  assert.deepEqual(sentenceBatch021.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch021.contentSafetyReview.individualTextDecisions.length,80);
  assert.ok(sentenceBatch021.contentSafetyReview.individualTextDecisions.every(item=>item.decision==='cleared'));
  assert.equal(sentenceBatch021.selectionAudit.strictAutomaticallyFilteredCandidatePool,222);
  assert.equal(sentenceBatch021.selectionAudit.previousBatch020SelectionsRemoved,80);
  assert.equal(sentenceBatch021.selectionAudit.remainingStrictFilteredCandidatePool,142);
  assert.equal(sentenceBatch021.selectionAudit.selectedForRecording,80);
  assert.equal(sentenceBatch021.selectionAudit.selectedSentencesIndividuallyReviewed,80);
  assert.equal(sentenceBatch021.selectionAudit.selectedWordIds.length,80);
  assert.equal(sentenceBatch021.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch021.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(sentenceBatch021.selectionAudit.protectedHistoricalContentExclusionHashesChecked,78);
  assert.equal(sentenceBatch021.selectionAudit.protectedHistoricalSkippedHashesChecked,72);
  assert.equal(sentenceBatch021.selectionAudit.protectedHistoricalHeldHashesChecked,29);
  assert.equal(sentenceBatch021.selectionAudit.priorContentExcludedHashesSelected,0);
  assert.equal(sentenceBatch021.selectionAudit.priorSkippedHashesSelected,0);
  assert.equal(sentenceBatch021.selectionAudit.priorHeldHashesSelected,0);
  assert.equal(sentenceBatch021.audioVerification.individualFilesFfmpegDecoded,80);
  assert.equal(sentenceBatch021.audioVerification.pocketsphinxExactWordOrderAligned,80);
  assert.equal(sentenceBatch021.audioVerification.uniqueFileSha256,80);
  assert.equal(sentenceBatch021.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch021.audioVerification.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch021.audioVerification.sourceCutBoundariesCheckedUsing20msRms,79);
  assert.equal(sentenceBatch021.audioVerification.originalOverThresholdBoundariesRejected,4);
  assert.equal(sentenceBatch021.audioVerification.recoveryTrackBoundariesCheckedUsing20msRms,7);
  assert.equal(sentenceBatch021.audioVerification.cutTaskInternalBoundariesChecked,67);
  assert.equal(sentenceBatch021.audioVerification.cutTaskInternalBoundariesVerifiedRmsAtMost,160);
  assert.equal(sentenceBatch021.audioVerification.usedSourceCutBoundariesVerifiedRmsAtMost,160);
  assert.equal(sentenceBatch021.audioVerification.sourceTracksFfmpegDecoded,9);
  assert.equal(sentenceBatch021.audioVerification.exactSourceTrackWordOrderMatched,9);
  const batch021PreviousHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch021.id);
  const batch021PriorExcludedHashes=new Set(batch021PreviousHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch021PriorSkipHashes=new Set(batch021PreviousHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch021PriorHeldHashes=new Set(batch021PreviousHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch021ReviewHashes=new Set(sentenceBatch021.contentSafetyReview.individualTextDecisions.map(item=>item.textSha256));
  assert.equal(batch021ReviewHashes.size,80);
  for(const item of sentenceBatch021.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-021 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.ok(batch021ReviewHashes.has(hash),'each selected exact source sentence has a content-review decision');
    assert.ok(!batch021PriorExcludedHashes.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch021PriorSkipHashes.has(hash),'historically skipped unsafe/ambiguous text is never retried');
    assert.ok(!batch021PriorHeldHashes.has(hash),'historically held text is never re-queued');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 021：80 条已加入精确映射与离线清单；4 个原轨超限切点均被拒绝，8 句经恢复轨安全分段；保护项未重试；自动验证未冒充人工听检');
  assert.ok(sentenceBatch022,'US grade exact-text sentence batch 022 is recorded');
  assert.equal(sentenceBatch022.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch022.voice_id,'voice-00');
  assert.equal(sentenceBatch022.language,'en-US');
  assert.equal(sentenceBatch022.itemsConsidered,80);
  assert.equal(sentenceBatch022.eligibleRows,80);
  assert.equal(sentenceBatch022.clipsPublished,80);
  assert.equal(sentenceBatch022.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch022.unsafeBoundaries,1);
  assert.deepEqual(sentenceBatch022.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch022.generatedSourceClips,9);
  assert.equal(sentenceBatch022.decodedSourceClips,9);
  assert.equal(sentenceBatch022.individuallyHumanListened,false);
  assert.equal(sentenceBatch022.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch022.items.length,80);
  assert.equal(new Set(sentenceBatch022.items.map(item=>item.text)).size,80);
  assert.equal(new Set(sentenceBatch022.items.map(item=>item.clip)).size,80);
  assert.equal(sentenceBatch022.groupReports.length,8);
  assert.deepEqual(sentenceBatch022.groupReports.map(group=>group.expectedRows),Array(8).fill(10));
  assert.deepEqual(sentenceBatch022.groupReports.map(group=>group.published),Array(8).fill(10));
  assert.deepEqual(sentenceBatch022.groupReports.map(group=>group.skipped),Array(8).fill(0));
  assert.ok(sentenceBatch022.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch022.sourceTrackReports.length,9);
  assert.deepEqual(sentenceBatch022.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8]);
  assert.ok(sentenceBatch022.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.deepEqual(sentenceBatch022.sourceTrackReports.map(track=>track.published),[10,10,10,10,10,8,10,10,2]);
  assert.equal(sentenceBatch022.sourceAudioGroups.length,9);
  const batch022RecoveryTrack=sentenceBatch022.sourceTrackReports[8];
  assert.equal(batch022RecoveryTrack.sourceRole,'regrouped-recovery-source');
  assert.equal(batch022RecoveryTrack.published,2);
  assert.equal(batch022RecoveryTrack.recoveredRows.length,2);
  assert.equal(batch022RecoveryTrack.boundaryAudit.length,1);
  assert.ok(batch022RecoveryTrack.boundaryAudit.every(boundary=>boundary.safe&&boundary.minimum20msRms<=160));
  const batch022OriginalUnsafe=sentenceBatch022.sourceTrackReports.slice(0,8).flatMap(track=>track.boundaryAudit).filter(boundary=>!boundary.safe);
  assert.equal(batch022OriginalUnsafe.length,1);
  assert.ok(batch022OriginalUnsafe.every(boundary=>boundary.minimum20msRms>boundary.thresholdRms&&!boundary.usedForPublishedCut));
  assert.equal(sentenceBatch022.unsafeBoundaryDetails.length,1);
  const batch022RecoveredItems=sentenceBatch022.items.filter(item=>item.sourceTrack===8);
  assert.equal(batch022RecoveredItems.length,2);
  assert.ok(batch022RecoveredItems.every(item=>item.sourcePart==='regrouped-recovery'));
  assert.deepEqual(batch022RecoveredItems.map(item=>[item.group,item.index]),[[5,3],[5,4]]);
  assert.equal(sentenceBatch022.contentSafetyReview.candidateSentencesReviewed,113);
  assert.equal(sentenceBatch022.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch022.contentSafetyReview.previousCandidatesCleared,29);
  assert.equal(sentenceBatch022.contentSafetyReview.previousCandidatesDeferredForQualityOrTone,33);
  assert.equal(sentenceBatch022.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch022.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch022.contentSafetyReview.individualTextDecisions.length,113);
  const batch022ReviewById=new Map(sentenceBatch022.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch022ReviewById.size,113);
  assert.ok(sentenceBatch022.items.every(item=>batch022ReviewById.get(item.source.slice('us-grade:'.length))?.decision==='cleared'));
  assert.equal(sentenceBatch022.selectionAudit.oldCandidatePoolReviewed,62);
  assert.equal(sentenceBatch022.selectionAudit.oldCandidatesSelectedAfterContentReview,29);
  assert.equal(sentenceBatch022.selectionAudit.oldCandidatesDeferred,33);
  assert.equal(sentenceBatch022.selectionAudit.additionalExactPendingRowsSelected,51);
  assert.equal(sentenceBatch022.selectionAudit.selectedForRecording,80);
  assert.equal(sentenceBatch022.selectionAudit.selectedWordIds.length,80);
  assert.equal(sentenceBatch022.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch022.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(sentenceBatch022.selectionAudit.protectedHistoricalContentExclusionHashesChecked,78);
  assert.equal(sentenceBatch022.selectionAudit.protectedHistoricalSkippedHashesChecked,72);
  assert.equal(sentenceBatch022.selectionAudit.protectedHistoricalHeldHashesChecked,29);
  assert.equal(sentenceBatch022.selectionAudit.priorContentExcludedHashesSelected,0);
  assert.equal(sentenceBatch022.selectionAudit.priorSkippedHashesSelected,0);
  assert.equal(sentenceBatch022.selectionAudit.priorHeldHashesSelected,0);
  assert.equal(sentenceBatch022.audioVerification.individualFilesFfmpegDecoded,80);
  assert.equal(sentenceBatch022.audioVerification.pocketsphinxExactWordOrderAligned,80);
  assert.equal(sentenceBatch022.audioVerification.uniqueFileSha256,80);
  assert.equal(sentenceBatch022.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch022.audioVerification.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch022.audioVerification.sourceTracksFfmpegDecoded,9);
  assert.equal(sentenceBatch022.audioVerification.exactSourceTrackWordOrderMatched,9);
  assert.equal(sentenceBatch022.audioVerification.sourceCutBoundariesCheckedUsing20msRms,73);
  assert.equal(sentenceBatch022.audioVerification.originalOverThresholdBoundariesRejected,1);
  assert.equal(sentenceBatch022.audioVerification.recoveryTrackBoundariesCheckedUsing20msRms,1);
  const batch022PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch022.id);
  const batch022PriorExcluded=new Set(batch022PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch022PriorSkipped=new Set(batch022PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch022PriorHeld=new Set(batch022PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  for(const item of sentenceBatch022.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-022 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch022ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch022PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch022PriorSkipped.has(hash),'historically skipped unsafe/ambiguous text is never retried');
    assert.ok(!batch022PriorHeld.has(hash),'historically held text is never re-queued');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 022：62 条旧候选逐项复核（29 条入选、33 条暂缓），80 条精确录音完成；1 个超限切点拒绝并以 2 句安全恢复；保护项未重试；未逐条人工听检');
  assert.ok(sentenceBatch023,'US grade exact-text sentence batch 023 is recorded');
  assert.equal(sentenceBatch023.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch023.voice_id,'voice-00');
  assert.equal(sentenceBatch023.language,'en-US');
  assert.equal(sentenceBatch023.itemsConsidered,80);
  assert.equal(sentenceBatch023.eligibleRows,80);
  assert.equal(sentenceBatch023.clipsPublished,80);
  assert.equal(sentenceBatch023.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch023.unsafeBoundaries,1);
  assert.deepEqual(sentenceBatch023.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch023.generatedSourceClips,9);
  assert.equal(sentenceBatch023.decodedSourceClips,9);
  assert.equal(sentenceBatch023.individuallyHumanListened,false);
  assert.equal(sentenceBatch023.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch023.items.length,80);
  assert.equal(new Set(sentenceBatch023.items.map(item=>item.text)).size,80);
  assert.equal(new Set(sentenceBatch023.items.map(item=>item.clip)).size,80);
  assert.equal(sentenceBatch023.groupReports.length,8);
  assert.deepEqual(sentenceBatch023.groupReports.map(group=>group.expectedRows),Array(8).fill(10));
  assert.deepEqual(sentenceBatch023.groupReports.map(group=>group.published),Array(8).fill(10));
  assert.deepEqual(sentenceBatch023.groupReports.map(group=>group.skipped),Array(8).fill(0));
  assert.deepEqual(sentenceBatch023.groupReports.map(group=>group.unsafeBoundaries),[0,0,0,1,0,0,0,0]);
  assert.ok(sentenceBatch023.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch023.sourceTrackReports.length,9);
  assert.deepEqual(sentenceBatch023.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8]);
  assert.deepEqual(sentenceBatch023.sourceTrackReports.map(track=>track.published),[10,10,10,8,10,10,10,10,2]);
  assert.ok(sentenceBatch023.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  const batch023RecoveryTrack=sentenceBatch023.sourceTrackReports[8];
  assert.equal(batch023RecoveryTrack.sourceRole,'regrouped-recovery-source');
  assert.equal(batch023RecoveryTrack.published,2);
  assert.equal(batch023RecoveryTrack.recoveredRows.length,2);
  assert.equal(batch023RecoveryTrack.boundaryAudit.length,1);
  assert.ok(batch023RecoveryTrack.boundaryAudit.every(boundary=>boundary.safe&&boundary.minimum20msRms<=160));
  const batch023OriginalUnsafe=sentenceBatch023.sourceTrackReports.slice(0,8).flatMap(track=>track.boundaryAudit).filter(boundary=>!boundary.safe);
  assert.equal(batch023OriginalUnsafe.length,1);
  assert.ok(batch023OriginalUnsafe.every(boundary=>boundary.minimum20msRms>boundary.thresholdRms&&!boundary.usedForPublishedCut));
  assert.equal(sentenceBatch023.unsafeBoundaryDetails.length,1);
  const batch023RecoveredItems=sentenceBatch023.items.filter(item=>item.sourceTrack===8);
  assert.equal(batch023RecoveredItems.length,2);
  assert.ok(batch023RecoveredItems.every(item=>item.sourcePart==='regrouped-recovery'));
  assert.deepEqual(batch023RecoveredItems.map(item=>[item.group,item.index]),[[3,8],[3,9]]);
  assert.equal(sentenceBatch023.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch023.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch023.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch023.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch023.contentSafetyReview.individualTextDecisions.length,80);
  const batch023ReviewById=new Map(sentenceBatch023.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch023ReviewById.size,80);
  assert.ok(sentenceBatch023.items.every(item=>batch023ReviewById.get(item.source.slice('us-grade:'.length))?.decision==='cleared'));
  assert.equal(sentenceBatch023.selectionAudit.selectedForRecording,80);
  assert.equal(sentenceBatch023.selectionAudit.selectedSentencesIndividuallyReviewed,80);
  assert.equal(sentenceBatch023.selectionAudit.selectedWordIds.length,80);
  assert.equal(sentenceBatch023.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch023.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(sentenceBatch023.selectionAudit.priorWordIdsSelected,0);
  assert.equal(sentenceBatch023.selectionAudit.previouslyDeferredCandidateIdsSelected,0);
  assert.deepEqual(sentenceBatch023.selectionAudit.selectionByGrade,{'us-grade-6':16,'us-grade-7':20,'us-grade-8':24,'us-grade-9':20});
  assert.equal(sentenceBatch023.selectionAudit.protectedHistoricalContentExclusionHashesChecked,78);
  assert.equal(sentenceBatch023.selectionAudit.protectedHistoricalSkippedHashesChecked,72);
  assert.equal(sentenceBatch023.selectionAudit.protectedHistoricalHeldHashesChecked,29);
  assert.equal(sentenceBatch023.selectionAudit.priorContentExcludedHashesSelected,0);
  assert.equal(sentenceBatch023.selectionAudit.priorSkippedHashesSelected,0);
  assert.equal(sentenceBatch023.selectionAudit.priorHeldHashesSelected,0);
  assert.equal(sentenceBatch023.audioVerification.individualFilesFfmpegDecoded,80);
  assert.equal(sentenceBatch023.audioVerification.pocketsphinxExactWordOrderAligned,80);
  assert.equal(sentenceBatch023.audioVerification.uniqueFileSha256,80);
  assert.equal(sentenceBatch023.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch023.audioVerification.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch023.audioVerification.sourceTracksFfmpegDecoded,9);
  assert.equal(sentenceBatch023.audioVerification.exactSourceTrackWordOrderMatched,9);
  assert.equal(sentenceBatch023.audioVerification.sourceCutBoundariesCheckedUsing20msRms,73);
  assert.equal(sentenceBatch023.audioVerification.originalOverThresholdBoundariesRejected,1);
  assert.equal(sentenceBatch023.audioVerification.recoveryTrackBoundariesCheckedUsing20msRms,1);
  const batch023PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch023.id);
  const batch023PriorExcluded=new Set(batch023PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch023PriorSkipped=new Set(batch023PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch023PriorHeld=new Set(batch023PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  for(const item of sentenceBatch023.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-023 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch023ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch023PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch023PriorSkipped.has(hash),'historically skipped unsafe/ambiguous text is never retried');
    assert.ok(!batch023PriorHeld.has(hash),'historically held text is never re-queued');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 023：80 条精确录音完成；1 个超限原轨切点拒绝并安全重录两句；历史排除/跳过/暂缓未重试；未逐条人工听检');
  assert.ok(sentenceBatch024,'US grade exact-text sentence batch 024 is recorded');
  assert.equal(sentenceBatch024.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch024.voice_id,'voice-00');
  assert.equal(sentenceBatch024.language,'en-US');
  assert.equal(sentenceBatch024.itemsConsidered,80);
  assert.equal(sentenceBatch024.eligibleRows,80);
  assert.equal(sentenceBatch024.clipsPublished,80);
  assert.equal(sentenceBatch024.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch024.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch024.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch024.generatedSourceClips,8);
  assert.equal(sentenceBatch024.decodedSourceClips,8);
  assert.equal(sentenceBatch024.individuallyHumanListened,false);
  assert.equal(sentenceBatch024.items.length,80);
  assert.equal(new Set(sentenceBatch024.items.map(item=>item.text)).size,80);
  assert.equal(new Set(sentenceBatch024.items.map(item=>item.clip)).size,80);
  assert.deepEqual(sentenceBatch024.groupReports.map(group=>group.published),Array(8).fill(10));
  assert.deepEqual(sentenceBatch024.groupReports.map(group=>group.skipped),Array(8).fill(0));
  assert.deepEqual(sentenceBatch024.groupReports.map(group=>group.unsafeBoundaries),Array(8).fill(0));
  assert.ok(sentenceBatch024.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch024.sourceTrackReports.length,8);
  assert.deepEqual(sentenceBatch024.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7]);
  assert.deepEqual(sentenceBatch024.sourceTrackReports.map(track=>track.published),Array(8).fill(10));
  assert.ok(sentenceBatch024.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  const batch024Boundaries=sentenceBatch024.sourceTrackReports.flatMap(track=>track.boundaryAudit);
  assert.equal(batch024Boundaries.length,72);
  assert.ok(batch024Boundaries.every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  assert.deepEqual(sentenceBatch024.unsafeBoundaryDetails,[]);
  assert.equal(sentenceBatch024.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch024.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch024.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch024.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch024.contentSafetyReview.individualTextDecisions.length,80);
  const batch024ReviewById=new Map(sentenceBatch024.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch024ReviewById.size,80);
  assert.ok(sentenceBatch024.items.every(item=>batch024ReviewById.get(item.source.slice('us-grade:'.length))?.decision==='cleared'));
  assert.equal(sentenceBatch024.selectionAudit.selectedForRecording,80);
  assert.equal(sentenceBatch024.selectionAudit.selectedSentencesIndividuallyReviewed,80);
  assert.equal(sentenceBatch024.selectionAudit.selectedWordIds.length,80);
  assert.equal(sentenceBatch024.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch024.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(sentenceBatch024.selectionAudit.priorWordIdsSelected,0);
  assert.equal(sentenceBatch024.selectionAudit.previouslyDeferredCandidateIdsSelected,0);
  assert.equal(sentenceBatch024.selectionAudit.previouslyDeferredCandidateIdsChecked,33);
  assert.deepEqual(sentenceBatch024.selectionAudit.selectionByGrade,{'us-grade-5':1,'us-grade-6':15,'us-grade-7':20,'us-grade-8':22,'us-grade-9':22});
  assert.equal(sentenceBatch024.selectionAudit.protectedHistoricalContentExclusionHashesChecked,78);
  assert.equal(sentenceBatch024.selectionAudit.protectedHistoricalSkippedHashesChecked,72);
  assert.equal(sentenceBatch024.selectionAudit.protectedHistoricalHeldHashesChecked,29);
  assert.equal(sentenceBatch024.selectionAudit.priorContentExcludedHashesSelected,0);
  assert.equal(sentenceBatch024.selectionAudit.priorSkippedHashesSelected,0);
  assert.equal(sentenceBatch024.selectionAudit.priorHeldHashesSelected,0);
  assert.equal(sentenceBatch024.alignmentNumberExpansions['1990'],'nineteen ninety');
  assert.equal(sentenceBatch024.audioVerification.individualFilesFfmpegDecoded,80);
  assert.equal(sentenceBatch024.audioVerification.pocketsphinxExactWordOrderAligned,80);
  assert.equal(sentenceBatch024.audioVerification.uniqueFileSha256,80);
  assert.equal(sentenceBatch024.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch024.audioVerification.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch024.audioVerification.sourceTracksFfmpegDecoded,8);
  assert.equal(sentenceBatch024.audioVerification.exactSourceTrackWordOrderMatched,8);
  assert.equal(sentenceBatch024.audioVerification.sourceCutBoundariesCheckedUsing20msRms,72);
  assert.equal(sentenceBatch024.audioVerification.originalOverThresholdBoundariesRejected,0);
  assert.equal(sentenceBatch024.audioVerification.recoveryTrackBoundariesCheckedUsing20msRms,0);
  const batch024PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch024.id);
  const batch024PriorExcluded=new Set(batch024PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch024PriorSkipped=new Set(batch024PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch024PriorHeld=new Set(batch024PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch024PriorDeferred=new Set(batch024PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  for(const item of sentenceBatch024.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-024 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch024ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch024PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch024PriorSkipped.has(hash),'historically skipped unsafe/ambiguous text is never retried');
    assert.ok(!batch024PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch024PriorDeferred.has(gradeRow.id),'prior wording/tone deferrals are never reselected');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 024：80 条精确录音全部通过 72 个安全切点、双对齐/解码/哈希检查；历史保护项和 33 条暂缓项均未重试；未逐条人工听检');
  assert.ok(sentenceBatch025,'US grade exact-text sentence batch 025 is recorded');
  assert.equal(sentenceBatch025.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch025.voice_id,'voice-00');
  assert.equal(sentenceBatch025.language,'en-US');
  assert.equal(sentenceBatch025.itemsConsidered,80);
  assert.equal(sentenceBatch025.eligibleRows,80);
  assert.equal(sentenceBatch025.clipsPublished,80);
  assert.equal(sentenceBatch025.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch025.unsafeBoundaries,2);
  assert.deepEqual(sentenceBatch025.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch025.generatedSourceClips,10);
  assert.equal(sentenceBatch025.decodedSourceClips,10);
  assert.equal(sentenceBatch025.individuallyHumanListened,false);
  assert.equal(sentenceBatch025.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch025.items.length,80);
  assert.equal(new Set(sentenceBatch025.items.map(item=>item.text)).size,80);
  assert.equal(new Set(sentenceBatch025.items.map(item=>item.clip)).size,80);
  assert.equal(sentenceBatch025.groupReports.length,8);
  assert.deepEqual(sentenceBatch025.groupReports.map(group=>group.expectedRows),Array(8).fill(10));
  assert.deepEqual(sentenceBatch025.groupReports.map(group=>group.published),Array(8).fill(10));
  assert.deepEqual(sentenceBatch025.groupReports.map(group=>group.skipped),Array(8).fill(0));
  assert.deepEqual(sentenceBatch025.groupReports.map(group=>group.unsafeBoundaries),[0,1,0,1,0,0,0,0]);
  assert.ok(sentenceBatch025.groupReports.every(group=>group.aligned&&group.exactTokenSequenceMatched&&group.safeCutsVerified));
  assert.equal(sentenceBatch025.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch025.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(sentenceBatch025.sourceTrackReports.map(track=>track.published),[10,8,10,8,10,10,10,10,2,2]);
  assert.ok(sentenceBatch025.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  const batch025OriginalTracks=sentenceBatch025.sourceTrackReports.slice(0,8);
  const batch025Boundaries=batch025OriginalTracks.flatMap(track=>track.boundaryAudit);
  assert.equal(batch025Boundaries.length,72);
  const batch025Unsafe=batch025Boundaries.filter(boundary=>!boundary.safe);
  assert.equal(batch025Unsafe.length,2);
  assert.ok(batch025Unsafe.every(boundary=>boundary.minimum20msRms>160&&!boundary.usedForPublishedCut));
  assert.ok(batch025Boundaries.filter(boundary=>boundary.safe).every(boundary=>boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  const batch025RecoveryTracks=sentenceBatch025.sourceTrackReports.slice(8);
  assert.deepEqual(batch025RecoveryTracks.map(track=>track.sourceRole),['regrouped-recovery-source','regrouped-recovery-source']);
  assert.deepEqual(batch025RecoveryTracks.map(track=>track.recoveredRows.length),[2,2]);
  assert.deepEqual(batch025RecoveryTracks.map(track=>track.boundaryAudit.length),[1,1]);
  assert.ok(batch025RecoveryTracks.every(track=>track.boundaryAudit.every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160)));
  assert.equal(sentenceBatch025.unsafeBoundaryDetails.length,2);
  assert.deepEqual(sentenceBatch025.unsafeBoundaryDetails.map(item=>item.recoverySourceTrack),[8,9]);
  const batch025RecoveredItems=sentenceBatch025.items.filter(item=>item.sourcePart==='regrouped-recovery');
  assert.equal(batch025RecoveredItems.length,4);
  assert.deepEqual(batch025RecoveredItems.map(item=>[item.group,item.index]),[[1,3],[1,4],[3,2],[3,3]]);
  assert.equal(sentenceBatch025.contentSafetyReview.candidateSentencesReviewed,80);
  assert.equal(sentenceBatch025.contentSafetyReview.newCandidatesCleared,80);
  assert.equal(sentenceBatch025.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch025.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch025.contentSafetyReview.individualTextDecisions.length,80);
  const batch025ReviewById=new Map(sentenceBatch025.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch025ReviewById.size,80);
  assert.ok(sentenceBatch025.items.every(item=>batch025ReviewById.get(item.source.slice('us-grade:'.length))?.decision==='cleared'));
  assert.equal(sentenceBatch025.selectionAudit.selectedForRecording,80);
  assert.equal(sentenceBatch025.selectionAudit.selectedSentencesIndividuallyReviewed,80);
  assert.equal(sentenceBatch025.selectionAudit.selectedWordIds.length,80);
  assert.equal(sentenceBatch025.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch025.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(sentenceBatch025.selectionAudit.priorWordIdsSelected,0);
  assert.equal(sentenceBatch025.selectionAudit.previouslyDeferredCandidateIdsSelected,0);
  assert.equal(sentenceBatch025.selectionAudit.previouslyDeferredCandidateIdsChecked,33);
  assert.deepEqual(sentenceBatch025.selectionAudit.selectionByGrade,{'us-grade-5':2,'us-grade-6':14,'us-grade-7':14,'us-grade-8':25,'us-grade-9':25});
  assert.equal(sentenceBatch025.selectionAudit.protectedHistoricalContentExclusionHashesChecked,78);
  assert.equal(sentenceBatch025.selectionAudit.protectedHistoricalSkippedHashesChecked,72);
  assert.equal(sentenceBatch025.selectionAudit.protectedHistoricalHeldHashesChecked,29);
  assert.equal(sentenceBatch025.selectionAudit.priorContentExcludedHashesSelected,0);
  assert.equal(sentenceBatch025.selectionAudit.priorSkippedHashesSelected,0);
  assert.equal(sentenceBatch025.selectionAudit.priorHeldHashesSelected,0);
  assert.equal(sentenceBatch025.audioVerification.individualFilesFfmpegDecoded,80);
  assert.equal(sentenceBatch025.audioVerification.pocketsphinxExactWordOrderAligned,80);
  assert.equal(sentenceBatch025.audioVerification.uniqueFileSha256,80);
  assert.equal(sentenceBatch025.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch025.audioVerification.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch025.audioVerification.sourceTracksFfmpegDecoded,10);
  assert.equal(sentenceBatch025.audioVerification.exactSourceTrackWordOrderMatched,10);
  assert.equal(sentenceBatch025.audioVerification.sourceCutBoundariesCheckedUsing20msRms,74);
  assert.equal(sentenceBatch025.audioVerification.originalOverThresholdBoundariesRejected,2);
  assert.equal(sentenceBatch025.audioVerification.recoveryTrackBoundariesCheckedUsing20msRms,2);
  assert.equal(sentenceBatch025.audioVerification.recoverySourceTracks,2);
  assert.deepEqual(sentenceBatch025.audioVerification.pronunciationOverrides,{hairdryer:'HH EH R D R AY ER',"pawnshop's":'P AO N SH AA P S',"tyrant's":'T AY R AH N T S',windscreen:'W IH N D S K R IY N'});
  const batch025PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch025.id);
  const batch025PriorExcluded=new Set(batch025PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch025PriorSkipped=new Set(batch025PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch025PriorHeld=new Set(batch025PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch025PriorDeferred=new Set(batch025PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  const batch025PriorIds=new Set(batch025PriorHistory.flatMap(batch=>(batch.items||[]).filter(item=>String(item.source||'').startsWith('us-grade:')).map(item=>item.source.slice('us-grade:'.length))));
  for(const item of sentenceBatch025.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-025 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch025ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch025PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch025PriorSkipped.has(hash),'historically skipped unsafe/ambiguous text is never retried');
    assert.ok(!batch025PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch025PriorDeferred.has(gradeRow.id),'prior wording/tone deferrals are never reselected');
    assert.ok(!batch025PriorIds.has(gradeRow.id),'previously recorded word IDs are never reselected');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 025：80 条精确录音通过双轨恢复、72 个原切点与 2 个恢复切点检查；排除/跳过/暂缓历史未重试；未逐条人工听检');
  const sentenceBatch026=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-026-us-grade-examples');
  assert.ok(sentenceBatch026,'US-grade sentence batch 026 is recorded');
  assert.equal(sentenceBatch026.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch026.voice_id,'voice-00');
  assert.equal(sentenceBatch026.language,'en-US');
  assert.equal(sentenceBatch026.itemsConsidered,64);
  assert.equal(sentenceBatch026.eligibleRows,64);
  assert.equal(sentenceBatch026.clipsPublished,64);
  assert.equal(sentenceBatch026.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch026.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch026.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch026.generatedSourceClips,8);
  assert.equal(sentenceBatch026.decodedSourceClips,8);
  assert.equal(sentenceBatch026.individuallyHumanListened,false);
  assert.equal(sentenceBatch026.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch026.items.length,64);
  assert.equal(new Set(sentenceBatch026.items.map(item=>item.text)).size,64);
  assert.deepEqual(sentenceBatch026.selectionAudit.selectionByGrade,{'us-grade-6':8,'us-grade-7':10,'us-grade-8':18,'us-grade-9':28});
  assert.equal(sentenceBatch026.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,338);
  assert.equal(sentenceBatch026.selectionAudit.eligibleAfterHistoricalFiltering,236);
  assert.equal(sentenceBatch026.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch026.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch026.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(sentenceBatch026.selectionAudit.historicalProtectionCounts,{excludedHashes:78,skippedHashes:72,heldHashes:29,heldWordIds:29,deferredWordIds:33,deferredHashes:33,previouslyRecordedUSGradeIds:1524});
  assert.equal(sentenceBatch026.contentSafetyReview.candidateSentencesReviewed,64);
  assert.equal(sentenceBatch026.contentSafetyReview.newCandidatesCleared,64);
  assert.equal(sentenceBatch026.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch026.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch026.contentSafetyReview.individualTextDecisions.length,64);
  assert.equal(sentenceBatch026.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch026.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch026.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch026.contentSafetyReview.priorDeferredRowsRetried,0);
  assert.equal(sentenceBatch026.sourceTrackReports.length,8);
  assert.deepEqual(sentenceBatch026.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7]);
  assert.ok(sentenceBatch026.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified&&track.published===8));
  assert.equal(sentenceBatch026.sourceTrackReports.flatMap(track=>track.boundaryAudit).length,56);
  assert.ok(sentenceBatch026.sourceTrackReports.flatMap(track=>track.boundaryAudit).every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  assert.equal(sentenceBatch026.groupReports.length,8);
  assert.ok(sentenceBatch026.groupReports.every(group=>group.published===8&&group.skipped===0&&group.unsafeBoundaries===0&&group.safeCutsVerified));
  assert.equal(sentenceBatch026.audioVerification.individualFilesFfmpegDecoded,64);
  assert.equal(sentenceBatch026.audioVerification.pocketsphinxExactWordOrderAligned,64);
  assert.equal(sentenceBatch026.audioVerification.uniqueFileSha256,64);
  assert.equal(sentenceBatch026.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch026.audioVerification.sourceTracksFfmpegDecoded,8);
  assert.equal(sentenceBatch026.audioVerification.exactSourceTrackWordOrderMatched,8);
  assert.equal(sentenceBatch026.audioVerification.sourceCutBoundariesCheckedUsing20msRms,56);
  assert.equal(sentenceBatch026.audioVerification.originalOverThresholdBoundariesRejected,0);
  assert.equal(sentenceBatch026.audioVerification.recoverySourceTracks,0);
  const batch026PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch026.id);
  const batch026PriorExcluded=new Set(batch026PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch026PriorSkipped=new Set(batch026PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch026PriorHeld=new Set(batch026PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch026PriorHeldIds=new Set(batch026PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.wordId).filter(Boolean)));
  const batch026PriorDeferred=new Set(batch026PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  const batch026PriorIds=new Set(batch026PriorHistory.flatMap(batch=>(batch.items||[]).filter(item=>String(item.source||'').startsWith('us-grade:')).map(item=>item.source.slice('us-grade:'.length))));
  const batch026ReviewById=new Map(sentenceBatch026.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch026ReviewById.size,64);
  for(const item of sentenceBatch026.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-026 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch026ReviewById.get(gradeRow.id)?.decision,'cleared');
    assert.equal(batch026ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch026PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch026PriorSkipped.has(hash),'historically skipped text is never retried');
    assert.ok(!batch026PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch026PriorHeldIds.has(gradeRow.id),'historically held wordIds are never re-queued');
    assert.ok(!batch026PriorDeferred.has(gradeRow.id),'previous wording/tone deferrals are never reselected');
    assert.ok(!batch026PriorIds.has(gradeRow.id),'previously recorded wordIds are never reselected');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 026：64 条实时待办通过逐词对齐、56 个安全切点、解码/哈希及离线检查；历史排除/跳过/暂缓未重试，未逐条人工听检');
  const voiceQueue=spawnSync(process.execPath,['scripts/voice-queue.mjs'],{cwd:dir,encoding:'utf8'});
  assert.equal(voiceQueue.status,0,voiceQueue.stderr||voiceQueue.stdout);
  const queueSummary=JSON.parse(voiceQueue.stdout);
  assert.equal(queueSummary.uniqueRecordableSentences,19298);
  assert.equal(queueSummary.contentExcludedSentences,78);
  assert.equal(queueSummary.recordedRecordableSentences,19016);
  assert.equal(queueSummary.pendingRecordableSentences,282);
  assert.equal(queueSummary.uniqueDictionaryPhrases,471);
  assert.equal(queueSummary.recordedDictionaryPhrases,471);
  assert.equal(queueSummary.pendingDictionaryPhrases,0);
  assert.equal(queueSummary.missingMappedAudioFiles,0);
  const pendingQueue=spawnSync(process.execPath,['scripts/voice-queue.mjs','--pending'],{cwd:dir,encoding:'utf8'});
  assert.equal(pendingQueue.status,0,pendingQueue.stderr||pendingQueue.stdout);
  const pendingRows=pendingQueue.stdout.trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  assert.equal(pendingRows.length,queueSummary.pendingRecordableSentences);
  assert.ok(pendingRows.every(row=>row.voice_id==='voice-00'&&row.file.startsWith('media/voice/s-')));
  const pendingTexts=new Set(pendingRows.map(row=>row.text));
  const uniqueUSExampleTexts=new Set(usExamples.map(word=>word.example.trim()));
  const unmappedUSExampleTexts=[...uniqueUSExampleTexts].filter(text=>!Object.hasOwn(recordings,text));
  assert.equal(uniqueUSExampleTexts.size,1942);
  assert.equal(unmappedUSExampleTexts.length,352);
  const excludedUSExamples=unmappedUSExampleTexts.filter(text=>contentScreenExcludedTexts.includes(text));
  const recordableUnmappedUSExamples=unmappedUSExampleTexts.filter(text=>!contentScreenExcludedTexts.includes(text));
  assert.equal(excludedUSExamples.length,78);
  assert.equal(recordableUnmappedUSExamples.length,274);
  assert.ok(recordableUnmappedUSExamples.every(text=>pendingTexts.has(text)), 'every recordable unmapped US-grade example is queued for exact voice-00 recording');
  assert.ok(excludedUSExamples.every(text=>!pendingTexts.has(text)), 'content-screened examples are not offered for recording again');
  console.log('✓ 19,298 条可录完整句中 19,016 条有 voice-00 录音，282 条待录；美国年级还缺 352 条例句，其中 78 条内容排除、274 条仍待录；471 个词典短语均有映射');
})().catch(e=>{console.error(e);process.exitCode=1;});
