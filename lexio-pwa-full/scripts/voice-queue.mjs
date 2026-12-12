// Produce the next recording batch from the shipped books instead of keeping
// a second copy of the wordbank. Duplicate sentences need only one MP3.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../',import.meta.url), read=p=>readFileSync(new URL(p,root),'utf8');
const html=read('index.html');
const clips=JSON.parse(html.match(/const selectedRecordings = (\{[\s\S]*?\});/)[1]);
const sentenceManifest=JSON.parse(read('media/voice/sentence-audio-manifest.json'));
const sha256=text=>createHash('sha256').update(String(text||'').trim()).digest('hex');
const contentExcludedSentenceHashes=new Set((sentenceManifest.generatedBatches||[]).flatMap(batch=>batch.contentSafetyReview?.excludedTextSha256||[]));
const isContentExcludedSentence=text=>contentExcludedSentenceHashes.has(sha256(text));
const historicalProtectedHashes={
  excluded:contentExcludedSentenceHashes,
  skipped:new Set(),
  held:new Set(),
  deferred:new Set(),
  recorded:new Set(),
};
function addHistoricalHash(set,item){
  if(item?.textSha256)set.add(item.textSha256);
  else if(item?.text)set.add(sha256(item.text));
}
for(const batch of sentenceManifest.generatedBatches||[]){
  for(const item of batch.skippedItems||[])addHistoricalHash(historicalProtectedHashes.skipped,item);
  for(const item of batch.heldRows?.items||[])addHistoricalHash(historicalProtectedHashes.held,item);
  for(const item of batch.selectionAudit?.oldCandidateReview?.decisions||[]){
    if(item.decision==='deferred')addHistoricalHash(historicalProtectedHashes.deferred,item);
  }
  for(const item of batch.items||[])if(item.text)historicalProtectedHashes.recorded.add(sha256(item.text));
}
const demo=vm.runInNewContext(html.match(/const SAMPLE_WORDS = (\[[\s\S]*?\n      \]);/)[1]);
const wordbank=JSON.parse(read('data/original-site-wordbank.json'));
const books=wordbank.books;
const phrases=JSON.parse(read('data/daily-conversation.json')).phrases;
const preservedMigrationTexts=new Set();
for(const migration of Object.values(wordbank.metadata.exampleTextMigrations||{})){
  const prior=Array.isArray(migration.from)?migration.from:[migration.from];
  for(const text of [...prior,...(migration.alsoFrom||[])])if(typeof text==='string'&&text.trim())preservedMigrationTexts.add(text.trim());
}
for(const retired of wordbank.metadata.retiredBundledWords||[]){
  if(typeof retired.example==='string'&&retired.example.trim())preservedMigrationTexts.add(retired.example.trim());
}
const sentences=new Map(),dictionaryFragments=new Map();
function add(target,text,source){
  text=text?.trim();if(!text||target.has(text))return;
  target.set(text,source);
}
function isDictionaryFragment(text){
  return text.startsWith('...')||(/^[a-z]/.test(text)&&!/[.!?]["'”)]?$/.test(text));
}
for(const {id,words} of [...books,{id:'demo',words:demo}]){
  const isUSGrade=/^us-grade-[1-9]$/.test(id);
  for(const {example,word} of words){const text=example?.trim();if(!text)continue;
    // Every existing US grade-pack example or usage phrase is queued for an
    // exact-text voice-00 recording; grade cards must never fall back to device TTS.
    // For other books, incomplete dictionary snippets stay phrase-only.
    add(!isUSGrade&&isDictionaryFragment(text)?dictionaryFragments:sentences,text,`${id}:${word}`);
  }
}
for(const p of phrases)add(sentences,p.en,`phrase:${p.id}`);
const contentExcludedRecordableSentences=[...sentences.keys()].filter(isContentExcludedSentence);
for(const text of contentExcludedRecordableSentences){
  if(Object.hasOwn(clips,text))throw Error(`Content-screened sentence must not have a recording map: ${text}`);
  sentences.delete(text);
}
const phraseOnly=[...dictionaryFragments].filter(([text])=>!sentences.has(text));
for(const [text,clip] of Object.entries(clips)){
  if(!sentences.has(text)&&!dictionaryFragments.has(text)&&!preservedMigrationTexts.has(text))throw Error(`Unmatched recording text: ${clip} (${text})`);
  if(!existsSync(new URL(`media/voice/${clip}.mp3`,root)))throw Error(`Missing recording file: ${clip} (${text})`);
}
const missing=[...sentences].filter(([text])=>!Object.hasOwn(clips,text));
const missingDictionaryPhrases=phraseOnly.filter(([text])=>!Object.hasOwn(clips,text));
const hasHistoricalProtection=text=>Object.values(historicalProtectedHashes).some(hashes=>hashes.has(sha256(text)));
const hasOrphanExactFile=text=>existsSync(new URL(`media/voice/s-${sha256(text).slice(0,16)}.mp3`,root));
const eligibleMissing=missing.filter(([text])=>!hasHistoricalProtection(text)&&!hasOrphanExactFile(text));
const summary={
  uniqueRecordableSentences:sentences.size,
  contentExcludedSentences:contentExcludedRecordableSentences.length,
  recordedRecordableSentences:sentences.size-missing.length,
  pendingRecordableSentences:missing.length,
  eligiblePendingRecordableSentences:eligibleMissing.length,
  uniqueDictionaryPhrases:phraseOnly.length,
  recordedDictionaryPhrases:phraseOnly.length-missingDictionaryPhrases.length,
  pendingDictionaryPhrases:missingDictionaryPhrases.length,
  missingMappedAudioFiles:0,
};
const pendingOnly=process.argv.includes('--pending');
const eligibleOnly=process.argv.includes('--eligible');
if(pendingOnly&&eligibleOnly)throw new Error('Choose only one of --pending and --eligible');
if(pendingOnly||eligibleOnly){
  const rows=pendingOnly?missing:eligibleMissing;
  for(const [text,source] of rows){const id=sha256(text).slice(0,16);
    console.log(JSON.stringify({voice_id:'voice-00',text,source,file:`media/voice/s-${id}.mp3`}));}
  if(pendingOnly&&missingDictionaryPhrases.length)console.error(JSON.stringify({
    note:'Dictionary fragments are reported separately and are not emitted as full-sentence jobs.',
    pendingDictionaryPhrases:missingDictionaryPhrases.length,
  }));
}else console.log(JSON.stringify(summary));
