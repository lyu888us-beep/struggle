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
  const batch045AggregateExample='The aggregate production rose by ten percent last year.';
  assert.equal(recordings[batch045AggregateExample],'s-f7a3851f90a671c2','batch 045 exact approved recording maps to the unchanged source sentence');
  assert.ok(Object.values(wordbank.metadata.exampleTextMigrations||{}).some(migration=>migration.to===batch045AggregateExample),'batch 045 aggregate example remains an explicit migration target');
  assert.ok(Object.values(wordbank.metadata.exampleTextMigrations||{}).some(migration=>migration.to==='Her disappointment was manifest in the silence that followed.'),'batch 055 manifest example remains an explicit migration target');
  const deviceVoiceFallbackExamples=['The author builds up a useful composite picture of contemporary consumer culture.','The fir tree stood beside the cabin.','Wild horses roamed across the vast steppe.',"The stallion's get was prized for its speed.",'The analyst offered a Freudian reading of the dream.'];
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
  const usGradeExampleBatch027=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-027-us-grade-examples');
  const usGradeExampleBatch028=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-028-us-grade-examples');
  const usGradeExampleBatch029=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-029-us-grade-examples');
  const usGradeExampleBatch030=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-030-us-grade-examples');
  const usGradeExampleBatch031=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-031-us-grade-omission-followup');
  const usGradeExampleBatch032=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-032-held-row-retries');
  const usGradeExampleBatch033=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-033-us-grade-example-corrections');
  const usGradeExampleBatch034=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-034-us-grade-copy-corrections');
  const usGradeExampleBatch035=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-035-us-grade-copy-correction-followup');
  const usGradeExampleBatch036=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-036-us-grade-examples');
  const usGradeExampleBatch037=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-037-us-grade-example-backfill');
  const usGradeExampleBatch038=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-038-us-grade-corrected-example-backfill');
  const usGradeExampleBatch039=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-039-us-grade-reviewed-examples');
  const usGradeExampleBatch040=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-040-us-grade-eligible-continuation');
  const usGradeExampleBatch041=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-041-us-grade-eligible-continuation');
  const usGradeExampleBatch042=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-042-us-grade-eligible-continuation');
  const usGradeExampleBatch043=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-043-us-grade-eligible-continuation');
  const usGradeExampleBatch044=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-044-us-grade-eligible-continuation');
  const fullSentenceBatch045=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-045-full-pending-continuation');
  const cascadeSentenceBatch049=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-049-us-grade-cascade-approved-rewrite');
  const denselyBatch050=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-050-us-grade-densely-correction');
  const dominateBatch051=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-051-us-grade-dominate-correction');
  const exclaimBubbleBatch052=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-052-us-grade-exclaim-bubble-held');
  const exclaimRainbowBatch053=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-053-us-grade-exclaim-rainbow-correction');
  const lightlyBatch054=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-054-us-grade-lightly-user-selected-fresh-take');
  const manifestBatch055=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-055-full-pending-manifest-user-selected-take-10');
  const scholarBatch056=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-056-us-grade-scholar-user-selected-fresh-take');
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
  assert.ok(usGradeExampleBatch027,'US grade exact-text sentence batch 027 is recorded');
  assert.ok(usGradeExampleBatch028,'US grade exact-text sentence batch 028 is recorded');
  assert.ok(usGradeExampleBatch029,'US grade exact-text sentence batch 029 is recorded');
  assert.ok(usGradeExampleBatch030,'US grade exact-text sentence batch 030 is recorded');
  assert.ok(usGradeExampleBatch031,'US grade exact-text sentence batch 031 omission follow-up is recorded');
  assert.ok(usGradeExampleBatch032,'US grade exact-text sentence batch 032 held-row retries are recorded');
  assert.ok(usGradeExampleBatch033,'US grade exact-text sentence batch 033 corrected-example audio is recorded');
  assert.ok(usGradeExampleBatch034,'US grade exact-text sentence batch 034 corrected-example audio is recorded');
  assert.ok(usGradeExampleBatch035,'US grade exact-text sentence batch 035 corrected-example follow-up audio is recorded');
  assert.ok(usGradeExampleBatch036,'US grade exact-text sentence batch 036 historical audit is recorded');
  assert.ok(usGradeExampleBatch037,'US grade exact-text sentence batch 037 backfill audio is recorded');
  assert.ok(usGradeExampleBatch038,'US grade exact-text sentence batch 038 corrected-example audio and holds are recorded');
  assert.ok(usGradeExampleBatch039,'US grade exact-text sentence batch 039 reviewed-example audio and holds are recorded');
  assert.ok(usGradeExampleBatch040,'US grade exact-text sentence batch 040 continuation audio and holds are recorded');
  assert.ok(usGradeExampleBatch041,'US grade exact-text sentence batch 041 continuation audio and holds are recorded');
  assert.ok(usGradeExampleBatch042,'US grade exact-text sentence batch 042 continuation audio and holds are recorded');
  assert.ok(usGradeExampleBatch043,'US grade exact-text sentence batch 043 continuation audio and holds are recorded');
  assert.ok(usGradeExampleBatch044,'US grade exact-text sentence batch 044 moderation block, audio and holds are recorded');
  assert.ok(fullSentenceBatch045,'full pending exact-text sentence batch 045 audio and holds are recorded');
  assert.ok(cascadeSentenceBatch049,'US-grade exact-text sentence batch 049 approved cascade rewrite is recorded');
  assert.ok(denselyBatch050,'US-grade exact-text sentence batch 050 approved densely correction is recorded');
  assert.ok(dominateBatch051,'US-grade exact-text sentence batch 051 approved dominate correction is recorded');
  assert.ok(exclaimBubbleBatch052,'batch 052 restores the three historical exclaim recognition-failure attempts');
  assert.ok(lightlyBatch054,"batch 054 records the user's exact selection for the one-by-one lightly reconsideration");
  assert.ok(manifestBatch055,"batch 055 records the user's exact selection for a one-by-one manifest reconsideration");
  assert.ok(scholarBatch056,"batch 056 records only the user's exact hash-approved scholar take");
  assert.equal(dominateBatch051.humanListeningReview.reviewDate,'2026-11-20','batch 051 retains the actual user listening approval date');
  assert.equal(dominateBatch051.humanListeningReview.reviewDueDate,'2026-12-12','batch 051 follow-up review date is recorded separately');
  const originalExclaimDeferred=usGradeExampleBatch022.selectionAudit.oldCandidateReview.decisions.find(item=>item.wordId==='school-us6-exclaim');
  assert.equal(originalExclaimDeferred?.text,'The tourists exclaim with wonder freely.','batch 022 preserves the original exclaim source text');
  assert.equal(originalExclaimDeferred?.decision,'deferred','batch 022 original exclaim wording remains deferred');
  const bubbleText='The students exclaimed when the experiment began to bubble.';
  const bubbleSha256='e6eb938ac9d0066e7d18867dc24293fbde722ac40dd6db280b70489abb1fff1c';
  const bubbleClip='s-e6eb938ac9d0066e';
  const bubbleHeld=exclaimBubbleBatch052.heldRows.items[0];
  const expectedBubbleAttempts=[
    {file:'exclaim-final.mp3',bytes:24050,sha256:'17ce351a343937ec5acf75d1d4fff0dba62622ea0fd86048a1b6c4470d310fd9',hypothesis:'the students exclaimed when the experiment gets a bubble'},
    {file:'exclaim-attempt-02.mp3',bytes:23423,sha256:'82566596ed002a951c0026dc4188b300cdd187416533a5fa52be4779722af974',hypothesis:'the students exclaimed when the experiment to get to bubble'},
    {file:'exclaim-attempt-03.mp3',bytes:26140,sha256:'f877c7d311ef0e1957fab3bc6a424fbefa7342621f6731b848a7035a3b5b7739',hypothesis:'the students exclaimed twenty experimenting dance about ball'},
  ];
  assert.equal(exclaimBubbleBatch052.itemsConsidered,1);
  assert.equal(exclaimBubbleBatch052.clipsPublished,0);
  assert.equal(exclaimBubbleBatch052.items.length,0);
  assert.equal(exclaimBubbleBatch052.heldRows.count,1);
  assert.equal(bubbleHeld.text,bubbleText);
  assert.equal(bubbleHeld.textSha256,bubbleSha256);
  assert.equal(bubbleHeld.clip,bubbleClip);
  assert.equal(bubbleHeld.auditedGeneratedTakes,3);
  assert.equal(bubbleHeld.reuseGeneratedTakeProhibited,true);
  assert.deepEqual(bubbleHeld.attempts.map(({file,bytes,sha256,unconstrainedPocketSphinxHypothesis})=>({file,bytes,sha256,hypothesis:unconstrainedPocketSphinxHypothesis})),expectedBubbleAttempts);
  assert.ok(bubbleHeld.attempts.every(attempt=>attempt.constrainedExactTokenOrderMatched&&attempt.wordAlignmentMatched&&attempt.reuseProhibited));
  assert.equal(exclaimBubbleBatch052.audioVerification.directGeneratedMp3sConstrainedAligned,3);
  assert.equal(exclaimBubbleBatch052.audioVerification.recognizerDisagreementCandidatesHeld,3);
  assert.equal(exclaimBubbleBatch052.audioVerification.productionMp3sPublished,0);
  assert.ok(exclaimRainbowBatch053,'batch 053 records the separately approved rainbow exclaim take');
  assert.equal(exclaimRainbowBatch053.itemsConsidered,1);
  assert.equal(exclaimRainbowBatch053.clipsPublished,1);
  assert.equal(exclaimRainbowBatch053.items.length,1);
  assert.equal(exclaimRainbowBatch053.items[0].text,'The children exclaimed when they saw the rainbow.');
  assert.equal(exclaimRainbowBatch053.items[0].textSha256,'353a953d9e44faf2ae769d6aebbd09752d7f1b8bd7ce8348a13b33f38e1adbd2');
  assert.equal(exclaimRainbowBatch053.items[0].clip,'s-353a953d9e44faf2');
  assert.equal(exclaimRainbowBatch053.items[0].bytes,19244);
  assert.equal(exclaimRainbowBatch053.items[0].sha256,'c7a0486b62eb81e75aa726c94f409a0bfef1462b2371cabba80886df02706941');
  assert.equal(exclaimRainbowBatch053.items[0].manuallyHeardByUser,true);
  assert.equal(exclaimRainbowBatch053.humanListeningReview.reviewDate,'2026-12-12','batch 053 records the actual user listening approval date');
  assert.equal(exclaimRainbowBatch053.humanListeningReview.approvedItems[0].sha256,'c7a0486b62eb81e75aa726c94f409a0bfef1462b2371cabba80886df02706941');
  assert.equal(recordings[exclaimRainbowBatch053.items[0].text],exclaimRainbowBatch053.items[0].clip);
  assert.ok(cached.includes('./media/voice/s-353a953d9e44faf2.mp3'));
  const approvedRainbowBytes=fs.readFileSync(path.join(dir,'media/voice/s-353a953d9e44faf2.mp3'));
  assert.equal(approvedRainbowBytes.length,19244);
  assert.equal(require('node:crypto').createHash('sha256').update(approvedRainbowBytes).digest('hex'),'c7a0486b62eb81e75aa726c94f409a0bfef1462b2371cabba80886df02706941');
  const lightlyText='They play lightly.';
  const lightlyTextSha256='2e3ad30f11d5d249aa051d882e5d227a8bc45d68098247141d55c65ee7f8d93e';
  const lightlyClip='s-2e3ad30f11d5d249';
  const lightlyFirstHash='4dec21fcb60479c1d63bbdd17d8ef8820eee9cc53c04ef1d2547c8157682fa03';
  const lightlySecondHash='7b08bc94d978fb0d0bbb847d80c2b1ff0a33a13291910bde88012b33220ebe31';
  const lightlySkipped016=usGradeExampleBatch016.skippedItems.find(item=>item.textSha256===lightlyTextSha256);
  const lightlyHeld036=usGradeExampleBatch036.heldRows.items.find(item=>item.textSha256===lightlyTextSha256);
  assert.equal(lightlySkipped016?.reason,'unsafe-boundary','batch 016 historical unsafe-boundary record is preserved');
  assert.equal(lightlyHeld036?.reuseGeneratedTakeProhibited,true,'batch 036 held audio remains prohibited from reuse');
  assert.equal(lightlyBatch054.itemsConsidered,1);
  assert.equal(lightlyBatch054.eligibleRows,0,'batch 054 is an explicitly authorized reconsideration, not a claim that strict eligibility was nonzero');
  assert.equal(lightlyBatch054.clipsPublished,1);
  assert.equal(lightlyBatch054.items.length,1);
  assert.equal(lightlyBatch054.selectionAudit.strictUSGradeCandidates,0);
  assert.deepEqual(lightlyBatch054.selectionAudit.selectedSources,['us-grade:school-us4-lightly']);
  assert.equal(lightlyBatch054.selectionAudit.selectedProtectedIntersections.skipped,1);
  assert.equal(lightlyBatch054.selectionAudit.selectedProtectedIntersections.held,1);
  assert.equal(lightlyBatch054.selectionAudit.priorHeldAudioReused,false);
  assert.equal(lightlyBatch054.selectionAudit.userSelectedCandidateSha256,lightlyFirstHash);
  assert.equal(lightlyBatch054.selectionAudit.userRejectedCandidateSha256,lightlySecondHash);
  assert.equal(lightlyBatch054.audioVerification.freeRecognitionDisagreementExplicitlyOverriddenByUserSelection,1);
  assert.equal(lightlyBatch054.humanListeningReview.reviewDate,'2026-11-20');
  assert.equal(lightlyBatch054.humanListeningReview.decision,'approved');
  assert.equal(lightlyBatch054.humanListeningReview.approvedItems[0].sha256,lightlyFirstHash);
  assert.equal(lightlyBatch054.humanListeningReview.rejectedItems[0].sha256,lightlySecondHash);
  const lightlyItem=lightlyBatch054.items[0];
  assert.equal(lightlyItem.text,lightlyText);
  assert.equal(lightlyItem.textSha256,lightlyTextSha256);
  assert.equal(lightlyItem.clip,lightlyClip);
  assert.equal(lightlyItem.bytes,11302);
  assert.equal(lightlyItem.sha256,lightlyFirstHash);
  assert.equal(lightlyItem.ffmpegDecoded,true);
  assert.equal(lightlyItem.alignment.includes('three-word alignment'),true);
  assert.equal(lightlyItem.freePocketSphinxExactMatch,false,'the disclosed free-recognition mismatch is not misreported as a pass');
  assert.equal(lightlyItem.freePocketSphinxHypothesis,'a play lightly');
  assert.equal(lightlyItem.userApprovedDespiteFreeRecognitionDisagreement,true);
  assert.equal(lightlyItem.manuallyHeardByUser,true);
  assert.equal(recordings[lightlyText],lightlyClip);
  assert.ok(cached.includes(`./media/voice/${lightlyClip}.mp3`));
  assert.equal(lightlyBatch054.sourceTrackReports[0].sha256,lightlyFirstHash);
  assert.equal(lightlyBatch054.sourceTrackReports[0].published,1);
  assert.equal(lightlyBatch054.sourceTrackReports[0].freePocketSphinxExactMatch,false);
  assert.equal(lightlyBatch054.sourceTrackReports[1].sha256,lightlySecondHash);
  assert.equal(lightlyBatch054.sourceTrackReports[1].published,0);
  assert.equal(lightlyBatch054.sourceTrackReports[1].productionMp3File,null);
  assert.equal(lightlyBatch054.sourceTrackReports[1].reuseGeneratedTakeProhibited,true);
  assert.equal(lightlyBatch054.heldRows.items[0].sha256,lightlySecondHash);
  assert.equal(lightlyBatch054.heldRows.items[0].decision,'user-rejected-alternate-take-no-publication');
  const selectedLightlyBytes=fs.readFileSync(path.join(dir,'media/voice',`${lightlyClip}.mp3`));
  assert.equal(selectedLightlyBytes.length,11302);
  const selectedLightlyHash=require('node:crypto').createHash('sha256').update(selectedLightlyBytes).digest('hex');
  assert.equal(selectedLightlyHash,lightlyFirstHash);
  assert.notEqual(selectedLightlyHash,lightlySecondHash,'the rejected second MP3 is not the production asset');
  console.log('✓ 例句批次 054：They play lightly 的第一条新录音由用户在获知自由识别分歧后明确选中；第二条未发布/映射/缓存，旧批次 016/036 音频仍未复用');
  const manifestFreshText='Her disappointment was manifest in the silence that followed.';
  const manifestFreshTextSha256='29ecd346e21a58745f3a7f8d5003a21b1c9918619ed18ed236dd762eab3017ed';
  const manifestFreshClip='s-29ecd346e21a5874';
  const manifestFreshSelectedHash='962c6a7361150b9258a6c53532b0e3003296a12445ec2b48f73333c488b894e0';
  const manifestPreviousHold045=fullSentenceBatch045.heldRows.items.find(item=>item.textSha256===manifestFreshTextSha256);
  const manifestPreviousAttempt045=fullSentenceBatch045.sourceTrackReports.find(item=>item.source==='cet6:manifest');
  assert.equal(manifestPreviousHold045?.reuseGeneratedTakeProhibited,true,'the old batch-045 manifest take remains held');
  assert.equal(manifestPreviousAttempt045?.published,0);
  assert.equal(manifestPreviousAttempt045?.finalMp3Attempt,null,'batch 045 never encoded a production MP3 for this held take');
  assert.equal(manifestBatch055.itemsConsidered,1);
  assert.equal(manifestBatch055.eligibleRows,0,'batch 055 is a single user-authorized reconsideration, not a strict-queue pass');
  assert.equal(manifestBatch055.clipsPublished,1);
  assert.equal(manifestBatch055.items.length,1);
  assert.equal(manifestBatch055.sourceTrackReports.filter(item=>item.published===1).length,1);
  assert.equal(manifestBatch055.voice_id,'voice-00','voice_id retains the project audio-catalog label');
  assert.equal(manifestBatch055.speechGenerationVoiceId,'voice-03','the selected Arena speech-generation voice is recorded separately');
  assert.equal(manifestBatch055.language,'en-US');
  assert.equal(manifestBatch055.selectionAudit.strictFullSiteCandidates,0);
  assert.equal(manifestBatch055.selectionAudit.selectedProtectedIntersections.held,1);
  assert.equal(manifestBatch055.selectionAudit.priorHeldAudioReused,false);
  assert.equal(manifestBatch055.selectionAudit.userSelectedCandidateSha256,manifestFreshSelectedHash);
  assert.equal(manifestBatch055.selectionAudit.freeRecognitionExactAttempts,4);
  assert.equal(manifestBatch055.audioVerification.individualFilesFfmpegDecoded,10);
  assert.equal(manifestBatch055.audioVerification.pocketsphinxExactWordOrderAligned,10);
  assert.equal(manifestBatch055.audioVerification.uniqueFileSha256,10);
  assert.equal(manifestBatch055.audioVerification.sourceTracksFfmpegDecoded,10);
  assert.equal(manifestBatch055.audioVerification.exactSourceTrackWordOrderMatched,10);
  assert.equal(manifestBatch055.audioVerification.sourceUnconstrainedRecognitionMatched,4);
  assert.equal(manifestBatch055.audioVerification.directGeneratedMp3sDecoded,10);
  assert.equal(manifestBatch055.audioVerification.directGeneratedMp3sConstrainedAligned,10);
  assert.equal(manifestBatch055.audioVerification.directGeneratedMp3sFreeRecognized,10);
  assert.equal(manifestBatch055.audioVerification.recognizerDisagreementCandidatesHeld,6);
  assert.equal(manifestBatch055.audioVerification.unselectedButFreeRecognitionPassingCandidates,3);
  assert.equal(manifestBatch055.audioVerification.productionMp3sPublished,1);
  assert.equal(manifestBatch055.audioVerification.humanApprovedProductionMp3s,1);
  const expectedManifestAttemptHashes=['433af16485d20f43ddabc8ad1f803de30e0029aa55a28927230ecff5df048ddb','5172543f334c4a7032cf981d5288104576f20d44674f92b5b457260c254dd37a','4af77cda2297963d596643208450d8910b9579153d171c6372af67ad3f55767b','6e360eaa7b611169d1dab137d61d4b67205adf9d2a33f77eaa33439d478298c3','7381b6d9616d83e28b216dc1fc400c36b29f842a0faf0461c18689e0309fef74','ba2e304b254452b3c520be7f8fa8353e450b18bef9dcf5028c20c8fbc2b1651e','54e9fe21be486e1dcae4d27a825a24089340e985a1233506c7d53ca8fb97815c','d1ab713320dd1338aa85d6644d88b82f08bcba7df2f9837d22b7abb8ef43c3c3','c7d884c3feafbe21b73f040aa710a11acf54068ddc5b559aed78e092f7c82f99',manifestFreshSelectedHash];
  assert.equal(manifestBatch055.sourceTrackReports.length,10);
  assert.deepEqual(manifestBatch055.sourceTrackReports.map(item=>item.sha256),expectedManifestAttemptHashes);
  assert.deepEqual(manifestBatch055.sourceTrackReports.map(item=>item.sourceFile),Array.from({length:10},(_,i)=>`.tmp-voice/manifest-fresh-${String(i+1).padStart(2,'0')}.mp3`));
  assert.equal(new Set(expectedManifestAttemptHashes).size,10,'all ten independent generated attempts have unique source hashes');
  const expectedManifestAttemptAudio=[
    [28439,3.527,44100,64000,22625,3106.3,'her disappointed was manifest in the silence that followed',false],
    [30111,3.736,44100,64000,20955,3131.1,'her disappointed was manifested the silence that followed',false],
    [29484,3.657,44100,64000,18977,3100.4,'her disappointment was manifest in the silence that followed',true],
    [28857,3.579,44100,64000,20446,3223.1,'her disappointment was manifested the silence that followed',false],
    [28021,3.474,44100,64000,20714,3254.8,'her disappointed was manifested the silence that followed',false],
    [30529,3.788,44100,64000,22406,3227.3,'her disappointment was manifest in the silence that followed',true],
    [28857,3.579,44100,64000,22467,3112.2,'her disappointment was manifest in the silence that followed',true],
    [28857,3.579,44100,64000,22190,3251.7,'her disappointed was manifest in the silence that followed',false],
    [28857,3.579,44100,64000,25185,3246.1,'her disappointed was manifest in the silence that followed',false],
    [29902,3.709,44100,64000,20682,3345,'her disappointment was manifest in the silence that followed',true]
  ];
  assert.deepEqual(manifestBatch055.sourceTrackReports.map(item=>[
    item.bytes,item.durationSeconds,item.sampleRate,item.bitrate,item.peakSample,item.rms,
    item.unconstrainedPocketSphinxHypothesis,item.freePocketSphinxExactMatch
  ]),expectedManifestAttemptAudio,'batch-055 measurements and raw PocketSphinx hypotheses match independent checks of all ten MP3s');
  assert.deepEqual(manifestBatch055.heldRows.items.map(item=>item.sha256),expectedManifestAttemptHashes.slice(0,9));
  assert.deepEqual(manifestBatch055.heldRows.items.map(item=>[
    item.sha256,item.unconstrainedPocketSphinxHypothesis,item.freePocketSphinxExactMatch
  ]),manifestBatch055.sourceTrackReports.slice(0,9).map(item=>[
    item.sha256,item.unconstrainedPocketSphinxHypothesis,item.freePocketSphinxExactMatch
  ]),'all nine unapproved held rows mirror their audited source-track results');
  assert.deepEqual(manifestBatch055.selectionAudit.userUnselectedCandidateSha256,expectedManifestAttemptHashes.slice(0,9));
  assert.deepEqual(manifestBatch055.humanListeningReview.unapprovedAlternates.map(item=>item.sha256),expectedManifestAttemptHashes.slice(0,9));
  assert.equal(manifestBatch055.heldRows.items.filter(item=>item.freePocketSphinxExactMatch).length,3);
  assert.equal(manifestBatch055.sourceTrackReports.filter(item=>item.freePocketSphinxExactMatch).length,4);
  assert.ok(manifestBatch055.sourceTrackReports.every(item=>item.exactTokenSequenceMatched&&item.alignedTokens.join(' ')==='her disappointment was manifest in the silence that followed'));
  assert.ok(manifestBatch055.sourceTrackReports.slice(0,9).every(item=>item.published===0&&item.productionMp3File===null&&item.reuseGeneratedTakeProhibited===true));
  assert.equal(manifestBatch055.sourceTrackReports[9].sha256,manifestFreshSelectedHash);
  assert.equal(manifestBatch055.sourceTrackReports[9].published,1);
  assert.equal(manifestBatch055.sourceTrackReports[9].publicationAllowed,true);
  assert.equal(manifestBatch055.sourceTrackReports[9].productionMp3File,'media/voice/s-29ecd346e21a5874.mp3');
  assert.equal(manifestBatch055.sourceTrackReports[9].publishedMp3Bytes,29902);
  assert.equal(manifestBatch055.sourceTrackReports[9].publishedMp3Sha256,manifestFreshSelectedHash);
  assert.equal(manifestBatch055.audioVerification.finalMp3CandidatesEncoded,0,'the approved source MP3 was copied byte-for-byte, not re-encoded');
  assert.equal(manifestBatch055.audioVerification.finalMp3sDecoded,1);
  assert.equal(manifestBatch055.audioVerification.finalMp3sPassingUnconstrainedRecognition,1);
  assert.equal(manifestBatch055.heldRows.count,9);
  assert.equal(manifestBatch055.humanListeningReview.reviewDate,'2026-12-12','batch 055 records the actual user listening approval date');
  assert.equal(manifestBatch055.humanListeningReview.decision,'approved');
  assert.equal(manifestBatch055.humanListeningReview.approvedItems.length,1);
  assert.equal(manifestBatch055.humanListeningReview.approvedItems[0].sha256,manifestFreshSelectedHash);
  assert.equal(manifestBatch055.humanListeningReview.unapprovedAlternates.length,9);
  const manifestFreshItem=manifestBatch055.items[0];
  assert.equal(manifestFreshItem.text,manifestFreshText);
  assert.equal(manifestFreshItem.textSha256,manifestFreshTextSha256);
  assert.equal(manifestFreshItem.clip,manifestFreshClip);
  assert.equal(manifestFreshItem.bytes,29902);
  assert.equal(manifestFreshItem.sha256,manifestFreshSelectedHash);
  assert.equal(manifestFreshItem.sourceFile,'.tmp-voice/manifest-fresh-10.mp3');
  assert.equal(manifestFreshItem.ffmpegDecoded,true);
  assert.equal(manifestFreshItem.freePocketSphinxExactMatch,true);
  assert.equal(manifestFreshItem.freePocketSphinxHypothesis,manifestFreshText.toLowerCase().replace(/[.!?]+$/g,''),'the recorded PocketSphinx hypothesis is the actual punctuation-free transcript');
  assert.equal(manifestFreshItem.durationSeconds,3.709);
  assert.equal(manifestFreshItem.sampleRate,44100);
  assert.equal(manifestFreshItem.bitrate,64000);
  assert.equal(manifestFreshItem.peakSample,20682);
  assert.equal(manifestFreshItem.rms,3345);
  assert.equal(manifestFreshItem.manuallyHeardByUser,true);
  assert.equal(recordings[manifestFreshText],manifestFreshClip);
  assert.ok(cached.includes(`./media/voice/${manifestFreshClip}.mp3`));
  const manifestFreshBytes=fs.readFileSync(path.join(dir,'media/voice',`${manifestFreshClip}.mp3`));
  assert.equal(manifestFreshBytes.length,29902);
  assert.equal(require('node:crypto').createHash('sha256').update(manifestFreshBytes).digest('hex'),manifestFreshSelectedHash);
  console.log('✓ 例句批次 055：manifest 仅发布用户听审批准的全新 10 号录音；4/10 自由识别通过，其余 9 条未复用/发布；批次 045 旧录音仍受保护');
  const scholarText='The young scholar learns quickly.';
  const scholarTextSha256='0108f8df8b23b90228f680ed4bc88a57721c859d410085cae97a0ef4fb7d11c8';
  const scholarClip='s-0108f8df8b23b902';
  const scholarHash='a99aa361d5d7ad3136bbd5250c661d5785ea411a4335487cf484f83f2acb8085';
  const scholarSkipped016=usGradeExampleBatch016.skippedItems.find(item=>item.textSha256===scholarTextSha256);
  const scholarHeld036=usGradeExampleBatch036.heldRows.items.find(item=>item.textSha256===scholarTextSha256);
  assert.equal(scholarSkipped016?.reason,'unsafe-boundary','batch-016 unsafe-boundary history remains intact');
  assert.equal(scholarHeld036?.reuseGeneratedTakeProhibited,true,'batch-036 held take remains prohibited from reuse');
  assert.equal(scholarBatch056.itemsConsidered,1);
  assert.equal(scholarBatch056.eligibleRows,0,'batch 056 is one explicitly approved reconsideration, not a strict-queue pass');
  assert.equal(scholarBatch056.clipsPublished,1);
  assert.equal(scholarBatch056.voice_id,'voice-00','the project audio-catalog label remains voice-00');
  assert.equal(scholarBatch056.speechGenerationVoiceId,'voice-03','the Arena generation speaker is recorded separately');
  assert.equal(scholarBatch056.language,'en-US');
  assert.equal(scholarBatch056.selectionAudit.strictUSGradeCandidates,0);
  assert.equal(scholarBatch056.selectionAudit.selectedProtectedIntersections.skipped,1);
  assert.equal(scholarBatch056.selectionAudit.selectedProtectedIntersections.held,1);
  assert.equal(scholarBatch056.selectionAudit.priorSkippedAudioReused,false);
  assert.equal(scholarBatch056.selectionAudit.priorHeldAudioReused,false);
  assert.equal(scholarBatch056.selectionAudit.userSelectedCandidateSha256,scholarHash);
  assert.equal(scholarBatch056.sourceTrackReports.length,1);
  const scholarAttempt=scholarBatch056.sourceTrackReports[0];
  assert.equal(scholarAttempt.sourceFile,'.tmp-voice/scholar-fresh-01.mp3');
  assert.equal(scholarAttempt.sha256,scholarHash);
  assert.equal(scholarAttempt.bytes,16318);
  assert.equal(scholarAttempt.decoded,true);
  assert.equal(scholarAttempt.exactTokenSequenceMatched,true);
  assert.deepEqual(scholarAttempt.alignedTokens,['the','young','scholar','learns','quickly']);
  assert.equal(scholarAttempt.unconstrainedPocketSphinxHypothesis,'the young scholar learns quickly');
  assert.equal(scholarAttempt.freePocketSphinxExactMatch,true);
  assert.equal(scholarAttempt.priorProtection.protected,true);
  assert.deepEqual(scholarAttempt.priorProtection.categories,['skipped','held']);
  assert.notEqual(scholarAttempt.sourceFile,scholarHeld036.sourceFile,'the approved take is a new standalone MP3, not the held old WAV');
  assert.equal(scholarAttempt.productionMp3File,`media/voice/${scholarClip}.mp3`);
  assert.equal(scholarAttempt.publishedMp3Sha256,scholarHash);
  assert.equal(scholarAttempt.publicationAllowed,true);
  assert.equal(scholarBatch056.humanListeningReview.decision,'approved');
  assert.equal(scholarBatch056.humanListeningReview.reviewDate,'2026-11-20');
  assert.equal(scholarBatch056.humanListeningReview.approvedItems[0].sha256,scholarHash);
  const scholarItem=scholarBatch056.items[0];
  assert.equal(scholarItem.text,scholarText);
  assert.equal(scholarItem.textSha256,scholarTextSha256);
  assert.equal(scholarItem.clip,scholarClip);
  assert.equal(scholarItem.bytes,16318);
  assert.equal(scholarItem.sha256,scholarHash);
  assert.equal(scholarItem.durationSeconds,2.011);
  assert.equal(scholarItem.sampleRate,44100);
  assert.equal(scholarItem.bitrate,63998);
  assert.equal(scholarItem.peakSample,18679);
  assert.equal(scholarItem.rms,2956.8);
  assert.equal(scholarItem.ffmpegDecoded,true);
  assert.equal(scholarItem.freePocketSphinxExactMatch,true);
  assert.equal(scholarItem.manuallyHeardByUser,true);
  assert.equal(recordings[scholarText],scholarClip);
  assert.ok(cached.includes(`./media/voice/${scholarClip}.mp3`));
  const scholarBytes=fs.readFileSync(path.join(dir,'media/voice',`${scholarClip}.mp3`));
  assert.equal(scholarBytes.length,16318);
  assert.equal(require('node:crypto').createHash('sha256').update(scholarBytes).digest('hex'),scholarHash);
  console.log('✓ 例句批次 056：只发布用户精确批准的 scholar 新录音；batch 016 skip / batch 036 held 原样保留，旧录音未复用');
  assert.equal(recordings[bubbleText],undefined,'failed bubble candidate has no exact-text recording map');
  assert.ok(!cached.includes(`./media/voice/${bubbleClip}.mp3`),'failed bubble candidate is not cached offline');
  assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${bubbleClip}.mp3`)),'failed bubble candidate is not published');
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
  assert.equal(usGradeExampleBatch027.clipsPublished,32);
  assert.equal(usGradeExampleBatch028.clipsPublished,16);
  assert.equal(usGradeExampleBatch029.clipsPublished,12);
  assert.equal(usGradeExampleBatch030.clipsPublished,6);
  assert.equal(usGradeExampleBatch031.clipsPublished,2);
  assert.equal(usGradeExampleBatch032.clipsPublished,2);
  assert.equal(usGradeExampleBatch033.clipsPublished,6);
  assert.equal(usGradeExampleBatch034.clipsPublished,5);
  assert.equal(usGradeExampleBatch035.clipsPublished,4);
  assert.equal(usGradeExampleBatch036.clipsPublished,0);
  assert.equal(usGradeExampleBatch037.clipsPublished,4);
  assert.equal(usGradeExampleBatch038.clipsPublished,3);
  assert.equal(usGradeExampleBatch039.clipsPublished,4);
  assert.equal(usGradeExampleBatch040.clipsPublished,1);
  assert.equal(usGradeExampleBatch041.clipsPublished,3);
  assert.equal(usGradeExampleBatch042.clipsPublished,5);
  assert.equal(usGradeExampleBatch043.clipsPublished,3);
  assert.equal(usGradeExampleBatch044.clipsPublished,1);
  assert.equal(fullSentenceBatch045.clipsPublished,1);
  assert.equal(mappedUSExamples.length,1706);
  const expectedMappedUSExamples=['I feel warm.','The meal was amazingly cheap.',...usGradeExampleBatch015.items.map(item=>item.text),...usGradeExampleBatch016.items.map(item=>item.text),...usGradeExampleBatch017.items.map(item=>item.text),...usGradeExampleBatch018.items.map(item=>item.text),...usGradeExampleBatch019.items.map(item=>item.text),...usGradeExampleBatch020.items.map(item=>item.text),...usGradeExampleBatch021.items.map(item=>item.text),...usGradeExampleBatch022.items.map(item=>item.text),...usGradeExampleBatch023.items.map(item=>item.text),...usGradeExampleBatch024.items.map(item=>item.text),...usGradeExampleBatch025.items.map(item=>item.text),...usGradeExampleBatch026.items.map(item=>item.text),...usGradeExampleBatch027.items.map(item=>item.text),...usGradeExampleBatch028.items.map(item=>item.text),...usGradeExampleBatch029.items.map(item=>item.text),...usGradeExampleBatch030.items.map(item=>item.text),...usGradeExampleBatch031.items.map(item=>item.text),...usGradeExampleBatch032.items.map(item=>item.text),...usGradeExampleBatch033.items.map(item=>item.text),...usGradeExampleBatch034.items.map(item=>item.text),...usGradeExampleBatch035.items.map(item=>item.text),...usGradeExampleBatch036.items.map(item=>item.text),...usGradeExampleBatch037.items.map(item=>item.text),...usGradeExampleBatch038.items.map(item=>item.text),...usGradeExampleBatch039.items.map(item=>item.text),...usGradeExampleBatch040.items.map(item=>item.text),...usGradeExampleBatch041.items.map(item=>item.text),...usGradeExampleBatch042.items.map(item=>item.text),...usGradeExampleBatch043.items.map(item=>item.text),...usGradeExampleBatch044.items.map(item=>item.text),...usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-047-us-grade-backward-correction').items.map(item=>item.text),...cascadeSentenceBatch049.items.map(item=>item.text),...denselyBatch050.items.map(item=>item.text),...dominateBatch051.items.map(item=>item.text),...exclaimRainbowBatch053.items.map(item=>item.text),...lightlyBatch054.items.map(item=>item.text),...scholarBatch056.items.map(item=>item.text)].sort();
  assert.deepEqual(mappedUSExamples.map(word=>word.example).sort(),expectedMappedUSExamples);
  for(const word of mappedUSExamples){
    const clip=recordings[word.example],url=`./media/voice/${clip}.mp3`;
    assert.ok(cached.includes(url),`US example is not listed for offline playback: ${word.example}`);
    assert.ok(fs.readFileSync(path.join(dir,url)).length>1000,`US example clip is missing: ${word.example}`);
  }
  console.log('✓ 1,942 条美国年级例句中，2 条原有精确映射、1,704 条新增精确录音；79 条语音排除、157 条仍待补；批次 056 的单句授权及所有历史保护均已核验');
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
  assert.equal(contentScreenExcludedTexts.length,79);
  assert.ok(speechExcludedTexts.every(text=>speechPolicyContext.policy.test(text)));
  assert.equal(speechPolicyContext.policy.test('The hikers stayed on the trail so they would not molest the nesting birds.'),false);
  const textHash=text=>require('node:crypto').createHash('sha256').update(text).digest('hex');
  const clipId=text=>'s-'+textHash(text).slice(0,16);
  assert.equal(sentenceBatch015.contentSafetyReview.excludedTextSha256.length,22);
  assert.equal(sentenceBatch016.contentSafetyReview.excludedTextSha256.length,56);
  const allReviewedExcludedHashes=[...sentenceBatch015.contentSafetyReview.excludedTextSha256,...sentenceBatch016.contentSafetyReview.excludedTextSha256,...usGradeExampleBatch044.contentSafetyReview.excludedTextSha256];
  const allReviewedExcludedClipIds=[...sentenceBatch015.contentSafetyReview.excludedClipIds,...sentenceBatch016.contentSafetyReview.excludedClipIds,...usGradeExampleBatch044.contentSafetyReview.excludedClipIds];
  assert.equal(new Set(allReviewedExcludedHashes).size,79);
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
    const explicitlyReapprovedLightly=lightlyBatch054.items.find(candidate=>candidate.clip===item.clip);
    const explicitlyReapprovedScholar=scholarBatch056.items.find(candidate=>candidate.clip===item.clip);
    if(recovered){
      assert.equal(item.reason,'unsafe-boundary','only a previously boundary-only skip can be independently recovered');
      assert.equal(recovered.safe,true);
      assert.equal(recovered.alignment,'PocketSphinx exact token sequence');
      assert.equal(recordings[recovered.text],item.clip);
      assert.ok(cached.includes(`./media/voice/${item.clip}.mp3`));
    }else if(explicitlyReapprovedLightly){
      assert.equal(item.textSha256,lightlyTextSha256,'the only later publication from this historical skip is the user-authorized lightly retake');
      assert.equal(item.reason,'unsafe-boundary');
      assert.equal(explicitlyReapprovedLightly.sha256,lightlyFirstHash,'the fresh selected take, not the historical batch-016 audio, is published');
      assert.equal(explicitlyReapprovedLightly.userApprovedDespiteFreeRecognitionDisagreement,true);
      assert.equal(explicitlyReapprovedLightly.freePocketSphinxExactMatch,false,'the disclosed free-recognition mismatch remains recorded');
      assert.equal(recordings[explicitlyReapprovedLightly.text],item.clip);
      assert.ok(cached.includes(`./media/voice/${item.clip}.mp3`));
    }else if(explicitlyReapprovedScholar){
      assert.equal(item.textSha256,scholarTextSha256,'only the one separately user-authorized scholar row may map from this historical skip');
      assert.equal(item.reason,'unsafe-boundary');
      assert.equal(explicitlyReapprovedScholar.sha256,scholarHash,'the fresh user-approved scholar MP3, not historical batch-016/036 audio, is published');
      assert.equal(recordings[explicitlyReapprovedScholar.text],item.clip);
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
  const sentenceBatch027=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-027-us-grade-examples');
  assert.ok(sentenceBatch027,'US-grade sentence batch 027 is recorded');
  assert.equal(sentenceBatch027.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch027.voice_id,'voice-00');
  assert.equal(sentenceBatch027.language,'en-US');
  assert.equal(sentenceBatch027.itemsConsidered,32);
  assert.equal(sentenceBatch027.eligibleRows,32);
  assert.equal(sentenceBatch027.clipsPublished,32);
  assert.equal(sentenceBatch027.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch027.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch027.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch027.generatedSourceClips,4);
  assert.equal(sentenceBatch027.decodedSourceClips,4);
  assert.equal(sentenceBatch027.individuallyHumanListened,false);
  assert.equal(sentenceBatch027.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch027.items.length,32);
  assert.equal(new Set(sentenceBatch027.items.map(item=>item.text)).size,32);
  assert.deepEqual(sentenceBatch027.selectionAudit.selectionByGrade,{'us-grade-6':8,'us-grade-7':8,'us-grade-8':8,'us-grade-9':8});
  assert.equal(sentenceBatch027.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,274);
  assert.equal(sentenceBatch027.selectionAudit.eligibleAfterHistoricalFiltering,172);
  assert.equal(sentenceBatch027.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch027.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch027.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(sentenceBatch027.selectionAudit.historicalProtectionCounts,{excludedHashes:78,skippedHashes:72,heldHashes:29,heldWordIds:29,deferredWordIds:33,deferredHashes:33,previouslyRecordedUSGradeIds:1588});
  assert.equal(sentenceBatch027.contentSafetyReview.candidateSentencesReviewed,32);
  assert.equal(sentenceBatch027.contentSafetyReview.newCandidatesCleared,32);
  assert.equal(sentenceBatch027.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch027.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch027.contentSafetyReview.individualTextDecisions.length,32);
  assert.equal(sentenceBatch027.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch027.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch027.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch027.contentSafetyReview.priorDeferredRowsRetried,0);
  assert.equal(sentenceBatch027.sourceTrackReports.length,4);
  assert.deepEqual(sentenceBatch027.sourceTrackReports.map(track=>track.index),[0,1,2,3]);
  assert.ok(sentenceBatch027.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified&&track.published===8));
  assert.equal(sentenceBatch027.sourceTrackReports.flatMap(track=>track.boundaryAudit).length,28);
  assert.ok(sentenceBatch027.sourceTrackReports.flatMap(track=>track.boundaryAudit).every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  assert.equal(sentenceBatch027.groupReports.length,4);
  assert.ok(sentenceBatch027.groupReports.every(group=>group.published===8&&group.skipped===0&&group.unsafeBoundaries===0&&group.safeCutsVerified));
  assert.equal(sentenceBatch027.audioVerification.individualFilesFfmpegDecoded,32);
  assert.equal(sentenceBatch027.audioVerification.pocketsphinxExactWordOrderAligned,32);
  assert.equal(sentenceBatch027.audioVerification.uniqueFileSha256,32);
  assert.equal(sentenceBatch027.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch027.audioVerification.sourceTracksFfmpegDecoded,4);
  assert.equal(sentenceBatch027.audioVerification.exactSourceTrackWordOrderMatched,4);
  assert.equal(sentenceBatch027.audioVerification.sourceCutBoundariesCheckedUsing20msRms,28);
  assert.equal(sentenceBatch027.audioVerification.originalOverThresholdBoundariesRejected,0);
  assert.equal(sentenceBatch027.audioVerification.recoverySourceTracks,0);
  const batch027PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch027.id);
  const batch027PriorExcluded=new Set(batch027PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch027PriorSkipped=new Set(batch027PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch027PriorHeld=new Set(batch027PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch027PriorHeldIds=new Set(batch027PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.wordId).filter(Boolean)));
  const batch027PriorDeferred=new Set(batch027PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  const batch027PriorIds=new Set(batch027PriorHistory.flatMap(batch=>(batch.items||[]).filter(item=>String(item.source||'').startsWith('us-grade:')).map(item=>item.source.slice('us-grade:'.length))));
  const batch027ReviewById=new Map(sentenceBatch027.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch027ReviewById.size,32);
  for(const item of sentenceBatch027.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-027 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch027ReviewById.get(gradeRow.id)?.decision,'cleared');
    assert.equal(batch027ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch027PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch027PriorSkipped.has(hash),'historically skipped text is never retried');
    assert.ok(!batch027PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch027PriorHeldIds.has(gradeRow.id),'historically held wordIds are never re-queued');
    assert.ok(!batch027PriorDeferred.has(gradeRow.id),'previous wording/tone deferrals are never reselected');
    assert.ok(!batch027PriorIds.has(gradeRow.id),'previously recorded wordIds are never reselected');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 027：32 条实时待办经逐项内容复核，4 条源轨/28 个切点与解码/哈希/离线检查均通过；历史保护未重试，未逐条人工听检');
  const sentenceBatch028=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-028-us-grade-examples');
  assert.ok(sentenceBatch028,'US-grade sentence batch 028 is recorded');
  assert.equal(sentenceBatch028.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch028.voice_id,'voice-00');
  assert.equal(sentenceBatch028.language,'en-US');
  assert.equal(sentenceBatch028.itemsConsidered,16);
  assert.equal(sentenceBatch028.eligibleRows,16);
  assert.equal(sentenceBatch028.clipsPublished,16);
  assert.equal(sentenceBatch028.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch028.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch028.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch028.generatedSourceClips,4);
  assert.equal(sentenceBatch028.decodedSourceClips,4);
  assert.equal(sentenceBatch028.individuallyHumanListened,false);
  assert.equal(sentenceBatch028.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch028.items.length,16);
  assert.equal(new Set(sentenceBatch028.items.map(item=>item.text)).size,16);
  assert.deepEqual(sentenceBatch028.selectionAudit.selectionByGrade,{'us-grade-6':4,'us-grade-7':4,'us-grade-8':4,'us-grade-9':4});
  assert.equal(sentenceBatch028.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,242);
  assert.equal(sentenceBatch028.selectionAudit.eligibleAfterHistoricalFiltering,140);
  assert.equal(sentenceBatch028.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch028.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch028.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(sentenceBatch028.selectionAudit.historicalProtectionCounts,{excludedHashes:78,skippedHashes:72,heldHashes:29,heldWordIds:29,deferredWordIds:33,deferredHashes:33,previouslyRecordedUSGradeIds:1620});
  assert.equal(sentenceBatch028.contentSafetyReview.candidateSentencesReviewed,16);
  assert.equal(sentenceBatch028.contentSafetyReview.newCandidatesCleared,16);
  assert.equal(sentenceBatch028.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch028.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch028.contentSafetyReview.individualTextDecisions.length,16);
  assert.equal(sentenceBatch028.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch028.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch028.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch028.contentSafetyReview.priorDeferredRowsRetried,0);
  assert.equal(sentenceBatch028.sourceTrackReports.length,4);
  assert.deepEqual(sentenceBatch028.sourceTrackReports.map(track=>track.index),[0,1,2,3]);
  assert.ok(sentenceBatch028.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified&&track.published===4));
  assert.equal(sentenceBatch028.sourceTrackReports.flatMap(track=>track.boundaryAudit).length,12);
  assert.ok(sentenceBatch028.sourceTrackReports.flatMap(track=>track.boundaryAudit).every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  assert.equal(sentenceBatch028.groupReports.length,4);
  assert.ok(sentenceBatch028.groupReports.every(group=>group.published===4&&group.skipped===0&&group.unsafeBoundaries===0&&group.safeCutsVerified));
  assert.equal(sentenceBatch028.audioVerification.individualFilesFfmpegDecoded,16);
  assert.equal(sentenceBatch028.audioVerification.pocketsphinxExactWordOrderAligned,16);
  assert.equal(sentenceBatch028.audioVerification.uniqueFileSha256,16);
  assert.equal(sentenceBatch028.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch028.audioVerification.sourceTracksFfmpegDecoded,4);
  assert.equal(sentenceBatch028.audioVerification.exactSourceTrackWordOrderMatched,4);
  assert.equal(sentenceBatch028.audioVerification.sourceCutBoundariesCheckedUsing20msRms,12);
  assert.equal(sentenceBatch028.audioVerification.originalOverThresholdBoundariesRejected,0);
  assert.equal(sentenceBatch028.audioVerification.recoverySourceTracks,0);
  const batch028PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch028.id);
  const batch028PriorExcluded=new Set(batch028PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch028PriorSkipped=new Set(batch028PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch028PriorHeld=new Set(batch028PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch028PriorHeldIds=new Set(batch028PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.wordId).filter(Boolean)));
  const batch028PriorDeferred=new Set(batch028PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  const batch028PriorIds=new Set(batch028PriorHistory.flatMap(batch=>(batch.items||[]).filter(item=>String(item.source||'').startsWith('us-grade:')).map(item=>item.source.slice('us-grade:'.length))));
  const batch028ReviewById=new Map(sentenceBatch028.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch028ReviewById.size,16);
  for(const item of sentenceBatch028.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-028 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch028ReviewById.get(gradeRow.id)?.decision,'cleared');
    assert.equal(batch028ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch028PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch028PriorSkipped.has(hash),'historically skipped text is never retried');
    assert.ok(!batch028PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch028PriorHeldIds.has(gradeRow.id),'historically held wordIds are never re-queued');
    assert.ok(!batch028PriorDeferred.has(gradeRow.id),'previous wording/tone deferrals are never reselected');
    assert.ok(!batch028PriorIds.has(gradeRow.id),'previously recorded wordIds are never reselected');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 028：16 条实时待办经逐项复核，4 条源轨/12 个切点与解码/哈希/离线检查均通过；历史保护未重试，未逐条人工听检');
  const sentenceBatch029=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-029-us-grade-examples');
  assert.ok(sentenceBatch029,'US-grade sentence batch 029 is recorded');
  assert.equal(sentenceBatch029.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch029.voice_id,'voice-00');
  assert.equal(sentenceBatch029.language,'en-US');
  assert.equal(sentenceBatch029.itemsConsidered,12);
  assert.equal(sentenceBatch029.eligibleRows,12);
  assert.equal(sentenceBatch029.clipsPublished,12);
  assert.equal(sentenceBatch029.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch029.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch029.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch029.generatedSourceClips,4);
  assert.equal(sentenceBatch029.decodedSourceClips,4);
  assert.equal(sentenceBatch029.individuallyHumanListened,false);
  assert.equal(sentenceBatch029.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch029.items.length,12);
  assert.equal(new Set(sentenceBatch029.items.map(item=>item.text)).size,12);
  assert.deepEqual(sentenceBatch029.selectionAudit.selectionByGrade,{'us-grade-6':3,'us-grade-7':2,'us-grade-8':4,'us-grade-9':3});
  assert.equal(sentenceBatch029.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,226);
  assert.equal(sentenceBatch029.selectionAudit.eligibleAfterHistoricalFiltering,124);
  assert.equal(sentenceBatch029.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch029.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch029.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(sentenceBatch029.selectionAudit.historicalProtectionCounts,{excludedHashes:78,skippedHashes:72,heldHashes:29,heldWordIds:29,deferredWordIds:33,deferredHashes:33,previouslyRecordedUSGradeIds:1636});
  assert.equal(sentenceBatch029.contentSafetyReview.candidateSentencesReviewed,12);
  assert.equal(sentenceBatch029.contentSafetyReview.newCandidatesCleared,12);
  assert.equal(sentenceBatch029.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch029.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch029.contentSafetyReview.individualTextDecisions.length,12);
  assert.equal(sentenceBatch029.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch029.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch029.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch029.contentSafetyReview.priorDeferredRowsRetried,0);
  assert.equal(sentenceBatch029.sourceTrackReports.length,4);
  assert.deepEqual(sentenceBatch029.sourceTrackReports.map(track=>track.index),[0,1,2,3]);
  assert.deepEqual(sentenceBatch029.sourceTrackReports.map(track=>track.published),[3,2,4,3]);
  assert.ok(sentenceBatch029.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch029.sourceTrackReports.flatMap(track=>track.boundaryAudit).length,8);
  assert.ok(sentenceBatch029.sourceTrackReports.flatMap(track=>track.boundaryAudit).every(boundary=>boundary.safe&&boundary.usedForPublishedCut&&boundary.minimum20msRms<=160));
  assert.equal(sentenceBatch029.groupReports.length,4);
  assert.deepEqual(sentenceBatch029.groupReports.map(group=>group.published),[3,2,4,3]);
  assert.ok(sentenceBatch029.groupReports.every(group=>group.published===group.expectedRows&&group.skipped===0&&group.unsafeBoundaries===0&&group.safeCutsVerified));
  assert.equal(sentenceBatch029.audioVerification.individualFilesFfmpegDecoded,12);
  assert.equal(sentenceBatch029.audioVerification.pocketsphinxExactWordOrderAligned,12);
  assert.equal(sentenceBatch029.audioVerification.uniqueFileSha256,12);
  assert.equal(sentenceBatch029.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch029.audioVerification.sourceTracksFfmpegDecoded,4);
  assert.equal(sentenceBatch029.audioVerification.exactSourceTrackWordOrderMatched,4);
  assert.equal(sentenceBatch029.audioVerification.sourceCutBoundariesCheckedUsing20msRms,8);
  assert.equal(sentenceBatch029.audioVerification.originalOverThresholdBoundariesRejected,0);
  assert.equal(sentenceBatch029.audioVerification.recoverySourceTracks,0);
  const batch029PriorHistory=sentenceManifest.generatedBatches.filter(batch=>batch.id!==sentenceBatch029.id);
  const batch029PriorExcluded=new Set(batch029PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch029PriorSkipped=new Set(batch029PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch029PriorHeld=new Set(batch029PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch029PriorHeldIds=new Set(batch029PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.wordId).filter(Boolean)));
  const batch029PriorDeferred=new Set(batch029PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  const batch029PriorIds=new Set(batch029PriorHistory.flatMap(batch=>(batch.items||[]).filter(item=>String(item.source||'').startsWith('us-grade:')).map(item=>item.source.slice('us-grade:'.length))));
  const batch029ReviewById=new Map(sentenceBatch029.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  assert.equal(batch029ReviewById.size,12);
  for(const item of sentenceBatch029.items){
    const hash=require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex');
    const id='s-'+hash.slice(0,16);
    const gradeRow=usExamples.find(word=>word.example.trim()===item.text);
    assert.ok(gradeRow,`batch-029 text is an exact US grade example: ${item.text}`);
    assert.equal(item.source,`us-grade:${gradeRow.id}`);
    assert.equal(item.clip,id);
    assert.equal(item.safe,true);
    assert.equal(recordings[item.text],id);
    assert.equal(item.alignment,'PocketSphinx exact token sequence');
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(batch029ReviewById.get(gradeRow.id)?.decision,'cleared');
    assert.equal(batch029ReviewById.get(gradeRow.id)?.textSha256,hash);
    assert.ok(!batch029PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch029PriorSkipped.has(hash),'historically skipped text is never retried');
    assert.ok(!batch029PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch029PriorHeldIds.has(gradeRow.id),'historically held wordIds are never re-queued');
    assert.ok(!batch029PriorDeferred.has(gradeRow.id),'previous wording/tone deferrals are never reselected');
    assert.ok(!batch029PriorIds.has(gradeRow.id),'previously recorded wordIds are never reselected');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${id}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${id}.mp3`));
  }
  console.log('✓ 例句批次 029：12 条实时待办逐项复核，4 条源轨/8 个切点与解码/哈希/离线检查均通过；历史保护未重试，未逐条人工听检');
  const sentenceBatch030=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-030-us-grade-examples');
  assert.ok(sentenceBatch030,'US-grade sentence batch 030 is recorded');
  assert.equal(sentenceBatch030.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch030.voice_id,'voice-00');
  assert.equal(sentenceBatch030.language,'en-US');
  assert.equal(sentenceBatch030.itemsConsidered,9);
  assert.equal(sentenceBatch030.eligibleRows,9);
  assert.equal(sentenceBatch030.clipsPublished,6);
  assert.equal(sentenceBatch030.skippedAfterSafetyChecks,0);
  assert.equal(sentenceBatch030.unsafeBoundaries,5);
  assert.deepEqual(sentenceBatch030.alignmentFailedGroups,[]);
  assert.equal(sentenceBatch030.generatedSourceClips,10);
  assert.equal(sentenceBatch030.decodedSourceClips,10);
  assert.equal(sentenceBatch030.individuallyHumanListened,false);
  assert.equal(sentenceBatch030.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch030.automatedKeywordFlagsAreSafetyVerdicts,false);
  assert.equal(sentenceBatch030.items.length,6);
  assert.deepEqual(sentenceBatch030.selectionAudit.selectionByGrade,{'us-grade-6':2,'us-grade-7':3,'us-grade-8':3,'us-grade-9':1});
  assert.equal(sentenceBatch030.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,214);
  assert.equal(sentenceBatch030.selectionAudit.eligibleAfterHistoricalFiltering,112);
  assert.equal(sentenceBatch030.selectionAudit.selectedForRecording,9);
  assert.equal(sentenceBatch030.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch030.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch030.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(sentenceBatch030.selectionAudit.historicalProtectionCounts,{excludedHashes:78,skippedHashes:72,heldHashes:29,heldWordIds:29,deferredHashes:33,deferredWordIds:33,previouslyRecordedUSGradeIds:1648});
  assert.equal(sentenceBatch030.contentSafetyReview.candidateSentencesReviewed,9);
  assert.equal(sentenceBatch030.contentSafetyReview.newCandidatesCleared,9);
  assert.equal(sentenceBatch030.contentSafetyReview.excludedCandidates,0);
  assert.deepEqual(sentenceBatch030.contentSafetyReview.excludedTextSha256,[]);
  assert.equal(sentenceBatch030.contentSafetyReview.individualTextDecisions.length,9);
  assert.equal(sentenceBatch030.contentSafetyReview.protectedPriorExclusionsRetried,0);
  assert.equal(sentenceBatch030.contentSafetyReview.protectedPriorSkipsRetried,0);
  assert.equal(sentenceBatch030.contentSafetyReview.priorHeldRowsRetried,0);
  assert.equal(sentenceBatch030.contentSafetyReview.priorDeferredRowsRetried,0);
  assert.equal(sentenceBatch030.heldRows.count,3);
  assert.deepEqual(sentenceBatch030.heldRows.items.map(item=>item.wordId).sort(),['school-us7-arrogant','school-us7-pneumonia','school-us8-untreated']);
  assert.ok(sentenceBatch030.heldRows.items.every(item=>item.decision==='held-no-publication'&&item.unconstrainedPocketSphinxHypothesis));
  assert.equal(sentenceBatch030.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch030.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(sentenceBatch030.sourceTrackReports.map(track=>track.published),[0,1,0,1,1,1,0,1,0,1]);
  assert.ok(sentenceBatch030.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  const batch030Boundaries=sentenceBatch030.sourceTrackReports.flatMap(track=>track.boundaryAudit);
  assert.equal(batch030Boundaries.length,8);
  assert.equal(batch030Boundaries.filter(boundary=>boundary.safe).length,3);
  assert.equal(batch030Boundaries.filter(boundary=>!boundary.safe).length,5);
  assert.equal(batch030Boundaries.filter(boundary=>boundary.usedForPublishedCut).length,2);
  assert.ok(batch030Boundaries.filter(boundary=>boundary.usedForPublishedCut).every(boundary=>boundary.safe&&boundary.minimum20msRms<=160));
  assert.equal(sentenceBatch030.groupReports.length,4);
  assert.deepEqual(sentenceBatch030.groupReports.map(group=>group.published),[2,2,1,1]);
  assert.deepEqual(sentenceBatch030.groupReports.map(group=>group.held),[1,1,1,0]);
  assert.deepEqual(sentenceBatch030.groupReports.map(group=>group.unsafeBoundaries),[1,1,2,1]);
  assert.ok(sentenceBatch030.groupReports.every(group=>group.exactTokenSequenceMatched&&group.skipped===0&&group.safeCutsVerified));
  assert.equal(sentenceBatch030.audioVerification.individualFilesFfmpegDecoded,6);
  assert.equal(sentenceBatch030.audioVerification.pocketsphinxExactWordOrderAligned,6);
  assert.equal(sentenceBatch030.audioVerification.uniqueFileSha256,6);
  assert.equal(sentenceBatch030.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,6);
  assert.equal(sentenceBatch030.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch030.audioVerification.sourceTracksFfmpegDecoded,10);
  assert.equal(sentenceBatch030.audioVerification.exactSourceTrackWordOrderMatched,10);
  assert.equal(sentenceBatch030.audioVerification.sourceCutBoundariesCheckedUsing20msRms,8);
  assert.equal(sentenceBatch030.audioVerification.safeSourceBoundariesFound,3);
  assert.equal(sentenceBatch030.audioVerification.publishedCutsUsingSafeBoundaries,2);
  assert.equal(sentenceBatch030.audioVerification.unsafeSourceBoundariesRejected,5);
  assert.equal(sentenceBatch030.audioVerification.recoverySourceTracks,6);
  assert.equal(sentenceBatch030.audioVerification.recognizerDisagreementCandidatesHeld,3);
  const batch030Index=sentenceManifest.generatedBatches.indexOf(sentenceBatch030);
  const batch030PriorHistory=sentenceManifest.generatedBatches.slice(0,batch030Index);
  const batch030PriorExcluded=new Set(batch030PriorHistory.flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
  const batch030PriorSkipped=new Set(batch030PriorHistory.flatMap(batch=>(batch.skippedItems||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch030PriorHeld=new Set(batch030PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.textSha256).filter(Boolean)));
  const batch030PriorHeldIds=new Set(batch030PriorHistory.flatMap(batch=>(batch.heldRows?.items||[]).map(item=>item.wordId).filter(Boolean)));
  const batch030PriorDeferred=new Set(batch030PriorHistory.flatMap(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).filter(item=>item.decision==='deferred').map(item=>item.wordId)));
  const batch030PriorIds=new Set(batch030PriorHistory.flatMap(batch=>(batch.items||[]).filter(item=>String(item.source||'').startsWith('us-grade:')).map(item=>item.source.slice('us-grade:'.length))));
  const batch030ReviewById=new Map(sentenceBatch030.contentSafetyReview.individualTextDecisions.map(item=>[item.wordId,item]));
  const batch030PublishedById=new Map(sentenceBatch030.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  const batch030HeldById=new Map(sentenceBatch030.heldRows.items.map(item=>[item.wordId,item]));
  assert.equal(batch030ReviewById.size,9);
  assert.equal(batch030PublishedById.size+batch030HeldById.size,9);
  for(const [wordId,review] of batch030ReviewById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    assert.ok(gradeRow,`batch-030 review ID is a real US-grade example: ${wordId}`);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    assert.equal(review.decision,'cleared');
    assert.equal(review.text,gradeRow.example.trim());
    assert.equal(review.textSha256,hash);
    assert.ok(!batch030PriorExcluded.has(hash),'historically content-excluded text is never retried');
    assert.ok(!batch030PriorSkipped.has(hash),'historically skipped text is never retried');
    assert.ok(!batch030PriorHeld.has(hash),'historically held text is never re-queued');
    assert.ok(!batch030PriorHeldIds.has(wordId),'historically held wordIds are never re-queued');
    assert.ok(!batch030PriorDeferred.has(wordId),'previous wording/tone deferrals are never reselected');
    assert.ok(!batch030PriorIds.has(wordId),'previously recorded wordIds are never reselected');
    const publishedItem=batch030PublishedById.get(wordId);
    const heldItem=batch030HeldById.get(wordId);
    if(heldItem){
      assert.equal(heldItem.text,gradeRow.example.trim());
      assert.equal(heldItem.textSha256,hash);
      const laterRelease=sentenceManifest.generatedBatches.slice(batch030Index+1).map(batch=>({batch,item:(batch.items||[]).find(item=>item.source===`us-grade:${wordId}`)})).find(entry=>entry.item);
      if(laterRelease){
        const {batch,item}=laterRelease;
        const clip=`s-${hash.slice(0,16)}`;
        assert.ok(batch.selectionAudit?.priorHeldRowsExplicitlyRetried>0,`later publication of held row has an explicit retry record: ${wordId}`);
        assert.equal(recordings[heldItem.text],clip);
        assert.equal(item.clip,clip);
        const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
        assert.equal(bytes.length,item.bytes);
        assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
        assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
      }else{
        assert.equal(recordings[heldItem.text],undefined);
        assert.ok(!fs.existsSync(path.join(dir,'media/voice',`s-${hash.slice(0,16)}.mp3`)));
        assert.ok(!cached.includes(`./media/voice/s-${hash.slice(0,16)}.mp3`));
      }
    }else{
      assert.ok(publishedItem,`reviewed selected item is either published or held: ${wordId}`);
      const clip=`s-${hash.slice(0,16)}`;
      assert.equal(publishedItem.text,gradeRow.example.trim());
      assert.equal(publishedItem.source,`us-grade:${wordId}`);
      assert.equal(publishedItem.clip,clip);
      assert.equal(recordings[publishedItem.text],clip);
      assert.equal(publishedItem.safe,true);
      assert.equal(publishedItem.alignment,'PocketSphinx exact token sequence');
      assert.equal(publishedItem.ffmpegDecoded,true);
      assert.equal(publishedItem.freePocketSphinxExactMatch,true);
      const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
      assert.equal(bytes.length,publishedItem.bytes);
      assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),publishedItem.sha256);
      assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
    }
  }
  const sentenceBatch031=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-031-us-grade-omission-followup');
  assert.ok(sentenceBatch031,'batch 031 records the omissions from the original 12-sentence plan');
  assert.equal(sentenceBatch031.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch031.voice_id,'voice-00');
  assert.equal(sentenceBatch031.language,'en-US');
  assert.equal(sentenceBatch031.itemsConsidered,3);
  assert.equal(sentenceBatch031.eligibleRows,3);
  assert.equal(sentenceBatch031.clipsPublished,2);
  assert.equal(sentenceBatch031.generatedSourceClips,10);
  assert.equal(sentenceBatch031.decodedSourceClips,10);
  assert.equal(sentenceBatch031.individuallyHumanListened,false);
  assert.equal(sentenceBatch031.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch031.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch031.sourceAudioGroups,[]);
  assert.deepEqual(sentenceBatch031.groupReports,[]);
  assert.equal(sentenceBatch031.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch031.sourceTrackReports.map(track=>track.index),[0,1,2,3,4,5,6,7,8,9]);
  assert.ok(sentenceBatch031.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch031.audioVerification.individualFilesFfmpegDecoded,2);
  assert.equal(sentenceBatch031.audioVerification.pocketsphinxExactWordOrderAligned,2);
  assert.equal(sentenceBatch031.audioVerification.uniqueFileSha256,2);
  assert.equal(sentenceBatch031.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,2);
  assert.equal(sentenceBatch031.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch031.audioVerification.sourceCutBoundariesCheckedUsing20msRms,0);
  assert.equal(sentenceBatch031.audioVerification.publishedCutsUsingSafeBoundaries,0);
  assert.equal(sentenceBatch031.audioVerification.recognizerDisagreementCandidatesHeld,1);
  assert.deepEqual(sentenceBatch031.selectionAudit.selectedWordIds,['school-us8-isolation','school-us9-penalise','school-us9-recognition']);
  assert.deepEqual(sentenceBatch031.selectionAudit.selectionByGrade,{'us-grade-8':1,'us-grade-9':2});
  assert.equal(sentenceBatch031.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,208);
  assert.equal(sentenceBatch031.selectionAudit.selectedForRecording,3);
  assert.equal(sentenceBatch031.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch031.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch031.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(sentenceBatch031.contentSafetyReview.candidateSentencesReviewed,3);
  assert.equal(sentenceBatch031.contentSafetyReview.newCandidatesCleared,3);
  assert.equal(sentenceBatch031.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch031.contentSafetyReview.individualTextDecisions.length,3);
  assert.equal(sentenceBatch031.heldRows.count,1);
  assert.deepEqual(sentenceBatch031.heldRows.items.map(item=>item.wordId),['school-us9-penalise']);
  assert.equal(sentenceBatch031.heldRows.items[0].auditedGeneratedTakes,5);
  assert.equal(sentenceBatch031.heldRows.items[0].unconstrainedHypotheses.length,5);
  assert.ok(sentenceBatch031.sourceTrackReports.filter(track=>track.wordId==='school-us9-penalise').every(track=>!track.freePocketSphinxExactMatch));
  assert.deepEqual([...new Set([...sentenceBatch030.selectionAudit.selectedWordIds,...sentenceBatch031.selectionAudit.selectedWordIds])].sort(),[
    'school-us6-expelled','school-us6-partisan','school-us7-arrogant','school-us7-ignorance','school-us7-pneumonia',
    'school-us8-isolation','school-us8-laziness','school-us8-miserable','school-us8-untreated',
    'school-us9-medication','school-us9-penalise','school-us9-recognition'
  ]);
  const batch031PublishedById=new Map(sentenceBatch031.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  const batch031Held=sentenceBatch031.heldRows.items[0];
  assert.deepEqual([...batch031PublishedById.keys()].sort(),['school-us8-isolation','school-us9-recognition']);
  for(const wordId of ['school-us8-isolation','school-us9-recognition']){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const item=batch031PublishedById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.safe,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.equal(recordings[batch031Held.text],undefined);
  assert.ok(!fs.existsSync(path.join(dir,'media/voice','s-886e9a798cdc42cf.mp3')));
  assert.ok(!cached.includes('./media/voice/s-886e9a798cdc42cf.mp3'));
  const sentenceBatch032=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-032-held-row-retries');
  assert.ok(sentenceBatch032,'batch 032 records explicitly requested standalone retries for previously held rows');
  assert.equal(sentenceBatch032.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch032.voice_id,'voice-00');
  assert.equal(sentenceBatch032.language,'en-US');
  assert.equal(sentenceBatch032.itemsConsidered,4);
  assert.equal(sentenceBatch032.eligibleRows,4);
  assert.equal(sentenceBatch032.clipsPublished,2);
  assert.equal(sentenceBatch032.generatedSourceClips,10);
  assert.equal(sentenceBatch032.decodedSourceClips,10);
  assert.equal(sentenceBatch032.individuallyHumanListened,false);
  assert.equal(sentenceBatch032.humanListeningReviewCompleted,false);
  assert.equal(sentenceBatch032.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch032.sourceAudioGroups,[]);
  assert.deepEqual(sentenceBatch032.groupReports,[]);
  assert.equal(sentenceBatch032.sourceTrackReports.length,10);
  assert.deepEqual(sentenceBatch032.sourceTrackReports.map(track=>track.index),Array.from({length:10},(_,i)=>i));
  assert.ok(sentenceBatch032.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch032.audioVerification.individualFilesFfmpegDecoded,2);
  assert.equal(sentenceBatch032.audioVerification.pocketsphinxExactWordOrderAligned,2);
  assert.equal(sentenceBatch032.audioVerification.uniqueFileSha256,2);
  assert.equal(sentenceBatch032.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,2);
  assert.equal(sentenceBatch032.audioVerification.individuallyHeardByHuman,false);
  assert.equal(sentenceBatch032.audioVerification.sourceCutBoundariesCheckedUsing20msRms,0);
  assert.equal(sentenceBatch032.audioVerification.recognizerDisagreementCandidatesHeld,2);
  assert.deepEqual(sentenceBatch032.selectionAudit.selectedWordIds,['school-us7-arrogant','school-us7-pneumonia','school-us8-untreated','school-us9-penalise']);
  assert.deepEqual(sentenceBatch032.selectionAudit.selectionByGrade,{'us-grade-7':2,'us-grade-8':1,'us-grade-9':1});
  assert.equal(sentenceBatch032.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,206);
  assert.equal(sentenceBatch032.selectionAudit.selectedForRecording,4);
  assert.equal(sentenceBatch032.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch032.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(sentenceBatch032.selectionAudit.priorHeldRowsExplicitlyRetried,4);
  assert.deepEqual(sentenceBatch032.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:4,deferred:0,previouslyRecorded:0});
  assert.deepEqual(sentenceBatch032.selectionAudit.priorHoldRowsRetried.map(row=>row.wordId),sentenceBatch032.selectionAudit.selectedWordIds);
  assert.ok(sentenceBatch032.selectionAudit.retryAuthorization.includes('user explicitly requested'));
  assert.equal(sentenceBatch032.contentSafetyReview.candidateSentencesReviewed,4);
  assert.equal(sentenceBatch032.contentSafetyReview.newCandidatesCleared,4);
  assert.equal(sentenceBatch032.contentSafetyReview.priorHeldRowsRetried,4);
  assert.equal(sentenceBatch032.heldRows.count,2);
  assert.deepEqual(sentenceBatch032.heldRows.items.map(item=>item.wordId),['school-us7-pneumonia','school-us9-penalise']);
  assert.ok(sentenceBatch032.heldRows.items.every(item=>item.auditedGeneratedTakes===3&&item.unconstrainedHypotheses.length===3));
  assert.ok(sentenceBatch032.sourceTrackReports.filter(track=>['school-us7-pneumonia','school-us9-penalise'].includes(track.wordId)).every(track=>!track.freePocketSphinxExactMatch));
  const batch032PublishedById=new Map(sentenceBatch032.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch032PublishedById.keys()].sort(),['school-us7-arrogant','school-us8-untreated']);
  for(const wordId of ['school-us7-arrogant','school-us8-untreated']){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const item=batch032PublishedById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.safe,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  for(const held of sentenceBatch032.heldRows.items){
    assert.equal(recordings[held.text],undefined);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
  }
  const sentenceBatch033=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-033-us-grade-example-corrections');
  assert.ok(sentenceBatch033,'batch 033 records exact text corrections and their audio decisions');
  assert.equal(sentenceBatch033.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch033.voice_id,'voice-00');
  assert.equal(sentenceBatch033.language,'en-US');
  assert.equal(sentenceBatch033.itemsConsidered,10);
  assert.equal(sentenceBatch033.eligibleRows,10);
  assert.equal(sentenceBatch033.clipsPublished,6);
  assert.equal(sentenceBatch033.generatedSourceClips,10);
  assert.equal(sentenceBatch033.decodedSourceClips,10);
  assert.equal(sentenceBatch033.individuallyHumanListened,false);
  assert.equal(sentenceBatch033.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch033.sourceAudioGroups,[]);
  assert.deepEqual(sentenceBatch033.groupReports,[]);
  assert.equal(sentenceBatch033.sourceTrackReports.length,10);
  assert.ok(sentenceBatch033.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch033.audioVerification.individualFilesFfmpegDecoded,6);
  assert.equal(sentenceBatch033.audioVerification.pocketsphinxExactWordOrderAligned,6);
  assert.equal(sentenceBatch033.audioVerification.uniqueFileSha256,6);
  assert.equal(sentenceBatch033.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,6);
  assert.equal(sentenceBatch033.audioVerification.sourceTracksFfmpegDecoded,10);
  assert.equal(sentenceBatch033.audioVerification.exactSourceTrackWordOrderMatched,10);
  assert.equal(sentenceBatch033.audioVerification.sourceCutBoundariesCheckedUsing20msRms,0);
  assert.equal(sentenceBatch033.audioVerification.recognizerDisagreementCandidatesHeld,4);
  assert.deepEqual(sentenceBatch033.selectionAudit.selectedWordIds,[
    'school-us6-outback','school-us6-testify','school-us6-crawling','school-us6-discharge','school-us6-truthful',
    'school-us6-trample','school-us7-variety','school-us7-impression','school-us7-memorize','school-us7-estimated'
  ]);
  assert.deepEqual(sentenceBatch033.selectionAudit.selectionByGrade,{'us-grade-6':6,'us-grade-7':4});
  assert.equal(sentenceBatch033.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,204);
  assert.equal(sentenceBatch033.selectionAudit.selectedForRecording,10);
  assert.equal(sentenceBatch033.selectionAudit.eligibleAfterHistoricalFiltering,100);
  assert.equal(sentenceBatch033.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch033.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(sentenceBatch033.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch033.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(sentenceBatch033.contentSafetyReview.candidateSentencesReviewed,10);
  assert.equal(sentenceBatch033.contentSafetyReview.newCandidatesCleared,10);
  assert.equal(sentenceBatch033.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch033.exampleCorrections.length,10);
  assert.equal(sentenceBatch033.heldRows.count,4);
  assert.deepEqual(sentenceBatch033.heldRows.items.map(item=>item.wordId),[
    'school-us6-discharge','school-us6-trample','school-us7-variety','school-us7-impression'
  ]);
  const batch033PublishedById=new Map(sentenceBatch033.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch033PublishedById.keys()].sort(),[
    'school-us6-crawling','school-us6-outback','school-us6-testify','school-us6-truthful',
    'school-us7-estimated','school-us7-memorize'
  ]);
  const correctionsById=new Map(sentenceBatch033.exampleCorrections.map(item=>[item.wordId,item]));
  const gradeExampleMigrations=wordbank.metadata.exampleTextMigrations;
  for(const correction of sentenceBatch033.exampleCorrections){
    const gradeRow=usExamples.find(word=>word.id===correction.wordId);
    const migration=gradeExampleMigrations[correction.wordId];
    const newHash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    assert.ok(gradeRow,`corrected example is a real US-grade row: ${correction.wordId}`);
    assert.equal(gradeRow.example,correction.to);
    assert.equal(migration.from,correction.from);
    assert.equal(migration.to,correction.to);
    assert.equal(correction.toSha256,newHash);
    assert.equal(correction.explicitMigrationRecorded,true);
    assert.equal(recordings[correction.from],undefined,'old malformed text does not borrow a voice clip');
  }
  for(const [wordId,item] of batch033PublishedById){
    const correction=correctionsById.get(wordId);
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const clip=`s-${require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex').slice(0,16)}`;
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.safe,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    assert.equal(correction.audioPublished,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  for(const held of sentenceBatch033.heldRows.items){
    assert.equal(recordings[held.text],undefined);
    assert.equal(correctionsById.get(held.wordId).audioPublished,false);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.ok(sentenceBatch033.sourceTrackReports.filter(track=>sentenceBatch033.heldRows.items.some(item=>item.wordId===track.wordId)).every(track=>!track.freePocketSphinxExactMatch));
  console.log('✓ 例句批次 033：修订 10 条残句/语法问题并登记旧安装迁移；6 条通过独立识别发布，4 条识别分歧暂缓；未逐条人工听检');
  console.log('✓ 例句批次 032：4 条历史暂缓项按用户要求单句重试；arrogant、untreated 通过双重识别并发布，pneumonia、penalise 仍识别分歧暂缓；未逐条人工听检');
  console.log('✓ 例句批次 031：补齐原 12 句中遗漏的 3 条；2 条双重识别通过并发布，penalise 的 5 次独立音频均识别分歧而暂缓；未逐条人工听检');
  console.log('✓ 例句批次 030：9 条当前待办逐项复核，6 条通过双识别并发布；3 条识别不一致保护暂缓，8 个边界中 5 个不安全切点拒绝；未逐条人工听检');
  const voiceQueue=spawnSync(process.execPath,['scripts/voice-queue.mjs'],{cwd:dir,encoding:'utf8'});
  assert.equal(voiceQueue.status,0,voiceQueue.stderr||voiceQueue.stdout);
  const queueSummary=JSON.parse(voiceQueue.stdout);
  assert.equal(queueSummary.uniqueRecordableSentences,19297);
  assert.equal(queueSummary.contentExcludedSentences,79);
  assert.equal(queueSummary.recordedRecordableSentences,19135);
  assert.equal(queueSummary.pendingRecordableSentences,162);
  assert.equal(queueSummary.eligiblePendingRecordableSentences,0);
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
  const fullSiteEligibleQueue=spawnSync(process.execPath,['scripts/voice-queue.mjs','--eligible'],{cwd:dir,encoding:'utf8'});
  assert.equal(fullSiteEligibleQueue.status,0,fullSiteEligibleQueue.stderr||fullSiteEligibleQueue.stdout);
  const fullSiteEligibleRows=fullSiteEligibleQueue.stdout.trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  assert.equal(fullSiteEligibleRows.length,queueSummary.eligiblePendingRecordableSentences);
  assert.equal(fullSiteEligibleRows.length,0,'the approved batch-053, 054, 055, and 056 takes are mapped; remaining pending full-site rows retain historical protection');
  assert.ok(fullSiteEligibleRows.every(row=>pendingTexts.has(row.text)),'eligible full-site sentences must be in the live pending queue');
  const conflictingQueueFlags=spawnSync(process.execPath,['scripts/voice-queue.mjs','--pending','--eligible'],{cwd:dir,encoding:'utf8'});
  assert.notEqual(conflictingQueueFlags.status,0);
  assert.match(conflictingQueueFlags.stderr,/Choose only one of --pending and --eligible/);
  const eligibleQueue=spawnSync(process.execPath,['scripts/us-grade-voice-audit.mjs','--eligible'],{cwd:dir,encoding:'utf8'});
  assert.equal(eligibleQueue.status,0,eligibleQueue.stderr||eligibleQueue.stdout);
  const eligibleRows=eligibleQueue.stdout.trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  assert.equal(eligibleRows.length,0,'the approved batch-054 lightly and batch-056 scholar takes are mapped; all remaining US-grade candidates are protected');
  assert.ok(eligibleRows.every(row=>row.type==='example'&&row.voice_id==='voice-00'&&row.language==='en-US'&&!row.existingExactFile));
  assert.ok(eligibleRows.every(row=>pendingTexts.has(row.text)),'strict candidates must be in the live exact-text pending queue');
  const eligibleHashes=new Set(eligibleRows.map(row=>require('node:crypto').createHash('sha256').update(row.text.trim()).digest('hex')));
  const protectedHashes=new Set();
  for(const batch of sentenceManifest.generatedBatches){
    for(const hash of batch.contentSafetyReview?.excludedTextSha256||[])protectedHashes.add(hash);
    for(const item of batch.skippedItems||[])if(item.textSha256)protectedHashes.add(item.textSha256);
    for(const item of batch.heldRows?.items||[])if(item.textSha256)protectedHashes.add(item.textSha256);
    for(const item of batch.selectionAudit?.oldCandidateReview?.decisions||[])if(item.decision==='deferred'&&item.textSha256)protectedHashes.add(item.textSha256);
    for(const item of batch.items||[])if(String(item.source||'').startsWith('us-grade:')&&item.text)protectedHashes.add(require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex'));
  }
  assert.ok([...eligibleHashes].every(hash=>!protectedHashes.has(hash)),'strict candidates must not overlap any historical skip, hold, deferral, or published exact text');
  const fullSiteProtectedHashes=new Set();
  const addProtectedText=item=>{
    if(item?.textSha256)fullSiteProtectedHashes.add(item.textSha256);
    else if(item?.text)fullSiteProtectedHashes.add(require('node:crypto').createHash('sha256').update(item.text.trim()).digest('hex'));
  };
  for(const batch of sentenceManifest.generatedBatches){
    for(const hash of batch.contentSafetyReview?.excludedTextSha256||[])fullSiteProtectedHashes.add(hash);
    for(const item of batch.skippedItems||[])addProtectedText(item);
    for(const item of batch.heldRows?.items||[])addProtectedText(item);
    for(const item of batch.selectionAudit?.oldCandidateReview?.decisions||[])if(item.decision==='deferred')addProtectedText(item);
    for(const item of batch.items||[])addProtectedText(item);
  }
  const fullSiteEligibleTexts=new Set(fullSiteEligibleRows.map(row=>row.text));
  assert.ok(pendingRows.filter(row=>!fullSiteEligibleTexts.has(row.text)).every(row=>fullSiteProtectedHashes.has(require('node:crypto').createHash('sha256').update(row.text.trim()).digest('hex'))||fs.existsSync(path.join(dir,row.file))),
    'each non-eligible pending sentence must be historically protected or have its deterministic exact-text file already present');
  assert.ok(fullSiteEligibleRows.every(row=>!fullSiteProtectedHashes.has(require('node:crypto').createHash('sha256').update(row.text.trim()).digest('hex'))&&!fs.existsSync(path.join(dir,row.file))),
    'each eligible pending sentence must be unprotected and lack an exact orphan audio file');
  const sentenceBatch034=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-034-us-grade-copy-corrections');
  const sentenceBatch035=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-035-us-grade-copy-correction-followup');
  assert.ok(sentenceBatch034,'batch 034 records twenty copy corrections and per-take audio decisions');
  assert.equal(sentenceBatch034.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch034.voice_id,'voice-00');
  assert.equal(sentenceBatch034.language,'en-US');
  assert.equal(sentenceBatch034.itemsConsidered,20);
  assert.equal(sentenceBatch034.eligibleRows,20);
  assert.equal(sentenceBatch034.clipsPublished,5);
  assert.equal(sentenceBatch034.generatedSourceClips,10);
  assert.equal(sentenceBatch034.decodedSourceClips,10);
  assert.equal(sentenceBatch034.individuallyHumanListened,false);
  assert.equal(sentenceBatch034.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch034.sourceAudioGroups,[]);
  assert.deepEqual(sentenceBatch034.groupReports,[]);
  assert.equal(sentenceBatch034.sourceTrackReports.length,10);
  assert.ok(sentenceBatch034.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.safeCutsVerified));
  assert.equal(sentenceBatch034.audioVerification.individualFilesFfmpegDecoded,5);
  assert.equal(sentenceBatch034.audioVerification.pocketsphinxExactWordOrderAligned,5);
  assert.equal(sentenceBatch034.audioVerification.uniqueFileSha256,5);
  assert.equal(sentenceBatch034.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,5);
  assert.equal(sentenceBatch034.audioVerification.sourceTracksFfmpegDecoded,10);
  assert.equal(sentenceBatch034.audioVerification.exactSourceTrackWordOrderMatched,10);
  assert.equal(sentenceBatch034.audioVerification.sourceCutBoundariesCheckedUsing20msRms,0);
  assert.equal(sentenceBatch034.audioVerification.recognizerDisagreementCandidatesHeld,5);
  assert.equal(sentenceBatch034.audioVerification.recordingLevelNormalizedFiles,3);
  assert.deepEqual(sentenceBatch034.selectionAudit.selectedWordIds,[
    'school-us6-gangster','school-us7-underwear','school-us7-laborer','school-us7-certainty',
    'school-us8-omelette','school-us8-interfere','school-us8-stockpile','school-us9-courgette',
    'school-us9-housework','school-us9-sightseeing'
  ]);
  assert.deepEqual(sentenceBatch034.selectionAudit.selectionByGrade,{'us-grade-6':1,'us-grade-7':3,'us-grade-8':3,'us-grade-9':3});
  assert.equal(sentenceBatch034.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,198);
  assert.equal(sentenceBatch034.selectionAudit.selectedForRecording,10);
  assert.equal(sentenceBatch034.selectionAudit.eligibleAfterHistoricalFiltering,90);
  assert.equal(sentenceBatch034.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch034.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(sentenceBatch034.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch034.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(sentenceBatch034.contentSafetyReview.candidateSentencesReviewed,20);
  assert.equal(sentenceBatch034.contentSafetyReview.newCandidatesCleared,20);
  assert.equal(sentenceBatch034.contentSafetyReview.excludedCandidates,0);
  assert.equal(sentenceBatch034.exampleCorrections.length,20);
  const batch034CorrectionsById=new Map(sentenceBatch034.exampleCorrections.map(item=>[item.wordId,item]));
  const batch034AttemptById=new Map(sentenceBatch034.sourceTrackReports.map(item=>[item.wordId,item]));
  for(const correction of sentenceBatch034.exampleCorrections){
    const gradeRow=usExamples.find(word=>word.id===correction.wordId);
    const migration=wordbank.metadata.exampleTextMigrations[correction.wordId];
    const newHash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    assert.ok(gradeRow,`batch-034 corrected example is a real US-grade row: ${correction.wordId}`);
    assert.equal(gradeRow.example,correction.to);
    assert.equal(migration.from,correction.from);
    assert.equal(migration.to,correction.to);
    assert.equal(correction.toSha256,newHash);
    assert.equal(correction.explicitMigrationRecorded,true);
    assert.equal(recordings[correction.from],undefined,'old malformed text is not mapped to a voice clip');
    if(correction.audioAttempted){
      assert.ok(batch034AttemptById.has(correction.wordId));
      if(correction.audioPublished){
        assert.equal(correction.audioDecision,'published-exact-recognition');
        assert.ok(recordings[correction.to]);
        assert.ok(!pendingTexts.has(correction.to));
      }else{
        assert.equal(correction.audioDecision,'held-recognizer-disagreement');
        assert.equal(recordings[correction.to],undefined);
        assert.ok(pendingTexts.has(correction.to));
      }
    }else{
      assert.equal(correction.audioDecision,'pending-next-live-queue-batch');
      const laterAttempt=sentenceBatch035?.exampleCorrections.find(item=>item.wordId===correction.wordId);
      if(laterAttempt?.audioPublished){
        assert.ok(recordings[correction.to]);
        assert.ok(!pendingTexts.has(correction.to));
      }else{
        assert.equal(recordings[correction.to],undefined);
        assert.ok(pendingTexts.has(correction.to));
      }
    }
  }
  const batch034PublishedById=new Map(sentenceBatch034.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch034PublishedById.keys()].sort(),[
    'school-us6-gangster','school-us7-certainty','school-us8-interfere','school-us9-housework','school-us9-sightseeing'
  ]);
  const normalizedBatch034Ids=new Set(['school-us7-certainty','school-us9-housework','school-us9-sightseeing']);
  for(const [wordId,item] of batch034PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const correction=batch034CorrectionsById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.safe,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    assert.equal(item.appliedGainDb,normalizedBatch034Ids.has(wordId)?4:0);
    assert.equal(correction.audioPublished,true);
    assert.equal(correction.audioDecision,'published-exact-recognition');
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  for(const held of sentenceBatch034.heldRows.items){
    assert.equal(recordings[held.text],undefined);
    assert.equal(batch034CorrectionsById.get(held.wordId).audioPublished,false);
    assert.equal(batch034CorrectionsById.get(held.wordId).audioDecision,'held-recognizer-disagreement');
    assert.equal(batch034AttemptById.get(held.wordId).freePocketSphinxExactMatch,false);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    const heldPath=`./media/voice/${clip}.mp3`;
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(heldPath));
    assert.ok(pendingTexts.has(held.text),'held exact text remains in the current recording queue');
  }
  assert.equal(sentenceBatch034.heldRows.count,5);
  assert.ok(sentenceBatch034.sourceTrackReports.filter(track=>sentenceBatch034.heldRows.items.some(item=>item.wordId===track.wordId)).every(track=>!track.freePocketSphinxExactMatch));
  console.log('✓ 例句批次 034：20 条文案精确迁移；10 条独立配音、5 条通过双重识别并校验音量后发布，5 条识别分歧暂缓；后续 10 条在批次 035 中 4 条通过、6 条暂缓');

  assert.ok(sentenceBatch035,'batch 035 follow-up audio decisions are recorded');
  assert.equal(sentenceBatch035.sourcePack,'us-grade-1-9');
  assert.equal(sentenceBatch035.voice_id,'voice-00');
  assert.equal(sentenceBatch035.language,'en-US');
  assert.equal(sentenceBatch035.itemsConsidered,10);
  assert.equal(sentenceBatch035.eligibleRows,10);
  assert.equal(sentenceBatch035.clipsPublished,4);
  assert.equal(sentenceBatch035.generatedSourceClips,10);
  assert.equal(sentenceBatch035.decodedSourceClips,10);
  assert.equal(sentenceBatch035.individuallyHumanListened,false);
  assert.equal(sentenceBatch035.unsafeBoundaries,0);
  assert.deepEqual(sentenceBatch035.sourceAudioGroups,[]);
  assert.equal(sentenceBatch035.productionEncoding,'FFmpeg libmp3lame, mono 44.1 kHz, 128 kbps; no gain or time edits.');
  assert.equal(sentenceBatch035.sourceTrackReports.length,10);
  assert.ok(sentenceBatch035.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.basicAudioMetricsPassed&&track.safeCutsVerified));
  assert.equal(sentenceBatch035.audioVerification.individualFilesFfmpegDecoded,4);
  assert.equal(sentenceBatch035.audioVerification.pocketsphinxExactWordOrderAligned,4);
  assert.equal(sentenceBatch035.audioVerification.uniqueFileSha256,4);
  assert.equal(sentenceBatch035.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,4);
  assert.equal(sentenceBatch035.audioVerification.sourceTracksFfmpegDecoded,10);
  assert.equal(sentenceBatch035.audioVerification.exactSourceTrackWordOrderMatched,10);
  assert.equal(sentenceBatch035.audioVerification.recognizerDisagreementCandidatesHeld,6);
  assert.equal(sentenceBatch035.audioVerification.finalMp3CandidatesEncoded,5);
  assert.equal(sentenceBatch035.audioVerification.finalMp3sDecoded,5);
  assert.equal(sentenceBatch035.audioVerification.finalMp3sPassingUnconstrainedRecognition,4);
  assert.equal(sentenceBatch035.audioVerification.recordingLevelNormalizedFiles,0);
  assert.deepEqual(sentenceBatch035.selectionAudit.selectedWordIds,[
    'school-us9-outwardly','school-us9-memorise','school-us9-caribbean','school-us9-pleasantly',
    'school-us9-authorise','school-us9-presidency','school-us9-jealously','school-us9-devastate',
    'school-us9-drinkable','school-us9-unnatural'
  ]);
  assert.equal(sentenceBatch035.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,193);
  assert.equal(sentenceBatch035.selectionAudit.selectedForRecording,10);
  assert.equal(sentenceBatch035.selectionAudit.eligibleAfterHistoricalFiltering,80);
  assert.equal(sentenceBatch035.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(sentenceBatch035.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(sentenceBatch035.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(sentenceBatch035.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(sentenceBatch035.contentSafetyReview.reviewReferenceBatch,'sentence-batch-034-us-grade-copy-corrections');
  assert.equal(sentenceBatch035.exampleCorrections.length,10);
  const batch035CorrectionsById=new Map(sentenceBatch035.exampleCorrections.map(item=>[item.wordId,item]));
  const batch035AttemptById=new Map(sentenceBatch035.sourceTrackReports.map(item=>[item.wordId,item]));
  for(const correction of sentenceBatch035.exampleCorrections){
    const gradeRow=usExamples.find(word=>word.id===correction.wordId);
    const migration=wordbank.metadata.exampleTextMigrations[correction.wordId];
    assert.ok(gradeRow,`batch-035 corrected example is a real US-grade row: ${correction.wordId}`);
    assert.equal(gradeRow.example,correction.to);
    assert.equal(migration.from,correction.from);
    assert.equal(migration.to,correction.to);
    assert.equal(correction.explicitMigrationRecorded,true);
    assert.equal(correction.audioAttempted,true);
    assert.equal(recordings[correction.from],undefined,'old malformed text is not mapped to a voice clip');
    if(correction.audioPublished){
      assert.equal(correction.audioDecision,'published-final-mp3-passed-validation');
      assert.ok(recordings[correction.to]);
      assert.ok(!pendingTexts.has(correction.to));
    }else{
      assert.ok(correction.audioDecision.startsWith('held-'));
      assert.equal(recordings[correction.to],undefined);
      assert.ok(pendingTexts.has(correction.to));
    }
  }
  const batch035PublishedById=new Map(sentenceBatch035.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch035PublishedById.keys()].sort(),[
    'school-us9-authorise','school-us9-caribbean','school-us9-memorise','school-us9-presidency'
  ]);
  for(const [wordId,item] of batch035PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.safe,true);
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    assert.equal(item.appliedGainDb,0);
    assert.equal(item.freeRecognitionOrthographicNormalizationUsed,['school-us9-authorise','school-us9-memorise'].includes(wordId));
    assert.equal(batch035CorrectionsById.get(wordId).audioPublished,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  for(const held of sentenceBatch035.heldRows.items){
    const attempt=batch035AttemptById.get(held.wordId);
    assert.equal(recordings[held.text],undefined);
    assert.equal(batch035CorrectionsById.get(held.wordId).audioPublished,false);
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`s-${held.textSha256.slice(0,16)}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/s-${held.textSha256.slice(0,16)}.mp3`));
    assert.ok(pendingTexts.has(held.text),'held exact text remains in the current recording queue');
    assert.ok(attempt);
    if(held.wordId==='school-us9-pleasantly'){
      assert.equal(attempt.freePocketSphinxExactMatch,true,'the WAV transcript matched before final MP3 encoding');
      assert.equal(attempt.publishedMp3Decoded,true);
      assert.equal(attempt.publishedMp3ExactTokenSequenceMatched,true);
      assert.equal(attempt.publishedMp3FreePocketSphinxExactMatch,false,'the final MP3 did not pass independent recognition');
    }else{
      assert.equal(attempt.freePocketSphinxExactMatch,false);
      assert.equal(attempt.publishedMp3Decoded,null);
    }
  }
  assert.equal(sentenceBatch035.heldRows.count,6);
  assert.equal(batch035AttemptById.get('school-us9-authorise').freePocketSphinxExactMatch,true);
  assert.equal(batch035AttemptById.get('school-us9-memorise').freePocketSphinxExactMatch,true);
  console.log('✓ 例句批次 035：沿用 v12 原文生成 10 条独立语音；4 条最终 MP3 通过解码、对齐、自由识别及音量检查并发布；6 条识别不一致暂缓；未逐条人工听检');

  assert.ok(usGradeExampleBatch036,'batch 036 records the historical-protection audit');
  assert.equal(usGradeExampleBatch036.sourcePack,'us-grade-1-9');
  assert.equal(usGradeExampleBatch036.voice_id,'voice-00');
  assert.equal(usGradeExampleBatch036.language,'en-US');
  assert.equal(usGradeExampleBatch036.itemsConsidered,10);
  assert.equal(usGradeExampleBatch036.eligibleRows,0,'no historically skipped row is eligible for publication');
  assert.equal(usGradeExampleBatch036.clipsPublished,0);
  assert.equal(usGradeExampleBatch036.generatedSourceClips,10);
  assert.equal(usGradeExampleBatch036.decodedSourceClips,10);
  assert.equal(usGradeExampleBatch036.individuallyHumanListened,false);
  assert.equal(usGradeExampleBatch036.unsafeBoundaries,0);
  assert.deepEqual(usGradeExampleBatch036.sourceAudioGroups,[]);
  assert.equal(usGradeExampleBatch036.sourceTrackReports.length,10);
  assert.ok(usGradeExampleBatch036.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.basicAudioMetricsPassed));
  assert.deepEqual(usGradeExampleBatch036.items,[],'historically skipped audio is never included in published manifest items');
  assert.equal(usGradeExampleBatch036.heldRows.count,10);
  assert.equal(usGradeExampleBatch036.audioVerification.productionMp3sPublished,0);
  assert.equal(usGradeExampleBatch036.audioVerification.historicallyProtectedCandidatesHeld,10);
  assert.equal(usGradeExampleBatch036.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,189);
  assert.equal(usGradeExampleBatch036.selectionAudit.historicallyProtectedPendingExamples,119);
  assert.equal(usGradeExampleBatch036.selectionAudit.eligibleAfterHistoricalFiltering,70);
  assert.equal(usGradeExampleBatch036.selectionAudit.selectedForRecording,0);
  assert.equal(usGradeExampleBatch036.selectionAudit.attemptedProtectedRows,10);
  assert.equal(usGradeExampleBatch036.selectionAudit.allAttemptedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch036.selectionAudit.allAttemptedRowsWereInTheStrictFilteredCandidatePool,false);
  assert.equal(usGradeExampleBatch036.selectionAudit.allAttemptedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch036.selectionAudit.selectedWordIds,[]);
  assert.deepEqual(usGradeExampleBatch036.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(usGradeExampleBatch036.selectionAudit.attemptedProtectedIntersections,{excluded:0,skipped:10,held:0,deferred:0,previouslyRecorded:0});
  const batch036AttemptById=new Map(usGradeExampleBatch036.sourceTrackReports.map(item=>[item.wordId,item]));
  for(const held of usGradeExampleBatch036.heldRows.items){
    const attempt=batch036AttemptById.get(held.wordId);
    const gradeRow=usExamples.find(word=>word.id===held.wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-036 attempted row is recorded: ${held.wordId}`);
    assert.equal(attempt.text,gradeRow.example.trim(),'audio target text must exactly match the current grade example');
    assert.equal(held.text,attempt.text);
    assert.equal(held.textSha256,hash);
    assert.deepEqual(held.priorProtection.categories,['skipped']);
    assert.ok(held.priorProtection.history.some(item=>item.batchId==='sentence-batch-016-us-grade-examples'));
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(attempt.publicationAllowed,false);
    assert.equal(attempt.publicationBlocker,'historical-skip-protection');
    assert.equal(attempt.published,0);
    assert.equal(attempt.decision,'held-historical-skip-protection-no-publication');
    const separatelyAuthorizedFreshLightly=held.wordId==='school-us4-lightly';
    const separatelyAuthorizedFreshScholar=held.wordId==='school-us4-scholar';
    const separatelyAuthorizedFreshTake=separatelyAuthorizedFreshLightly||separatelyAuthorizedFreshScholar;
    assert.equal(recordings[held.text],separatelyAuthorizedFreshTake?clip:undefined,`only the separately user-authorized fresh lightly/scholar take may map this historically skipped text: ${held.wordId}`);
    assert.equal(pendingTexts.has(held.text),!separatelyAuthorizedFreshTake,`historically skipped text stays queued unless separately user-authorized: ${held.wordId}`);
    const final=attempt.finalMp3Attempt;
    if(separatelyAuthorizedFreshLightly){
      assert.ok(final,'batch-036 records the distinct historical MP3 attempt');
      assert.equal(lightlyBatch054.items[0].sha256,lightlyFirstHash);
      assert.ok(cached.includes(`./media/voice/${clip}.mp3`),'the user-selected batch-054 take is cached offline');
      const currentPublishedBytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
      const currentPublishedHash=require('node:crypto').createHash('sha256').update(currentPublishedBytes).digest('hex');
      assert.equal(currentPublishedHash,lightlyFirstHash,'the production clip is the exact fresh user-selected batch-054 take');
      assert.notEqual(currentPublishedHash,final.sha256,'the protected batch-036 generated audio was not reused');
    }else if(separatelyAuthorizedFreshScholar){
      assert.ok(final,'batch-036 historical MP3 attempt remains recorded');
      assert.equal(scholarBatch056.items[0].sha256,scholarHash);
      assert.ok(cached.includes(`./media/voice/${clip}.mp3`),'only the exact user-approved batch-056 take is cached offline');
      const currentPublishedBytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
      const currentPublishedHash=require('node:crypto').createHash('sha256').update(currentPublishedBytes).digest('hex');
      assert.equal(currentPublishedHash,scholarHash,'the production clip is the exact fresh user-approved batch-056 take');
      assert.notEqual(currentPublishedHash,final.sha256,'the protected batch-036 generated audio was not reused');
      assert.notEqual(scholarAttempt.sourceFile,attempt.sourceFile,'the newly approved MP3 is independent from the batch-036 held source WAV');
    }else{
      assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)),`protected batch-036 audio must not be present: ${held.wordId}`);
      assert.ok(!cached.includes(`./media/voice/${clip}.mp3`),`protected batch-036 audio must not be cached: ${held.wordId}`);
    }
    if(final){
      assert.equal(final.decoded,true);
      assert.equal(final.constrainedExactTokenOrderMatched,true);
      assert.equal(final.basicAudioMetricsPassed,true);
      if(final.freeRecognitionMatched){
        assert.equal(attempt.audioValidationDecision,'all-audio-checks-passed-but-historically-protected');
      }else{
        assert.equal(attempt.audioValidationDecision,'final-mp3-recognition-or-quality-failed');
        assert.equal(final.freeRecognitionMatched,false);
      }
    }else{
      assert.equal(attempt.freePocketSphinxExactMatch,false);
      assert.equal(attempt.audioValidationDecision,'source-wav-checks-passed-but-free-recognition-disagreed');
    }
  }
  console.log('✓ 例句批次 036：10 条历史跳过录音仍禁止复用；lightly / scholar 仅映射到用户分别批准的新 MP3，批次 036 旧音频均未发布/缓存');

  assert.equal(usGradeExampleBatch037.sourcePack,'us-grade-1-9');
  assert.equal(usGradeExampleBatch037.voice_id,'voice-00');
  assert.equal(usGradeExampleBatch037.language,'en-US');
  assert.equal(usGradeExampleBatch037.itemsConsidered,5);
  assert.equal(usGradeExampleBatch037.eligibleRows,5);
  assert.equal(usGradeExampleBatch037.clipsPublished,4);
  assert.equal(usGradeExampleBatch037.generatedSourceClips,5);
  assert.equal(usGradeExampleBatch037.decodedSourceClips,5);
  assert.equal(usGradeExampleBatch037.individuallyHumanListened,false);
  assert.deepEqual(usGradeExampleBatch037.sourceAudioGroups,[]);
  assert.equal(usGradeExampleBatch037.sourceTrackReports.length,5);
  assert.ok(usGradeExampleBatch037.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.basicAudioMetricsPassed));
  assert.equal(usGradeExampleBatch037.sourceTrackReports.filter(track=>track.freePocketSphinxExactMatch).length,4);
  assert.equal(usGradeExampleBatch037.audioVerification.finalMp3CandidatesEncoded,4);
  assert.equal(usGradeExampleBatch037.audioVerification.finalMp3sDecoded,4);
  assert.equal(usGradeExampleBatch037.audioVerification.finalMp3sPassingConstrainedAlignment,4);
  assert.equal(usGradeExampleBatch037.audioVerification.finalMp3sPassingUnconstrainedRecognition,4);
  assert.equal(usGradeExampleBatch037.audioVerification.productionMp3sPublished,4);
  assert.equal(usGradeExampleBatch037.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,189);
  assert.equal(usGradeExampleBatch037.selectionAudit.eligibleAfterHistoricalFiltering,70);
  assert.equal(usGradeExampleBatch037.selectionAudit.selectedForRecording,5);
  assert.equal(usGradeExampleBatch037.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch037.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch037.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch037.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  const batch037AttemptById=new Map(usGradeExampleBatch037.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch037PublishedById=new Map(usGradeExampleBatch037.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch037PublishedById.keys()].sort(),[
    'school-us7-typhoid','school-us8-revolution','school-us8-threatening','school-us9-stimulant'
  ]);
  for(const [wordId,item] of batch037PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch037AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-037 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim(),'published audio text must exactly match the current grade example');
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.equal(usGradeExampleBatch037.heldRows.count,1);
  const batch037Held=usGradeExampleBatch037.heldRows.items[0];
  const honeymoonAttempt=batch037AttemptById.get('school-us8-honeymoon');
  const honeymoonClip=`s-${batch037Held.textSha256.slice(0,16)}`;
  assert.ok(honeymoonAttempt);
  assert.equal(batch037Held.text,'My aunt had a wonderful honeymoon.');
  assert.equal(honeymoonAttempt.freePocketSphinxExactMatch,false);
  assert.equal(honeymoonAttempt.unconstrainedPocketSphinxHypothesis,'my contact wonderful honeymoon');
  assert.equal(honeymoonAttempt.finalMp3Attempt,null,'a mismatched WAV is not encoded as a final MP3');
  assert.equal(batch037Held.reuseGeneratedTakeProhibited,true);
  assert.equal(recordings[batch037Held.text],undefined);
  assert.ok(pendingTexts.has(batch037Held.text));
  assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${honeymoonClip}.mp3`)));
  assert.ok(!cached.includes(`./media/voice/${honeymoonClip}.mp3`));
  console.log('✓ 例句批次 037：5 条实时严格候选分别独立生成；4 条最终 MP3 通过解码、精确对齐、音量及独立自由识别后发布，honeymoon 识别分歧暂缓且未编码或发布');

  assert.equal(usGradeExampleBatch038.sourcePack,'us-grade-1-9');
  assert.equal(usGradeExampleBatch038.voice_id,'voice-00');
  assert.equal(usGradeExampleBatch038.language,'en-US');
  assert.equal(usGradeExampleBatch038.itemsConsidered,10);
  assert.equal(usGradeExampleBatch038.eligibleRows,10);
  assert.equal(usGradeExampleBatch038.clipsPublished,3);
  assert.equal(usGradeExampleBatch038.generatedSourceClips,10);
  assert.equal(usGradeExampleBatch038.decodedSourceClips,10);
  assert.equal(usGradeExampleBatch038.individuallyHumanListened,false);
  assert.deepEqual(usGradeExampleBatch038.sourceAudioGroups,[]);
  assert.equal(usGradeExampleBatch038.sourceTrackReports.length,10);
  assert.ok(usGradeExampleBatch038.sourceTrackReports.every(track=>track.decoded&&track.exactTokenSequenceMatched&&track.basicAudioMetricsPassed));
  assert.equal(usGradeExampleBatch038.sourceTrackReports.filter(track=>track.freePocketSphinxExactMatch).length,3);
  assert.equal(usGradeExampleBatch038.audioVerification.finalMp3CandidatesEncoded,3);
  assert.equal(usGradeExampleBatch038.audioVerification.finalMp3sDecoded,3);
  assert.equal(usGradeExampleBatch038.audioVerification.finalMp3sPassingConstrainedAlignment,3);
  assert.equal(usGradeExampleBatch038.audioVerification.finalMp3sPassingUnconstrainedRecognition,3);
  assert.equal(usGradeExampleBatch038.audioVerification.recognizerDisagreementCandidatesHeld,7);
  assert.equal(usGradeExampleBatch038.audioVerification.productionMp3sPublished,3);
  assert.deepEqual(usGradeExampleBatch038.selectionAudit.selectedWordIds,[
    'school-us7-elaborate','school-us7-conclusion','school-us7-signpost','school-us7-shortness',
    'school-us6-probable','school-us6-visibly','school-us8-furthermore','school-us8-thereafter',
    'school-us9-similarly','school-us9-execution'
  ]);
  assert.equal(usGradeExampleBatch038.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,185);
  assert.equal(usGradeExampleBatch038.selectionAudit.eligibleAfterHistoricalFiltering,65);
  assert.equal(usGradeExampleBatch038.selectionAudit.selectedForRecording,10);
  assert.equal(usGradeExampleBatch038.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch038.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch038.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch038.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(usGradeExampleBatch038.contentSafetyReview.decisions.length,10);
  assert.ok(usGradeExampleBatch038.contentSafetyReview.decisions.every(item=>item.decision==='cleared-for-recording'&&item.reason));
  const batch038AttemptById=new Map(usGradeExampleBatch038.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch038PublishedById=new Map(usGradeExampleBatch038.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch038PublishedById.keys()].sort(),[
    'school-us6-probable','school-us7-conclusion','school-us7-shortness'
  ]);
  for(const [wordId,item] of batch038PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch038AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-038 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.equal(usGradeExampleBatch038.heldRows.count,7);
  for(const held of usGradeExampleBatch038.heldRows.items){
    const attempt=batch038AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt);
    assert.equal(attempt.freePocketSphinxExactMatch,false);
    assert.equal(attempt.finalMp3Attempt,null,'a WAV with mismatched independent recognition is never encoded as a production MP3');
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(recordings[held.text],undefined);
    assert.ok(pendingTexts.has(held.text),'held corrected text remains pending for future editorial review');
    assert.ok(!eligibleRows.some(row=>row.text===held.text),'historically held text is removed from the strict queue');
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
  }
  console.log('✓ 例句批次 038：48 条 v13 文案修订；10 条独立配音经解码/精确对齐/音量检查，3 条通过最终 MP3 自由识别发布，7 条识别分歧隔离且禁止复用');

  assert.equal(usGradeExampleBatch039.items.length,4);
  assert.equal(usGradeExampleBatch039.heldRows.count,6);
  assert.equal(usGradeExampleBatch039.sourceTrackReports.length,10);
  assert.equal(usGradeExampleBatch039.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,182);
  assert.equal(usGradeExampleBatch039.selectionAudit.eligibleAfterHistoricalFiltering,55);
  assert.equal(usGradeExampleBatch039.selectionAudit.selectedForRecording,10);
  assert.equal(usGradeExampleBatch039.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch039.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch039.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch039.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(usGradeExampleBatch039.contentSafetyReview.decisions.length,10);
  assert.ok(usGradeExampleBatch039.contentSafetyReview.decisions.every(item=>item.decision==='cleared-for-recording'&&item.reason));
  assert.deepEqual(usGradeExampleBatch039.audioVerification,{
    individualFilesFfmpegDecoded:4,pocketsphinxExactWordOrderAligned:4,uniqueFileSha256:4,
    unconstrainedPocketSphinxTranscriptsMatched:4,individuallyHeardByHuman:false,
    sourceTracksFfmpegDecoded:10,exactSourceTrackWordOrderMatched:10,sourceUnconstrainedRecognitionMatched:4,
    sourceCutBoundariesCheckedUsing20msRms:0,safeSourceBoundariesFound:0,publishedCutsUsingSafeBoundaries:0,
    unsafeSourceBoundariesRejected:0,recoverySourceTracks:0,standaloneGeneratedUtteranceAttempts:10,
    recognizerDisagreementCandidatesHeld:6,finalMp3CandidatesEncoded:4,finalMp3sDecoded:4,
    finalMp3sPassingConstrainedAlignment:4,finalMp3sPassingUnconstrainedRecognition:4,
    finalMp3sHeldAfterRecognition:6,recordingLevelNormalizedFiles:0,
    recordingLevelNormalizationMethod:'No gain adjustment; source WAVs and final MP3s were tested against fixed duration, peak, and RMS thresholds.',
    totalPublishedBytes:202462,productionMp3sPublished:4
  });
  const batch039AttemptById=new Map(usGradeExampleBatch039.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch039PublishedById=new Map(usGradeExampleBatch039.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch039PublishedById.keys()].sort(),[
    'school-us6-downfall','school-us6-wrongly','school-us7-protection','school-us7-suspicious'
  ]);
  for(const [wordId,item] of batch039PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch039AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-039 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(item.ffmpegDecoded,true);
    assert.equal(item.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.finalMp3Attempt.bytes,item.bytes);
    assert.equal(attempt.finalMp3Attempt.sha256,item.sha256);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.deepEqual(usGradeExampleBatch039.heldRows.items.map(item=>item.wordId).sort(),[
    'school-us6-cocktail','school-us6-contempt','school-us6-dreadful','school-us6-starving',
    'school-us8-raspberry','school-us8-settlement'
  ]);
  for(const held of usGradeExampleBatch039.heldRows.items){
    const attempt=batch039AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-039 source WAV audit exists for held row ${held.wordId}`);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.freePocketSphinxExactMatch,false);
    assert.equal(attempt.finalMp3Attempt,null,'a WAV with mismatched independent recognition is never encoded as a production MP3');
    assert.equal(held.sourceWavFreeRecognitionMatched,false);
    assert.equal(held.finalMp3FreeRecognitionMatched,null);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(recordings[held.text],undefined);
    assert.ok(pendingTexts.has(held.text),'held batch-039 text remains pending for future editorial review');
    assert.ok(!eligibleRows.some(row=>row.text===held.text),'historically held batch-039 text is removed from the strict queue');
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
  }
  console.log('✓ 例句批次 039：10 条独立配音均通过 WAV 检查，4 条通过最终 MP3 并发布；6 条自由识别不符未编码、映射或缓存');

  assert.equal(usGradeExampleBatch040.items.length,1);
  assert.equal(usGradeExampleBatch040.heldRows.count,9);
  assert.equal(usGradeExampleBatch040.sourceTrackReports.length,10);
  assert.equal(usGradeExampleBatch040.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,178);
  assert.equal(usGradeExampleBatch040.selectionAudit.wholeSitePendingRecordableSentences,186);
  assert.equal(usGradeExampleBatch040.selectionAudit.eligibleAfterHistoricalFiltering,45);
  assert.equal(usGradeExampleBatch040.selectionAudit.selectedForRecording,10);
  assert.equal(usGradeExampleBatch040.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch040.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch040.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch040.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(usGradeExampleBatch040.contentSafetyReview.decisions.length,10);
  assert.ok(usGradeExampleBatch040.contentSafetyReview.decisions.every(item=>item.decision==='cleared-for-recording'&&item.reason));
  assert.deepEqual(usGradeExampleBatch040.audioVerification,{
    individualFilesFfmpegDecoded:1,pocketsphinxExactWordOrderAligned:1,uniqueFileSha256:1,
    unconstrainedPocketSphinxTranscriptsMatched:1,individuallyHeardByHuman:false,
    sourceTracksFfmpegDecoded:10,exactSourceTrackWordOrderMatched:10,sourceUnconstrainedRecognitionMatched:1,
    sourceCutBoundariesCheckedUsing20msRms:0,safeSourceBoundariesFound:0,publishedCutsUsingSafeBoundaries:0,
    unsafeSourceBoundariesRejected:0,recoverySourceTracks:0,standaloneGeneratedUtteranceAttempts:10,
    recognizerDisagreementCandidatesHeld:9,finalMp3CandidatesEncoded:1,finalMp3sDecoded:1,
    finalMp3sPassingConstrainedAlignment:1,finalMp3sPassingUnconstrainedRecognition:1,
    finalMp3sHeldAfterRecognition:9,recordingLevelNormalizedFiles:0,
    recordingLevelNormalizationMethod:'No gain adjustment; source WAVs and final MP3s were tested against fixed duration, peak, and RMS thresholds.',
    totalPublishedBytes:67334,productionMp3sPublished:1
  });
  const batch040AttemptById=new Map(usGradeExampleBatch040.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch040PublishedById=new Map(usGradeExampleBatch040.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch040PublishedById.keys()],['school-us9-hypocrite']);
  for(const [wordId,item] of batch040PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch040AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-040 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.finalMp3Attempt.bytes,item.bytes);
    assert.equal(attempt.finalMp3Attempt.sha256,item.sha256);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.deepEqual(usGradeExampleBatch040.heldRows.items.map(item=>item.wordId).sort(),[
    'school-us7-ageless','school-us7-ideology','school-us7-intruder','school-us7-inspection',
    'school-us7-toothpaste','school-us7-ungodly','school-us8-bartender','school-us8-overboard',
    'school-us9-unfriendly'
  ].sort());
  for(const held of usGradeExampleBatch040.heldRows.items){
    const attempt=batch040AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-040 source WAV audit exists for held row ${held.wordId}`);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.freePocketSphinxExactMatch,false);
    assert.equal(attempt.finalMp3Attempt,null,'a WAV with mismatched independent recognition is never encoded as a production MP3');
    assert.equal(held.sourceWavFreeRecognitionMatched,false);
    assert.equal(held.finalMp3FreeRecognitionMatched,null);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(recordings[held.text],undefined);
    assert.ok(pendingTexts.has(held.text),'held batch-040 text remains pending for future editorial review');
    assert.ok(!eligibleRows.some(row=>row.text===held.text),'held batch-040 text is removed from the strict queue');
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
  }
  console.log('✓ 例句批次 040：10 条独立配音均通过 WAV 检查，1 条通过最终 MP3 并发布；9 条自由识别不符未编码、映射或缓存');

  assert.equal(usGradeExampleBatch041.items.length,3);
  assert.equal(usGradeExampleBatch041.heldRows.count,7);
  assert.equal(usGradeExampleBatch041.sourceTrackReports.length,10);
  assert.equal(usGradeExampleBatch041.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,177);
  assert.equal(usGradeExampleBatch041.selectionAudit.wholeSitePendingRecordableSentences,185);
  assert.equal(usGradeExampleBatch041.selectionAudit.eligibleAfterHistoricalFiltering,35);
  assert.equal(usGradeExampleBatch041.selectionAudit.selectedForRecording,10);
  assert.equal(usGradeExampleBatch041.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch041.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch041.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch041.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(usGradeExampleBatch041.contentSafetyReview.decisions.length,10);
  assert.ok(usGradeExampleBatch041.contentSafetyReview.decisions.every(item=>item.decision==='cleared-for-recording'&&item.reason));
  assert.deepEqual(usGradeExampleBatch041.audioVerification,{
    individualFilesFfmpegDecoded:3,pocketsphinxExactWordOrderAligned:3,uniqueFileSha256:3,
    unconstrainedPocketSphinxTranscriptsMatched:3,individuallyHeardByHuman:false,
    sourceTracksFfmpegDecoded:10,exactSourceTrackWordOrderMatched:9,sourceUnconstrainedRecognitionMatched:4,
    sourceCutBoundariesCheckedUsing20msRms:0,safeSourceBoundariesFound:0,publishedCutsUsingSafeBoundaries:0,
    unsafeSourceBoundariesRejected:0,recoverySourceTracks:0,standaloneGeneratedUtteranceAttempts:10,
    recognizerDisagreementCandidatesHeld:6,heldForMissingApprovedPronunciation:1,
    sourceWavsHeldBeforeFinalMp3Encoding:6,finalMp3CandidatesEncoded:4,finalMp3sDecoded:4,
    finalMp3sPassingConstrainedAlignment:4,finalMp3sPassingUnconstrainedRecognition:3,
    finalMp3sHeldAfterRecognition:1,recordingLevelNormalizedFiles:0,
    recordingLevelNormalizationMethod:'No gain adjustment; source WAVs and final MP3s were tested against fixed duration, peak, and RMS thresholds.',
    totalPublishedBytes:136383,productionMp3sPublished:3
  });
  const batch041AttemptById=new Map(usGradeExampleBatch041.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch041PublishedById=new Map(usGradeExampleBatch041.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch041PublishedById.keys()],['school-us6-brewery','school-us7-corruption','school-us7-battalion']);
  for(const [wordId,item] of batch041PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch041AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-041 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.finalMp3Attempt.bytes,item.bytes);
    assert.equal(attempt.finalMp3Attempt.sha256,item.sha256);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.deepEqual(usGradeExampleBatch041.heldRows.items.map(item=>item.wordId).sort(),[
    'school-us6-dropout','school-us6-flirting','school-us6-suppress','school-us7-checkpoint',
    'school-us8-labourer','school-us9-alcoholic','school-us9-sympathize'
  ].sort());
  const batch041SourceRecognitionHolds=usGradeExampleBatch041.heldRows.items.filter(item=>item.decision==='held-source-free-recognition-disagreement-no-publication');
  const batch041FinalRecognitionHolds=usGradeExampleBatch041.heldRows.items.filter(item=>item.decision==='held-final-mp3-free-recognition-disagreement-no-publication');
  const batch041DictionaryHolds=usGradeExampleBatch041.heldRows.items.filter(item=>item.decision==='held-missing-approved-pronunciation-no-publication');
  assert.equal(batch041SourceRecognitionHolds.length,5);
  assert.equal(batch041FinalRecognitionHolds.length,1);
  assert.equal(batch041DictionaryHolds.length,1);
  for(const held of usGradeExampleBatch041.heldRows.items){
    const attempt=batch041AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-041 source WAV audit exists for held row ${held.wordId}`);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(recordings[held.text],undefined);
    assert.ok(pendingTexts.has(held.text),'held batch-041 text remains pending for future review');
    assert.ok(!eligibleRows.some(row=>row.text===held.text),'held batch-041 text is removed from the strict queue');
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
    if(held.wordId==='school-us8-labourer'){
      assert.equal(attempt.exactTokenSequenceMatched,false);
      assert.deepEqual(attempt.missingApprovedCmuPronunciationTokens,["labourer's"]);
      assert.equal(attempt.finalMp3Attempt,null);
      assert.equal(held.sourceWavFreeRecognitionMatched,false);
      assert.equal(held.finalMp3FreeRecognitionMatched,null);
    }else if(held.wordId==='school-us6-suppress'){
      assert.equal(attempt.exactTokenSequenceMatched,true);
      assert.equal(attempt.freePocketSphinxExactMatch,true);
      assert.equal(attempt.finalMp3Attempt.decoded,true);
      assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
      assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
      assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,false);
      assert.equal(held.finalMp3FreeRecognitionMatched,false);
      assert.equal(held.finalMp3CandidateEncoded,true);
      assert.ok(attempt.finalMp3Attempt.file.startsWith('.tmp-voice/'),'failed final MP3 is recorded as staging-only metadata');
      assert.equal(attempt.publicationAllowed,false);
      assert.equal(attempt.publicationBlocker,'final-mp3-free-recognition-disagreement');
    }else{
      assert.equal(attempt.exactTokenSequenceMatched,true);
      assert.equal(attempt.freePocketSphinxExactMatch,false);
      assert.equal(attempt.finalMp3Attempt,null,'source recognizer disagreement does not produce a final MP3');
      assert.equal(held.sourceWavFreeRecognitionMatched,false);
      assert.equal(held.finalMp3FreeRecognitionMatched,null);
    }
  }
  console.log('✓ 例句批次 041：10 条独立 WAV 解码与音量通过，9 条受限对齐；3 条最终 MP3 全检通过并发布；5 条源识别、1 条 MP3 识别分歧及 1 条发音词典缺项均隔离');

  assert.equal(usGradeExampleBatch042.items.length,5);
  assert.equal(usGradeExampleBatch042.heldRows.count,5);
  assert.equal(usGradeExampleBatch042.sourceTrackReports.length,10);
  assert.equal(usGradeExampleBatch042.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,174);
  assert.equal(usGradeExampleBatch042.selectionAudit.wholeSitePendingRecordableSentences,182);
  assert.equal(usGradeExampleBatch042.selectionAudit.eligibleAfterHistoricalFiltering,25);
  assert.equal(usGradeExampleBatch042.selectionAudit.selectedForRecording,10);
  assert.equal(usGradeExampleBatch042.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch042.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch042.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch042.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(usGradeExampleBatch042.contentSafetyReview.decisions.length,10);
  assert.ok(usGradeExampleBatch042.contentSafetyReview.decisions.every(item=>item.decision==='cleared-for-recording'&&item.reason));
  assert.deepEqual(usGradeExampleBatch042.audioVerification,{
    individualFilesFfmpegDecoded:5,pocketsphinxExactWordOrderAligned:5,uniqueFileSha256:5,
    unconstrainedPocketSphinxTranscriptsMatched:5,individuallyHeardByHuman:false,
    sourceTracksFfmpegDecoded:10,exactSourceTrackWordOrderMatched:10,sourceUnconstrainedRecognitionMatched:5,
    sourceCutBoundariesCheckedUsing20msRms:0,safeSourceBoundariesFound:0,publishedCutsUsingSafeBoundaries:0,
    unsafeSourceBoundariesRejected:0,recoverySourceTracks:0,standaloneGeneratedUtteranceAttempts:10,
    recognizerDisagreementCandidatesHeld:5,heldForMissingApprovedPronunciation:0,
    sourceWavsHeldBeforeFinalMp3Encoding:5,finalMp3CandidatesEncoded:5,finalMp3sDecoded:5,
    finalMp3sPassingConstrainedAlignment:5,finalMp3sPassingUnconstrainedRecognition:5,
    finalMp3sHeldAfterRecognition:0,recordingLevelNormalizedFiles:0,
    recordingLevelNormalizationMethod:'No gain adjustment; source WAVs and final MP3s were tested against fixed duration, peak, and RMS thresholds.',
    totalPublishedBytes:197908,productionMp3sPublished:5
  });
  const batch042AttemptById=new Map(usGradeExampleBatch042.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch042PublishedById=new Map(usGradeExampleBatch042.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch042PublishedById.keys()],['school-us6-convict','school-us6-slaughter','school-us7-diarrhea','school-us7-cowardly','school-us8-paralyze']);
  for(const [wordId,item] of batch042PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch042AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-042 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.finalMp3Attempt.bytes,item.bytes);
    assert.equal(attempt.finalMp3Attempt.sha256,item.sha256);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.deepEqual(usGradeExampleBatch042.heldRows.items.map(item=>item.wordId).sort(),[
    'school-us6-ruinous','school-us6-strangle','school-us7-cigarette','school-us7-bulimia','school-us9-obituary'
  ].sort());
  for(const held of usGradeExampleBatch042.heldRows.items){
    const attempt=batch042AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-042 source WAV audit exists for held row ${held.wordId}`);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(attempt.freePocketSphinxExactMatch,false);
    assert.equal(attempt.finalMp3Attempt,null,'source recognizer disagreement does not produce a final MP3');
    assert.equal(held.sourceWavFreeRecognitionMatched,false);
    assert.equal(held.finalMp3FreeRecognitionMatched,null);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(recordings[held.text],undefined);
    assert.ok(pendingTexts.has(held.text),'held batch-042 text remains pending for future review');
    assert.ok(!eligibleRows.some(row=>row.text===held.text),'held batch-042 text is removed from the strict queue');
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
  }
  console.log('✓ 例句批次 042：10 条独立 WAV 解码、受限对齐和音量通过，5 条最终 MP3 全检通过发布；另 5 条独立识别不符隔离');

  assert.equal(usGradeExampleBatch043.items.length,3);
  assert.equal(usGradeExampleBatch043.heldRows.count,7);
  assert.equal(usGradeExampleBatch043.sourceTrackReports.length,10);
  assert.equal(usGradeExampleBatch043.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,169);
  assert.equal(usGradeExampleBatch043.selectionAudit.wholeSitePendingRecordableSentences,177);
  assert.equal(usGradeExampleBatch043.selectionAudit.eligibleAfterHistoricalFiltering,15);
  assert.equal(usGradeExampleBatch043.selectionAudit.historicallyProtectedPendingExamples,154);
  assert.equal(usGradeExampleBatch043.selectionAudit.selectedForRecording,10);
  assert.equal(usGradeExampleBatch043.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch043.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch043.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch043.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.equal(usGradeExampleBatch043.contentSafetyReview.decisions.length,10);
  assert.ok(usGradeExampleBatch043.contentSafetyReview.decisions.every(item=>item.decision==='cleared-for-recording'&&item.reason));
  assert.deepEqual(usGradeExampleBatch043.audioVerification,{
    individualFilesFfmpegDecoded:3,pocketsphinxExactWordOrderAligned:3,uniqueFileSha256:3,
    unconstrainedPocketSphinxTranscriptsMatched:3,individuallyHeardByHuman:false,
    sourceTracksFfmpegDecoded:10,exactSourceTrackWordOrderMatched:10,sourceUnconstrainedRecognitionMatched:4,
    sourceCutBoundariesCheckedUsing20msRms:0,safeSourceBoundariesFound:0,publishedCutsUsingSafeBoundaries:0,
    unsafeSourceBoundariesRejected:0,recoverySourceTracks:0,standaloneGeneratedUtteranceAttempts:10,
    recognizerDisagreementCandidatesHeld:7,heldForMissingApprovedPronunciation:0,
    sourceWavsHeldBeforeFinalMp3Encoding:6,finalMp3CandidatesEncoded:4,finalMp3sDecoded:4,
    finalMp3sPassingConstrainedAlignment:4,finalMp3sPassingUnconstrainedRecognition:3,
    finalMp3sHeldAfterRecognition:1,recordingLevelNormalizedFiles:0,
    recordingLevelNormalizationMethod:'No gain adjustment; source WAVs and final MP3s were tested against fixed duration, peak, and RMS thresholds.',
    totalPublishedBytes:162714,productionMp3sPublished:3
  });
  const batch043AttemptById=new Map(usGradeExampleBatch043.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch043PublishedById=new Map(usGradeExampleBatch043.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch043PublishedById.keys()],['school-us6-haunting','school-us7-holocaust','school-us7-primitive']);
  for(const [wordId,item] of batch043PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch043AttemptById.get(wordId);
    const hash=require('node:crypto').createHash('sha256').update(gradeRow.example.trim()).digest('hex');
    const clip=`s-${hash.slice(0,16)}`;
    assert.ok(attempt,`batch-043 source WAV audit exists for ${wordId}`);
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(attempt.text,item.text);
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.finalMp3Attempt.bytes,item.bytes);
    assert.equal(attempt.finalMp3Attempt.sha256,item.sha256);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.deepEqual(usGradeExampleBatch043.heldRows.items.map(item=>item.wordId).sort(),[
    'school-us5-gunshot','school-us6-conquest','school-us6-cripple','school-us7-dynamite',
    'school-us8-aggression','school-us8-guerrilla','school-us9-starvation'
  ].sort());
  for(const held of usGradeExampleBatch043.heldRows.items){
    const attempt=batch043AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-043 source WAV audit exists for held row ${held.wordId}`);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.uniqueSha256,true);
    assert.equal(attempt.appliedGainDb,0);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(recordings[held.text],undefined);
    assert.ok(pendingTexts.has(held.text),'held batch-043 text remains pending for future review');
    assert.ok(!eligibleRows.some(row=>row.text===held.text),'held batch-043 text is removed from the strict queue');
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
    if(held.wordId==='school-us6-conquest'){
      assert.equal(attempt.freePocketSphinxExactMatch,true);
      assert.equal(attempt.finalMp3Attempt.decoded,true);
      assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
      assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
      assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,false);
      assert.equal(held.sourceWavFreeRecognitionMatched,true);
      assert.equal(held.finalMp3FreeRecognitionMatched,false);
      assert.equal(held.finalMp3CandidateEncoded,true);
      assert.equal(attempt.publicationAllowed,false);
      assert.equal(attempt.publicationBlocker,'final-mp3-free-recognition-disagreement');
      assert.ok(attempt.finalMp3Attempt.file.startsWith('.tmp-voice/'),'failed final MP3 is isolated to a staging path');
    }else{
      assert.equal(attempt.freePocketSphinxExactMatch,false);
      assert.equal(attempt.finalMp3Attempt,null,'source recognizer disagreement does not produce a final MP3');
      assert.equal(held.sourceWavFreeRecognitionMatched,false);
      assert.equal(held.finalMp3FreeRecognitionMatched,null);
      assert.equal(held.finalMp3CandidateEncoded,false);
    }
  }
  console.log('✓ 例句批次 043：10 条独立 WAV 解码、受限对齐和音量通过；3 条最终 MP3 全检通过发布，6 条源识别及 1 条 MP3 识别分歧隔离');

  assert.equal(usGradeExampleBatch044.items.length,1);
  assert.equal(usGradeExampleBatch044.clipsPublished,1);
  assert.equal(usGradeExampleBatch044.heldRows.count,4);
  assert.equal(usGradeExampleBatch044.itemsConsidered,5);
  assert.equal(usGradeExampleBatch044.generatedSourceClips,4);
  assert.equal(usGradeExampleBatch044.decodedSourceClips,4);
  assert.equal(usGradeExampleBatch044.sourceTrackReports.length,5);
  assert.equal(usGradeExampleBatch044.selectionAudit.livePendingExamplesBeforeHistoricalFiltering,166);
  assert.equal(usGradeExampleBatch044.selectionAudit.wholeSitePendingRecordableSentences,174);
  assert.equal(usGradeExampleBatch044.selectionAudit.eligibleAfterHistoricalFiltering,5);
  assert.equal(usGradeExampleBatch044.selectionAudit.historicallyProtectedPendingExamples,161);
  assert.equal(usGradeExampleBatch044.selectionAudit.selectedForRecording,5);
  assert.equal(usGradeExampleBatch044.selectionAudit.allSelectedRowsWereExactCurrentlyPendingUsGradeExamples,true);
  assert.equal(usGradeExampleBatch044.selectionAudit.allSelectedRowsWereInTheStrictFilteredCandidatePool,true);
  assert.equal(usGradeExampleBatch044.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.deepEqual(usGradeExampleBatch044.selectionAudit.selectedProtectedIntersections,{excluded:0,skipped:0,held:0,deferred:0,previouslyRecorded:0});
  assert.deepEqual(usGradeExampleBatch044.contentSafetyReview.excludedTextSha256,[textHash('I got undressed and got into the warm bath.')]);
  assert.deepEqual(usGradeExampleBatch044.contentSafetyReview.excludedClipIds,[clipId('I got undressed and got into the warm bath.')]);
  assert.equal(usGradeExampleBatch044.contentSafetyReview.decisions.length,5);
  const batch044BlockedDecision=usGradeExampleBatch044.contentSafetyReview.decisions.find(item=>item.wordId==='school-us9-undressed');
  assert.equal(batch044BlockedDecision.decision,'blocked-by-speech-generation-tool-moderation');
  assert.ok(batch044BlockedDecision.reason.includes('Do not retry'));
  assert.deepEqual(usGradeExampleBatch044.audioVerification,{
    individualFilesFfmpegDecoded:1,pocketsphinxExactWordOrderAligned:1,uniqueFileSha256:1,
    unconstrainedPocketSphinxTranscriptsMatched:1,individuallyHeardByHuman:false,
    sourceTracksFfmpegDecoded:4,exactSourceTrackWordOrderMatched:4,sourceUnconstrainedRecognitionMatched:1,
    sourceCutBoundariesCheckedUsing20msRms:0,safeSourceBoundariesFound:0,publishedCutsUsingSafeBoundaries:0,
    unsafeSourceBoundariesRejected:0,recoverySourceTracks:0,standaloneGeneratedUtteranceAttempts:4,
    recognizerDisagreementCandidatesHeld:3,heldForMissingApprovedPronunciation:0,sourceWavsHeldBeforeFinalMp3Encoding:3,
    finalMp3CandidatesEncoded:1,finalMp3sDecoded:1,finalMp3sPassingConstrainedAlignment:1,
    finalMp3sPassingUnconstrainedRecognition:1,finalMp3sHeldAfterRecognition:0,
    recordingLevelNormalizedFiles:0,
    recordingLevelNormalizationMethod:'No gain adjustment; source WAVs and final MP3s were tested against fixed duration, peak, and RMS thresholds.',
    speechGenerationModerationBlocks:1,sourceWavsHeldForAudioLevelFailure:1,
    totalPublishedBytes:37659,productionMp3sPublished:1
  });
  const batch044AttemptById=new Map(usGradeExampleBatch044.sourceTrackReports.map(item=>[item.wordId,item]));
  const batch044PublishedById=new Map(usGradeExampleBatch044.items.map(item=>[item.source.slice('us-grade:'.length),item]));
  assert.deepEqual([...batch044PublishedById.keys()],['school-us9-imprisoned']);
  for(const [wordId,item] of batch044PublishedById){
    const gradeRow=usExamples.find(word=>word.id===wordId);
    const attempt=batch044AttemptById.get(wordId);
    const clip=clipId(gradeRow.example.trim());
    assert.equal(item.text,gradeRow.example.trim());
    assert.equal(item.clip,clip);
    assert.equal(recordings[item.text],clip);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.freePocketSphinxExactMatch,true);
    assert.equal(attempt.finalMp3Attempt.decoded,true);
    assert.equal(attempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
    assert.equal(attempt.finalMp3Attempt.freeRecognitionMatched,true);
    assert.equal(attempt.finalMp3Attempt.basicAudioMetricsPassed,true);
    const bytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
    assert.equal(bytes.length,item.bytes);
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),item.sha256);
    assert.ok(cached.includes(`./media/voice/${clip}.mp3`));
  }
  assert.deepEqual(usGradeExampleBatch044.heldRows.items.map(item=>item.wordId).sort(),[
    'school-us9-undressed','school-us9-battlefield','school-us9-diarrhoea','school-us9-paralysis'
  ].sort());
  for(const held of usGradeExampleBatch044.heldRows.items){
    const attempt=batch044AttemptById.get(held.wordId);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-044 audit report exists for ${held.wordId}`);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    assert.equal(attempt.publicationAllowed,false);
    assert.equal(recordings[held.text],undefined);
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
    assert.ok(!eligibleRows.some(row=>row.text===held.text));
    if(held.wordId==='school-us9-undressed'){
      assert.equal(attempt.generatedSourceFile,null);
      assert.equal(attempt.decoded,false);
      assert.equal(attempt.sourceOrigin,'speech-generation-tool-blocked-before-audio');
      assert.equal(attempt.publicationBlocker,'speech-generation-tool-content-moderation-blocked-before-audio');
      assert.equal(held.auditedGeneratedTakes,0);
      assert.equal(contentScreenExcludedTexts.includes(held.text),true);
      assert.equal(pendingTexts.has(held.text),false);
      assert.equal(held.decision,'held-content-moderation-blocked-no-audio-generated');
    }else{
      assert.equal(attempt.decoded,true);
      assert.equal(attempt.exactTokenSequenceMatched,true);
      assert.equal(attempt.uniqueSha256,true);
      assert.equal(attempt.appliedGainDb,0);
      assert.equal(attempt.freePocketSphinxExactMatch,false);
      assert.equal(attempt.finalMp3Attempt,null);
      assert.equal(held.sourceWavFreeRecognitionMatched,false);
      assert.equal(held.finalMp3CandidateEncoded,false);
      assert.ok(pendingTexts.has(held.text));
      if(held.wordId==='school-us9-paralysis')assert.equal(attempt.basicAudioMetricsPassed,false);
      else assert.equal(attempt.basicAudioMetricsPassed,true);
    }
  }
  console.log('✓ 例句批次 044：4 条独立 WAV 解码/受限对齐；1 条最终 MP3 全检通过，3 条识别/音量失败隔离；1 条审核阻止后未生成、未重试且禁设备 TTS');

  assert.equal(fullSentenceBatch045.items.length,1);
  assert.equal(fullSentenceBatch045.clipsPublished,1);
  assert.equal(fullSentenceBatch045.heldRows.count,4);
  assert.equal(fullSentenceBatch045.itemsConsidered,5);
  assert.equal(fullSentenceBatch045.sourceTrackReports.length,5);
  assert.equal(fullSentenceBatch045.selectionAudit.wholeSitePendingRecordableSentences,174);
  assert.equal(fullSentenceBatch045.selectionAudit.selectedForRecording,5);
  assert.equal(fullSentenceBatch045.selectionAudit.allSelectedRowsWereExactCurrentlyPendingExamples,true);
  assert.equal(fullSentenceBatch045.selectionAudit.allSelectedRowsHadNoMappedOrExistingExactFile,true);
  assert.equal(fullSentenceBatch045.audioVerification.sourceTracksFfmpegDecoded,5);
  assert.equal(fullSentenceBatch045.audioVerification.exactSourceTrackWordOrderMatched,5);
  assert.equal(fullSentenceBatch045.audioVerification.sourceUnconstrainedRecognitionMatched,1);
  assert.equal(fullSentenceBatch045.audioVerification.recognizerDisagreementCandidatesHeld,4);
  assert.equal(fullSentenceBatch045.audioVerification.finalMp3CandidatesEncoded,1);
  assert.equal(fullSentenceBatch045.audioVerification.productionMp3sPublished,1);
  const batch045AttemptBySource=new Map(fullSentenceBatch045.sourceTrackReports.map(item=>[item.source,item]));
  const batch045PublishedBySource=new Map(fullSentenceBatch045.items.map(item=>[item.source,item]));
  assert.deepEqual([...batch045PublishedBySource.keys()],['cet6:aggregate']);
  const aggregateItem=batch045PublishedBySource.get('cet6:aggregate');
  const aggregateAttempt=batch045AttemptBySource.get('cet6:aggregate');
  assert.equal(aggregateItem.text,'The aggregate production rose by ten percent last year.');
  assert.equal(aggregateItem.clip,clipId(aggregateItem.text));
  assert.equal(recordings[aggregateItem.text],aggregateItem.clip);
  assert.equal(aggregateAttempt.decoded,true);
  assert.equal(aggregateAttempt.exactTokenSequenceMatched,true);
  assert.equal(aggregateAttempt.basicAudioMetricsPassed,true);
  assert.equal(aggregateAttempt.freePocketSphinxExactMatch,true);
  assert.equal(aggregateAttempt.finalMp3Attempt.decoded,true);
  assert.equal(aggregateAttempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
  assert.equal(aggregateAttempt.finalMp3Attempt.basicAudioMetricsPassed,true);
  assert.equal(aggregateAttempt.finalMp3Attempt.freeRecognitionMatched,true);
  assert.deepEqual(aggregateAttempt.finalMp3Attempt.expectedTokens,aggregateAttempt.finalMp3Attempt.alignedTokens);
  assert.equal(aggregateAttempt.finalMp3Attempt.bytes,aggregateItem.bytes);
  assert.equal(aggregateAttempt.finalMp3Attempt.sha256,aggregateItem.sha256);
  const aggregateBytes=fs.readFileSync(path.join(dir,'media/voice',`${aggregateItem.clip}.mp3`));
  assert.equal(aggregateBytes.length,aggregateItem.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(aggregateBytes).digest('hex'),aggregateItem.sha256);
  assert.ok(cached.includes(`./media/voice/${aggregateItem.clip}.mp3`));
  assert.deepEqual(fullSentenceBatch045.heldRows.items.map(item=>item.source).sort(),[
    'cet6:manifest','cet6:composite','cet6:fir','ielts:steppe'
  ].sort());
  for(const held of fullSentenceBatch045.heldRows.items){
    const attempt=batch045AttemptBySource.get(held.source);
    const clip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(attempt,`batch-045 source WAV audit exists for ${held.source}`);
    assert.equal(attempt.decoded,true);
    assert.equal(attempt.exactTokenSequenceMatched,true);
    assert.equal(attempt.basicAudioMetricsPassed,true);
    assert.equal(attempt.freePocketSphinxExactMatch,false);
    assert.equal(attempt.finalMp3Attempt,null);
    assert.equal(held.reuseGeneratedTakeProhibited,true);
    if(held.source==='cet6:manifest'){
      assert.equal(held.text,manifestFreshText);
      assert.equal(pendingTexts.has(held.text),false,'the exact text left the pending queue only after the separate batch-055 approval');
      assert.equal(recordings[held.text],manifestFreshClip);
      assert.ok(cached.includes(`./media/voice/${clip}.mp3`),'the deterministic URL is cached for the new batch-055 bytes only');
      assert.equal(manifestFreshItem.sha256,manifestFreshSelectedHash);
      assert.notEqual(attempt.sourceFile,manifestFreshItem.sourceFile,'batch-045 source WAV was not reused for batch 055');
      const currentBytes=fs.readFileSync(path.join(dir,'media/voice',`${clip}.mp3`));
      assert.equal(require('node:crypto').createHash('sha256').update(currentBytes).digest('hex'),manifestFreshSelectedHash);
    }else{
      assert.ok(pendingTexts.has(held.text));
      assert.equal(recordings[held.text],undefined);
      assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${clip}.mp3`)));
      assert.ok(!cached.includes(`./media/voice/${clip}.mp3`));
    }
  }
  console.log('✓ 例句批次 045：4 条自由识别失败的旧 WAV 仍隔离；manifest 仅因批次 055 新录音另行获用户批准而映射，旧尝试未复用');

  const fullSentenceBatch046=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-046-full-pending-continuation');
  assert.ok(fullSentenceBatch046,'full pending exact-text sentence batch 046 audio and holds are recorded');
  assert.equal(fullSentenceBatch046.itemsConsidered,3);
  assert.equal(fullSentenceBatch046.eligibleRows,2);
  assert.equal(fullSentenceBatch046.items.length,1);
  assert.equal(fullSentenceBatch046.clipsPublished,1);
  assert.equal(fullSentenceBatch046.generatedSourceClips,4);
  assert.equal(fullSentenceBatch046.audioVerification.sourceTracksFfmpegDecoded,4);
  assert.equal(fullSentenceBatch046.audioVerification.exactSourceTrackWordOrderMatched,4);
  assert.equal(fullSentenceBatch046.audioVerification.sourceUnconstrainedRecognitionMatched,2);
  assert.equal(fullSentenceBatch046.audioVerification.recognizerDisagreementCandidatesHeld,3);
  assert.equal(fullSentenceBatch046.audioVerification.heldForMissingApprovedPronunciation,1);
  assert.equal(fullSentenceBatch046.audioVerification.finalMp3CandidatesEncoded,2);
  assert.equal(fullSentenceBatch046.audioVerification.finalMp3sDecoded,2);
  assert.equal(fullSentenceBatch046.audioVerification.finalMp3sPassingUnconstrainedRecognition,1);
  assert.equal(fullSentenceBatch046.audioVerification.productionMp3sPublished,1);
  assert.equal(fullSentenceBatch046.audioVerification.individuallyHeardByHuman,true);
  assert.equal(fullSentenceBatch046.audioVerification.humanApprovedProductionMp3s,1);
  assert.equal(fullSentenceBatch046.individuallyHumanListened,true);
  assert.equal(fullSentenceBatch046.humanListeningReviewCompleted,true);
  const batch046ManualReview=fullSentenceBatch046.humanListeningReview;
  assert.equal(batch046ManualReview.reviewDate,'2026-11-20');
  assert.equal(batch046ManualReview.reviewerType,'human');
  assert.equal(batch046ManualReview.method,'Manual playback of the exact published final MP3.');
  assert.equal(batch046ManualReview.scope,'published-production-mp3-only; unpublished/held attempts are not approved by this review.');
  assert.equal(batch046ManualReview.decision,'approved');
  assert.equal(batch046ManualReview.approvedItems.length,1);
  const approved046Review=batch046ManualReview.approvedItems[0];
  assert.equal(approved046Review.source,'ielts:aggregate');
  assert.equal(approved046Review.text,'The aggregate of these figures is 250.');
  assert.equal(approved046Review.textSha256,'eba0b5d44aef5c92b8d144add5ebfbfeb2a6f23788760fb66eee3762a18dba74');
  assert.equal(approved046Review.clip,'s-eba0b5d44aef5c92');
  assert.equal(approved046Review.file,'s-eba0b5d44aef5c92.mp3');
  assert.equal(approved046Review.bytes,52661);
  assert.equal(approved046Review.sha256,'d27ae0d67c4923455bd5c6584800023f8ac378795480ab2da841ab1fc1ebd3fe');
  assert.equal(approved046Review.decision,'approved');
  const batch046AttemptBySource=new Map(fullSentenceBatch046.sourceTrackReports.map(item=>[item.source,item]));
  const batch046PublishedBySource=new Map(fullSentenceBatch046.items.map(item=>[item.source,item]));
  assert.deepEqual([...batch046PublishedBySource.keys()],['ielts:aggregate']);
  const batch046Aggregate=batch046PublishedBySource.get('ielts:aggregate');
  const batch046AggregateAttempts=fullSentenceBatch046.sourceTrackReports.filter(item=>item.source==='ielts:aggregate');
  assert.equal(batch046Aggregate.text,'The aggregate of these figures is 250.');
  assert.equal(batch046Aggregate.clip,clipId(batch046Aggregate.text));
  assert.equal(recordings[batch046Aggregate.text],batch046Aggregate.clip);
  assert.ok(Object.values(wordbank.metadata.exampleTextMigrations||{}).some(migration=>migration.to===batch046Aggregate.text));
  assert.equal(batch046AggregateAttempts.length,2);
  assert.equal(batch046AggregateAttempts.find(item=>item.attemptId==='initial').publicationAllowed,false);
  assert.equal(batch046AggregateAttempts.find(item=>item.attemptId==='retry-01').publicationAllowed,true);
  const passing046AggregateAttempt=batch046AggregateAttempts.find(item=>item.attemptId==='retry-01');
  assert.equal(passing046AggregateAttempt.decoded,true);
  assert.equal(passing046AggregateAttempt.exactTokenSequenceMatched,true);
  assert.equal(passing046AggregateAttempt.basicAudioMetricsPassed,true);
  assert.equal(passing046AggregateAttempt.freePocketSphinxExactMatch,true);
  assert.equal(passing046AggregateAttempt.finalMp3Attempt.decoded,true);
  assert.equal(passing046AggregateAttempt.finalMp3Attempt.constrainedExactTokenOrderMatched,true);
  assert.equal(passing046AggregateAttempt.finalMp3Attempt.basicAudioMetricsPassed,true);
  assert.equal(passing046AggregateAttempt.finalMp3Attempt.freeRecognitionMatched,true);
  assert.equal(batch046Aggregate.spokenNumberReading,'250 -> two hundred and fifty (en-US); the exact source text and punctuation remain unchanged.');
  assert.deepEqual(passing046AggregateAttempt.finalMp3Attempt.alignedTokens,['the','aggregate','of','these','figures','is','two','hundred','fifty']);
  assert.deepEqual(passing046AggregateAttempt.finalMp3Attempt.freeRecognitionAcceptedTokenOrders[1],['the','aggregate','of','these','figures','is','two','hundred','and','fifty']);
  assert.equal(passing046AggregateAttempt.finalMp3Attempt.bytes,batch046Aggregate.bytes);
  assert.equal(passing046AggregateAttempt.finalMp3Attempt.sha256,batch046Aggregate.sha256);
  const batch046Bytes=fs.readFileSync(path.join(dir,'media/voice',`${batch046Aggregate.clip}.mp3`));
  assert.equal(batch046Bytes.length,batch046Aggregate.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(batch046Bytes).digest('hex'),batch046Aggregate.sha256);
  assert.ok(cached.includes(`./media/voice/${batch046Aggregate.clip}.mp3`));
  assert.deepEqual(fullSentenceBatch046.heldRows.items.map(item=>item.source).sort(),['gaokao:get','ielts:freudian'].sort());
  for(const held of fullSentenceBatch046.heldRows.items){
    const heldClip=`s-${held.textSha256.slice(0,16)}`;
    assert.ok(pendingTexts.has(held.text),`batch-046 held exact text remains pending for later eligible review: ${held.source}`);
    assert.equal(recordings[held.text],undefined);
    assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${heldClip}.mp3`)));
    assert.ok(!cached.includes(`./media/voice/${heldClip}.mp3`));
    assert.equal(held.reuseGeneratedTakeProhibited,true);
  }
  const batch046FreudianAttempts=fullSentenceBatch046.sourceTrackReports.filter(item=>item.source==='ielts:freudian');
  assert.equal(batch046FreudianAttempts.length,2);
  assert.ok(batch046FreudianAttempts.every(item=>item.decoded&&item.exactTokenSequenceMatched&&item.basicAudioMetricsPassed&&!item.freePocketSphinxExactMatch&&!item.finalMp3Attempt));
  assert.equal(batch046AttemptBySource.get('ielts:freudian').publicationAllowed,false);
  const batch046Get=fullSentenceBatch046.heldRows.items.find(item=>item.source==='gaokao:get');
  assert.equal(batch046Get.decision,'held-before-generation-missing-approved-pronunciation');
  assert.equal(batch046Get.audioGenerated,false);
  console.log('✓ 例句批次 046：aggregate 重试通过自动门槛及用户人工听检后发布；Freudian 两次识别分歧隔离，stallion’s 发音未批准故未生成');

  const backwardBatch047=usExampleSentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-047-us-grade-backward-correction');
  assert.ok(backwardBatch047,'batch 047 records the first individually reviewed deferred-example correction and its new audio');
  assert.equal(backwardBatch047.itemsConsidered,1);
  assert.equal(backwardBatch047.eligibleRows,1);
  assert.equal(backwardBatch047.clipsPublished,1);
  assert.equal(backwardBatch047.items.length,1);
  assert.equal(backwardBatch047.voice_id,'voice-00');
  assert.equal(backwardBatch047.language,'en-US');
  const backward047=backwardBatch047.items[0];
  assert.equal(backward047.source,'us-grade:school-us6-backward');
  assert.equal(backward047.text,'The athlete runs backward around the track.');
  assert.equal(backward047.textSha256,'16cbb43ce30feea4124529f34d7e51ebfd7d0b197c55fed23f4e40ebf2af463a');
  assert.equal(backward047.clip,'s-16cbb43ce30feea4');
  assert.equal(backward047.bytes,21333);
  assert.equal(backward047.sha256,'2d881523e7f9e36fb65eeff7ace576e7cfba4a66f890eaf9cf34d3224f94dccc');
  assert.equal(backward047.ffmpegDecoded,true);
  assert.equal(backward047.safe,true);
  assert.equal(backward047.freePocketSphinxExactMatch,true);
  assert.equal(backward047.freePocketSphinxHypothesis,'the athlete runs backward around the track');
  assert.equal(recordings[backward047.text],backward047.clip);
  assert.equal(backwardBatch047.audioVerification.individuallyHeardByHuman,true);
  assert.equal(backwardBatch047.audioVerification.humanApprovedProductionMp3s,1);
  assert.equal(backwardBatch047.humanListeningReview.decision,'approved');
  assert.equal(backwardBatch047.humanListeningReview.approvedItems[0].sha256,backward047.sha256);
  const backward047Bytes=fs.readFileSync(path.join(dir,'media/voice',`${backward047.clip}.mp3`));
  assert.equal(backward047Bytes.length,backward047.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(backward047Bytes).digest('hex'),backward047.sha256);
  assert.ok(cached.includes(`./media/voice/${backward047.clip}.mp3`));
  assert.ok(sentenceManifest.generatedBatches.flatMap(batch=>batch.selectionAudit?.oldCandidateReview?.decisions||[])
    .some(item=>item.decision==='deferred'&&item.text==='The athlete runs backward quickly around.'),
    'the old exact-text deferral remains in history; only the user-approved corrected text is released');
  console.log('✓ 例句批次 047：backward 文案经用户确认修订，独立 MP3 通过自动检查和用户听检后发布；旧文 defer 保护保留');

  const cascadeBatch048=sentenceManifest.generatedBatches.find(batch=>batch.id==='sentence-batch-048-us-grade-cascade-initial-correction-held');
  assert.ok(cascadeBatch048,'batch 048 records five isolated cascade candidate attempts that were held');
  assert.equal(cascadeBatch048.itemsConsidered,1);
  assert.equal(cascadeBatch048.eligibleRows,1);
  assert.equal(cascadeBatch048.clipsPublished,0);
  assert.equal(cascadeBatch048.items.length,0);
  assert.equal(cascadeBatch048.heldRows.count,1);
  assert.equal(cascadeBatch048.sourceTrackReports.length,5);
  assert.equal(cascadeBatch048.audioVerification.individualFilesFfmpegDecoded,5);
  assert.equal(cascadeBatch048.audioVerification.pocketsphinxExactWordOrderAligned,5);
  assert.equal(cascadeBatch048.audioVerification.unconstrainedPocketSphinxTranscriptsMatched,0);
  assert.equal(cascadeBatch048.audioVerification.recognizerDisagreementCandidatesHeld,5);
  assert.equal(cascadeBatch048.audioVerification.finalMp3CandidatesEncoded,0);
  assert.equal(cascadeBatch048.audioVerification.productionMp3sPublished,0);
  const interimCascadeText='The trail ended beside a small cascade in the forest.';
  const interimCascadeHash='30ad41f2bfaed493f73ae7f984cc50efb5a70f85d9c96b48a3a8b77677acd942';
  const interimCascadeClip='s-30ad41f2bfaed493';
  const expectedCascadeAttempts=[
    {sourceFile:'.tmp-voice/current-batch/cascade.mp3',bytes:26349,sha256:'04cb6abe6f45f05e676b7720a0039c0b23b9113f9bda20dd4a116d3e292b1e9f',hypothesis:'the trail and the design is small cascade of forest'},
    {sourceFile:'.tmp-voice/current-batch/cascade-attempt-02.mp3',bytes:24677,sha256:'8a626c8486aab1c094a8b75ec05bfa66278a2a1866663a3a9f5c5af783d0df6c',hypothesis:'the trail ended beside a small cascade of forest'},
    {sourceFile:'.tmp-voice/current-batch/cascade-attempt-03.mp3',bytes:25722,sha256:'7ef037bcde5c1f516b09a7dd57f8b3061ea13e0624435362d0a13d3b6f8aa866',hypothesis:'the tree landed beside a small cascade in a forest'},
    {sourceFile:'.tmp-voice/current-batch/cascade-attempt-04.mp3',bytes:26349,sha256:'83620c7517c5f9c73d315aa258ce4fde2fb6b42b883afc43fd306792bcd7cd93',hypothesis:'the trial ended beside a small cascade in the forest'},
    {sourceFile:'.tmp-voice/current-batch/cascade-attempt-05.mp3',bytes:26349,sha256:'77abd726d872990d674e493825ba69e2bdc8cacc3b03f63b92a27885d29e2c75',hypothesis:'the trail and the design is small cascade of forest'},
  ];
  assert.deepEqual(cascadeBatch048.sourceTrackReports.map(attempt=>({sourceFile:attempt.sourceFile,bytes:attempt.bytes,sha256:attempt.sha256,hypothesis:attempt.unconstrainedPocketSphinxHypothesis})),expectedCascadeAttempts);
  assert.ok(cascadeBatch048.sourceTrackReports.every(attempt=>attempt.text===interimCascadeText&&attempt.textSha256===interimCascadeHash&&attempt.clip===interimCascadeClip&&attempt.decoded&&attempt.exactTokenSequenceMatched&&attempt.basicAudioMetricsPassed&&!attempt.freePocketSphinxExactMatch&&attempt.finalMp3Attempt===null&&!attempt.published&&!attempt.publicationAllowed&&attempt.publicationBlocker==='unconstrained-free-recognition-mismatch'));
  assert.equal(new Set(cascadeBatch048.sourceTrackReports.map(attempt=>attempt.sha256)).size,5,'all isolated direct-MP3 attempts have unique file hashes');
  const heldCascade048=cascadeBatch048.heldRows.items[0];
  assert.equal(heldCascade048.wordId,'school-us6-cascade');
  assert.equal(heldCascade048.text,interimCascadeText);
  assert.equal(heldCascade048.textSha256,interimCascadeHash);
  assert.equal(heldCascade048.auditedGeneratedTakes,5);
  assert.equal(heldCascade048.reuseGeneratedTakeProhibited,true);
  assert.equal(recordings[interimCascadeText],undefined);
  assert.ok(!cached.includes(`./media/voice/${interimCascadeClip}.mp3`));
  assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${interimCascadeClip}.mp3`)));

  const cascadeOriginalText='The hikers watched the cascade from upstairs.';
  const cascadeFinalText='Water flowed over the rocks in a small cascade.';
  const cascadeMigration=wordbank.metadata.exampleTextMigrations['school-us6-cascade'];
  assert.equal(sourceRows.get('school-us6-cascade').example,cascadeFinalText);
  assert.equal(cascadeMigration.from,cascadeOriginalText);
  assert.equal(cascadeMigration.to,cascadeFinalText);
  const originalCascadeDeferralBatch=sentenceManifest.generatedBatches.find(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).some(item=>item.text===cascadeOriginalText));
  assert.equal(originalCascadeDeferralBatch?.id,'sentence-batch-022-us-grade-examples');
  const originalCascadeDeferral=originalCascadeDeferralBatch.selectionAudit.oldCandidateReview.decisions.find(item=>item.text===cascadeOriginalText);
  assert.equal(originalCascadeDeferral.decision,'deferred');
  assert.equal(originalCascadeDeferral.textSha256,'54c3655c81fa3b01e05b1c8632a7a7f9093a31a94b281a1c0c52e9b7e314cfbd');
  assert.equal(recordings[cascadeOriginalText],undefined);
  const originalCascadeClip='s-54c3655c81fa3b01';
  assert.ok(!cached.includes(`./media/voice/${originalCascadeClip}.mp3`));
  assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${originalCascadeClip}.mp3`)));

  const cascadeFinalItem=cascadeSentenceBatch049.items[0];
  assert.equal(cascadeSentenceBatch049.itemsConsidered,1);
  assert.equal(cascadeSentenceBatch049.eligibleRows,1);
  assert.equal(cascadeSentenceBatch049.clipsPublished,1);
  assert.equal(cascadeSentenceBatch049.voice_id,'voice-00');
  assert.equal(cascadeSentenceBatch049.language,'en-US');
  assert.equal(cascadeFinalItem.source,'us-grade:school-us6-cascade');
  assert.equal(cascadeFinalItem.text,cascadeFinalText);
  assert.equal(cascadeFinalItem.textSha256,'52a107c14ecff4bbdcdb676e361885d6eb070648f375236ca143cc98874d60ab');
  assert.equal(cascadeFinalItem.clip,'s-52a107c14ecff4bb');
  assert.equal(cascadeFinalItem.bytes,27185);
  assert.equal(cascadeFinalItem.sha256,'8cfb1833262d31ccaad841970f0f5d99b9e2f242b4732ba181b7999a690d86f6');
  assert.equal(cascadeFinalItem.durationSeconds,3.3204375);
  assert.equal(cascadeFinalItem.peakSample,19871);
  assert.equal(cascadeFinalItem.rms,3179.050351552765);
  assert.equal(cascadeFinalItem.ffmpegDecoded,true);
  assert.equal(cascadeFinalItem.safe,true);
  assert.equal(cascadeFinalItem.freePocketSphinxExactMatch,true);
  assert.equal(cascadeFinalItem.freePocketSphinxHypothesis,'water flowed over the rocks in a small cascade');
  assert.equal(cascadeFinalItem.manuallyHeardByUser,true);
  assert.equal(recordings[cascadeFinalText],cascadeFinalItem.clip);
  assert.equal(cascadeSentenceBatch049.audioVerification.individuallyHeardByHuman,true);
  assert.equal(cascadeSentenceBatch049.audioVerification.humanApprovedProductionMp3s,1);
  assert.equal(cascadeSentenceBatch049.humanListeningReview.decision,'approved');
  assert.equal(cascadeSentenceBatch049.humanListeningReview.approvedItems[0].sha256,cascadeFinalItem.sha256);
  const cascadeFinalBytes=fs.readFileSync(path.join(dir,'media/voice',`${cascadeFinalItem.clip}.mp3`));
  assert.equal(cascadeFinalBytes.length,cascadeFinalItem.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(cascadeFinalBytes).digest('hex'),cascadeFinalItem.sha256);
  assert.ok(cached.includes(`./media/voice/${cascadeFinalItem.clip}.mp3`));
  console.log('✓ 例句批次 048/049：cascade 中间文案五次独立录音均因自由识别分歧隔离且不复用；最终用户批准文案仅以新 MP3 通过自动检查和用户听检后发布；原 deferred 历史保留');

  const denselyText='Tall trees grow densely in the valley.';
  const denselyOldText='The painting is densely covered with colors.';
  const denselyMigration=wordbank.metadata.exampleTextMigrations['school-us6-densely'];
  assert.equal(sourceRows.get('school-us6-densely').example,denselyText);
  assert.equal(denselyMigration.from,denselyOldText);
  assert.equal(denselyMigration.to,denselyText);
  const oldDenselyDeferralBatch=sentenceManifest.generatedBatches.find(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).some(item=>item.text===denselyOldText));
  assert.equal(oldDenselyDeferralBatch?.id,'sentence-batch-022-us-grade-examples');
  const oldDenselyDeferral=oldDenselyDeferralBatch.selectionAudit.oldCandidateReview.decisions.find(item=>item.text===denselyOldText);
  assert.equal(oldDenselyDeferral.decision,'deferred');
  assert.equal(oldDenselyDeferral.textSha256,'e599146cce4cb37fb74445f6a3125334956467300ae8f6b803a71e0c3994f5e4');
  const oldDenselyClip='s-e599146cce4cb37f';
  assert.equal(recordings[denselyOldText],undefined);
  assert.ok(!cached.includes(`./media/voice/${oldDenselyClip}.mp3`));
  assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${oldDenselyClip}.mp3`)));
  assert.equal(denselyBatch050.itemsConsidered,1);
  assert.equal(denselyBatch050.eligibleRows,1);
  assert.equal(denselyBatch050.clipsPublished,1);
  assert.equal(denselyBatch050.voice_id,'voice-00');
  assert.equal(denselyBatch050.language,'en-US');
  assert.equal(denselyBatch050.selectionAudit.strictUSGradeCandidates,1);
  assert.deepEqual(denselyBatch050.selectionAudit.selectedSources,['us-grade:school-us6-densely']);
  assert.equal(denselyBatch050.selectionAudit.selectedProtectedIntersections.deferred,0);
  const denselyItem=denselyBatch050.items[0];
  assert.equal(denselyItem.source,'us-grade:school-us6-densely');
  assert.equal(denselyItem.text,denselyText);
  assert.equal(denselyItem.textSha256,'cd11f4f87451630c029c43822aeac63b9aebbdbd08b26e701f55ead4f1e66fa7');
  assert.equal(denselyItem.clip,'s-cd11f4f87451630c');
  assert.equal(denselyItem.bytes,18826);
  assert.equal(denselyItem.sha256,'6b47385148ba5edc413d71506afd767a71557dcd1b70ed7690d3cb80f327c792');
  assert.equal(denselyItem.durationSeconds,2.2988125);
  assert.equal(denselyItem.peakSample,25874);
  assert.equal(denselyItem.rms,3285.0655371088064);
  assert.equal(denselyItem.ffmpegDecoded,true);
  assert.equal(denselyItem.safe,true);
  assert.equal(denselyItem.freePocketSphinxExactMatch,true);
  assert.equal(denselyItem.freePocketSphinxHypothesis,'tall trees grow densely in the valley');
  assert.equal(denselyItem.manuallyHeardByUser,true);
  assert.equal(denselyBatch050.sourceTrackReports.length,1);
  assert.deepEqual(denselyBatch050.sourceTrackReports[0].alignedTokens,['tall','trees','grow','densely','in','the','valley']);
  assert.equal(denselyBatch050.sourceTrackReports[0].finalMp3Attempt.freeRecognitionMatched,true);
  assert.equal(denselyBatch050.audioVerification.individuallyHeardByHuman,true);
  assert.equal(denselyBatch050.audioVerification.humanApprovedProductionMp3s,1);
  assert.equal(denselyBatch050.humanListeningReview.decision,'approved');
  assert.equal(denselyBatch050.humanListeningReview.approvedItems[0].sha256,denselyItem.sha256);
  assert.equal(recordings[denselyText],denselyItem.clip);
  const denselyBytes=fs.readFileSync(path.join(dir,'media/voice',`${denselyItem.clip}.mp3`));
  assert.equal(denselyBytes.length,denselyItem.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(denselyBytes).digest('hex'),denselyItem.sha256);
  assert.ok(cached.includes(`./media/voice/${denselyItem.clip}.mp3`));
  console.log('✓ 例句批次 050：densely 新例句从严格候选队列单独生成，受限识别、独立词级对齐、自由识别、解码/音量与用户听检均通过；旧 deferred 保留');

  const dominateText='The old castle dominates the valley from its hilltop.';
  const dominateOldText='The big and powerful dog will dominate other small animals easily.';
  const dominateMigration=wordbank.metadata.exampleTextMigrations['school-us6-dominate'];
  assert.equal(sourceRows.get('school-us6-dominate').example,dominateText);
  assert.equal(dominateMigration.from,dominateOldText);
  assert.equal(dominateMigration.to,dominateText);
  const oldDominateDeferralBatch=sentenceManifest.generatedBatches.find(batch=>(batch.selectionAudit?.oldCandidateReview?.decisions||[]).some(item=>item.wordId==='school-us6-dominate'));
  assert.equal(oldDominateDeferralBatch?.id,'sentence-batch-022-us-grade-examples');
  const oldDominateDeferral=oldDominateDeferralBatch.selectionAudit.oldCandidateReview.decisions.find(item=>item.wordId==='school-us6-dominate');
  assert.equal(oldDominateDeferral.decision,'deferred');
  assert.equal(oldDominateDeferral.textSha256,'6f9777d081b1b97c4f25296a31f7cdc2b15e07744b0a9f7587524592db81f551');
  const oldDominateClip='s-6f9777d081b1b97c';
  assert.equal(recordings[dominateOldText],undefined);
  assert.ok(!cached.includes(`./media/voice/${oldDominateClip}.mp3`));
  assert.ok(!fs.existsSync(path.join(dir,'media/voice',`${oldDominateClip}.mp3`)));
  assert.equal(dominateBatch051.itemsConsidered,1);
  assert.equal(dominateBatch051.eligibleRows,1);
  assert.equal(dominateBatch051.clipsPublished,1);
  assert.equal(dominateBatch051.voice_id,'voice-00');
  assert.equal(dominateBatch051.language,'en-US');
  assert.equal(dominateBatch051.selectionAudit.strictUSGradeCandidates,1);
  assert.deepEqual(dominateBatch051.selectionAudit.selectedSources,['us-grade:school-us6-dominate']);
  assert.equal(dominateBatch051.selectionAudit.selectedProtectedIntersections.deferred,0);
  const dominateItem=dominateBatch051.items[0];
  assert.equal(dominateItem.source,'us-grade:school-us6-dominate');
  assert.equal(dominateItem.text,dominateText);
  assert.equal(dominateItem.textSha256,'dc38d86bf0f73b7edda41dfafd77a26435f6bb6d22588413798688ebabbb0038');
  assert.equal(dominateItem.clip,'s-dc38d86bf0f73b7e');
  assert.equal(dominateItem.bytes,26140);
  assert.equal(dominateItem.sha256,'7c3e16b06e6bb63e7ec2854dea4a5a1781d2fe734a8e169879fc3f51c1a28395');
  assert.equal(dominateItem.durationSeconds,3.19275);
  assert.equal(dominateItem.peakSample,24758);
  assert.equal(dominateItem.rms,3237.3121279689362);
  assert.equal(dominateItem.ffmpegDecoded,true);
  assert.equal(dominateItem.safe,true);
  assert.equal(dominateItem.freePocketSphinxExactMatch,true);
  assert.equal(dominateItem.freePocketSphinxHypothesis,'the old castle dominates the valley from its hilltop');
  assert.equal(dominateItem.manuallyHeardByUser,true);
  assert.equal(dominateBatch051.sourceTrackReports.length,1);
  assert.deepEqual(dominateBatch051.sourceTrackReports[0].alignedTokens,['the','old','castle','dominates','the','valley','from','its','hilltop']);
  assert.equal(dominateBatch051.sourceTrackReports[0].finalMp3Attempt.freeRecognitionMatched,true);
  assert.equal(dominateBatch051.audioVerification.individuallyHeardByHuman,true);
  assert.equal(dominateBatch051.audioVerification.humanApprovedProductionMp3s,1);
  assert.equal(dominateBatch051.humanListeningReview.decision,'approved');
  assert.equal(dominateBatch051.humanListeningReview.approvedItems[0].sha256,dominateItem.sha256);
  assert.equal(recordings[dominateText],dominateItem.clip);
  const dominateBytes=fs.readFileSync(path.join(dir,'media/voice',`${dominateItem.clip}.mp3`));
  assert.equal(dominateBytes.length,dominateItem.bytes);
  assert.equal(require('node:crypto').createHash('sha256').update(dominateBytes).digest('hex'),dominateItem.sha256);
  assert.ok(cached.includes(`./media/voice/${dominateItem.clip}.mp3`));
  console.log('✓ 例句批次 051：dominate 中性新例句按严格候选独立生成，受限识别、独立词级对齐、自由识别、解码/音量与用户听检通过；原 deferred 保留');

  const uniqueUSExampleTexts=new Set(usExamples.map(word=>word.example.trim()));
  const unmappedUSExampleTexts=[...uniqueUSExampleTexts].filter(text=>!Object.hasOwn(recordings,text));
  assert.equal(uniqueUSExampleTexts.size,1942);
  assert.equal(unmappedUSExampleTexts.length,236);
  const excludedUSExamples=unmappedUSExampleTexts.filter(text=>contentScreenExcludedTexts.includes(text));
  const recordableUnmappedUSExamples=unmappedUSExampleTexts.filter(text=>!contentScreenExcludedTexts.includes(text));
  assert.equal(excludedUSExamples.length,79);
  assert.equal(recordableUnmappedUSExamples.length,157);
  assert.ok(recordableUnmappedUSExamples.every(text=>pendingTexts.has(text)), 'every recordable unmapped US-grade example is queued for exact voice-00 recording');
  assert.ok(excludedUSExamples.every(text=>!pendingTexts.has(text)), 'content-screened examples are not offered for recording again');
  console.log('✓ 19,297 条可录完整句中 19,135 条有 voice-00 录音，162 条待录；美国年级还缺 236 条例句，其中 79 条语音排除、157 条可录待补；严格候选 0 条；471 个词典短语均有映射');
})().catch(e=>{console.error(e);process.exitCode=1;});
