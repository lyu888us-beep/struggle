'use strict';

/**
 * 多视图导航测试（v3）：首页菜单层级 + iOS 式推入动画 + 学习面板全屏锁定 + 三子面板。
 * 运行：node lexio-pwa-full/test/nav.test.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const htmlPath = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const swSource = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

const vc = new VirtualConsole(); // 吞掉应用脚本在 jsdom 环境的预期报错（fetch/IndexedDB 不存在）
vc.on('jsdomError', () => {});
vc.on('error', () => {});

const dom = new JSDOM(html, {
  url: 'http://localhost/',
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  virtualConsole: vc,
  beforeParse(window) {
    class MockAudio {
      constructor(src) { this.src = src; this.listeners = {}; window.__lastAudio = this; (window.__audioInstances ||= []).push(this); }
      addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
      emit(type) {
        const event = { type };
        if (typeof this['on' + type] === 'function') this['on' + type](event);
        (this.listeners[type] || []).forEach(callback => callback(event));
      }
      play() { return Promise.resolve(); }
      pause() {}
    }
    window.Audio = MockAudio;
    window.fetch = (url) => {
      if (String(url).includes('daily-conversation.json')) {
        const phrases = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'daily-conversation.json'), 'utf8'));
        return Promise.resolve({ ok:true, json:()=>Promise.resolve(phrases) });
      }
      return Promise.reject(new Error('Network disabled in test environment'));
    };
    window.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = ''; this.rate = 1; };
    window.__testVoices = [{ lang: 'en-US', name: 'Test US' }, { lang: 'en-GB', name: 'Test GB' }];
    window.speechSynthesis = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: () => window.__testVoices,
      addEventListener() {},
      resume() { this.paused = false; },
      cancel() { this.speaking = false; this.pending = false; },
      speak(utterance) {
        window.__speechCalls=(window.__speechCalls||0)+1;
        window.__lastUtterance = utterance;
        if (window.__failSpeech) throw new Error('simulated system TTS failure');
        this.speaking = true;
        if (utterance.onstart) utterance.onstart();
      },
    };
  },
});

const { window } = dom;
const doc = window.document;
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
// Visible copy only: strip <script>/<style> so code identifiers never count as UI text.
const visibleText = html
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ');
const scrollCalls = [];
Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
window.scrollTo = (_x, y) => { window.scrollY = Number(y) || 0; scrollCalls.push(window.scrollY); };

let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failed++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const activeViews = () =>
  [...doc.querySelectorAll('main > section[data-app-view]')].filter((s) => s.classList.contains('is-active'));
const viewNames = () => activeViews().map((s) => s.getAttribute('data-app-view'));
async function setHash(h) {
  window.location.hash = h;
  await sleep(60);
}
async function setHashSettled(h) {
  window.location.hash = h;
  await sleep(600); // 动画 470ms + 余量
}
function animClean() {
  const main = doc.getElementById('main');
  const leftover = [...doc.querySelectorAll('.anim-push-in,.anim-push-out,.anim-pop-in,.anim-pop-out,.anim-fade-in,.anim-fade-out')];
  return (
    !main.classList.contains('is-animating') &&
    !doc.body.classList.contains('view-anim-lock') &&
    leftover.length === 0
  );
}

(async () => {
  await sleep(200);

  // ---------- 1. 默认首页 ----------
  check('默认进入首页', doc.body.getAttribute('data-app-view') === 'home');
  check('首次访问不把未开始的默认卡误当作学习断点', window.localStorage.getItem('lexio.studyStarted') === null);
  check('首页分组激活', viewNames().every((v) => v === 'home') && viewNames().length >= 4,
    `active=${viewNames().length}`);
  check('首屏无动画残留', animClean());
  const cards = [...doc.querySelectorAll('.menu-card')];
  check('首页菜单卡片 = 6', cards.length === 6, `实际 ${cards.length}`);

  // ---------- 2. 底部导航 ----------
  const tabs = [...doc.querySelectorAll('#appTabbar a')];
  check('底部导航 5 个标签，含独立记录页', tabs.length === 5 && !!doc.querySelector('[data-tab=progress]'));
  check('首页标签默认高亮', tabs.find((t) => t.dataset.tab === 'home').classList.contains('is-current'));

  // ---------- 3. 进入学习：动画 + 全屏锁定 ----------
  await setHashSettled('#study');
  check('#study → 学习视图', doc.body.getAttribute('data-app-view') === 'study' &&
    doc.getElementById('study').classList.contains('is-active'));
  check('进入学习后开始保存本机学习断点', window.localStorage.getItem('lexio.studyStarted') === '1' &&
    !!window.localStorage.getItem('lexio.lastStudyWordId'));
  check('动画结束后无残留', animClean());
  check('无关板块已隐藏',
    !doc.getElementById('method').classList.contains('is-active') &&
    !doc.getElementById('pricing').classList.contains('is-active') &&
    !doc.getElementById('library').classList.contains('is-active'));
  check('学习分组只含学习一个 section',
    viewNames().length === 1 && viewNames()[0] === 'study', `active=${viewNames().join(',')}`);
  check('顶栏标签 = 学习', doc.getElementById('viewTopbarLabel').textContent === '学习');
  check('学习中底部“学习”高亮', tabs.find((t) => t.dataset.tab === 'study').classList.contains('is-current'));

  // ---------- 3b. 词卡 3D 翻面（背面=例句+读音） ----------
  const cardFlip = doc.getElementById('wordCardFlip');
  check('词卡翻面容器存在且初始朝正面', cardFlip && !cardFlip.classList.contains('is-flipped'));
  check('背面 = 例句 + 例句读音',
    !!doc.getElementById('cardBack') && !!doc.getElementById('studyExample') && !!doc.getElementById('exampleSpeak') &&
    doc.getElementById('cardBack').contains(doc.getElementById('studyExample')));
  doc.getElementById('studyCard').click();
  await sleep(30);
  check('点击卡片 → 翻到背面', cardFlip.classList.contains('is-flipped'));
  const audioBeforeApprovedWord=(window.__audioInstances||[]).length;
  const auditionEntry=window.__lexioStudy.current(), auditionOriginalWord=auditionEntry.word;
  auditionEntry.word='comfortable';
  doc.getElementById('studySpeak').click();
  const approvedWordAudio=window.__lastAudio;
  auditionEntry.word=auditionOriginalWord;
  check('用户确认的单词样音优先用本地 voice-00 MP3',
    !!approvedWordAudio && approvedWordAudio.src.endsWith('/media/voice/w-46fd05f35b5591e2.mp3') &&
    (window.__audioInstances||[]).length===audioBeforeApprovedWord+1);
  if(approvedWordAudio)approvedWordAudio.emit('ended');
  const audioBeforeQueueWord=(window.__audioInstances||[]).length;
  auditionEntry.word='persevere';
  doc.getElementById('studySpeak').click();
  const queueWordAudio=window.__lastAudio;
  auditionEntry.word=auditionOriginalWord;
  check('本批新生成的单词同样使用 voice-00 本地音频',
    !!queueWordAudio && queueWordAudio.src.endsWith('/media/voice/w-46459f9bd8c39ba7.mp3') &&
    (window.__audioInstances||[]).length===audioBeforeQueueWord+1);
  if(queueWordAudio)queueWordAudio.emit('ended');
  const usAudioCount=(window.__audioInstances||[]).length;
  const firstUsWord=window.__lexioStudy.current(), originalFirstUs=firstUsWord.us, originalFirstWord=firstUsWord.word;
  firstUsWord.word='system-test-word-one'; firstUsWord.us='https://example.invalid/us-voice-one.mp3';
  doc.getElementById('studySpeak').click();
  await sleep(30);
  const firstUsUtterance=window.__lastUtterance;
  const firstUsVoice=firstUsUtterance && firstUsUtterance.voice && firstUsUtterance.voice.name;
  const firstUsLang=firstUsUtterance && firstUsUtterance.lang;
  window.__testVoices=[{lang:'en-US',name:'Other US'}];
  window.__lexioStudy.goTo(1);
  const secondUsWord=window.__lexioStudy.current(), originalSecondUs=secondUsWord.us, originalSecondWord=secondUsWord.word;
  secondUsWord.word='system-test-word-two'; secondUsWord.us='https://example.invalid/us-voice-two.mp3';
  doc.getElementById('studySpeak').click();
  await sleep(30);
  const secondUsUtterance=window.__lastUtterance;
  const secondUsVoice=secondUsUtterance && secondUsUtterance.voice && secondUsUtterance.voice.name;
  check('不同词条的美式读音锁定同一 en-US 系统声音',
    firstUsLang==='en-US' && secondUsUtterance.lang==='en-US' && firstUsVoice==='Test US' &&
    secondUsVoice===firstUsVoice && (window.__audioInstances||[]).length===usAudioCount,
    `${firstUsVoice} → ${secondUsVoice}; audio requests=${(window.__audioInstances||[]).length-usAudioCount}`);
  firstUsWord.us=originalFirstUs; firstUsWord.word=originalFirstWord;
  secondUsWord.us=originalSecondUs; secondUsWord.word=originalSecondWord;
  window.__lexioStudy.goTo(0);
  doc.getElementById('studyCard').click(); await sleep(30); // restore the pre-test flipped state
  doc.querySelector('[data-accent="en-GB"]').click(); doc.querySelector('#studySpeak').click();
  check('英式录音入口不变',new URL(window.__lastAudio.src).searchParams.get('type')==='1');
  doc.querySelector('[data-accent="en-US"]').click();
  const fallbackTestWord=window.__lexioStudy.current(), fallbackOriginalWord=fallbackTestWord.word;
  fallbackTestWord.word='system-fallback-test';
  window.__failSpeech=true;
  doc.getElementById('studySpeak').click();
  const fallbackWordAudio=window.__lastAudio;
  check('系统美音无法启动时回退到 en-US 词典音频',
    !!fallbackWordAudio && new URL(fallbackWordAudio.src).searchParams.get('type')==='2');
  window.__failSpeech=false;
  const failedUtterance=window.__lastUtterance;
  window.__lexioStudy.goTo(1);
  const stickyTestWord=window.__lexioStudy.current(), stickyOriginalWord=stickyTestWord.word;
  stickyTestWord.word='system-fallback-sticky';
  doc.getElementById('studySpeak').click();
  check('美音回退后本会话不再逐词切换来源',
    new URL(window.__lastAudio.src).searchParams.get('type')==='2' && window.__lastUtterance===failedUtterance);
  fallbackTestWord.word=fallbackOriginalWord; stickyTestWord.word=stickyOriginalWord;
  window.__lexioStudy.goTo(0);
  doc.getElementById('studyCard').click(); await sleep(30); // restore the pre-test flipped state
  check('点发音按钮不触发翻面', cardFlip.classList.contains('is-flipped'));
  doc.getElementById('studyCard').click();
  await sleep(30);
  check('再点卡片 → 翻回正面', !cardFlip.classList.contains('is-flipped'));

  // 例句先尝试精确本地录音；无录音/播放失败时在同一次点击内调用 en-US 设备语音。
  const exampleSpeakButton = doc.getElementById('exampleSpeak');
  const audioCountBeforeSentence = (window.__audioInstances || []).length;
  Object.defineProperty(window.navigator,'serviceWorker',{configurable:true,value:{controller:{}}});
  exampleSpeakButton.click();
  await sleep(30);
  check('示例词库优先播放精确录音',!exampleSpeakButton.disabled && /media\/voice\/.+\.mp3$/.test(window.__lastAudio.src) && window.__audioInstances.length===audioCountBeforeSentence+1);
  window.__lastAudio.emit('ended');
  window.__lexioStudy.goTo(0);
  const fallbackExampleEntry=window.__lexioStudy.current();
  const savedExample=fallbackExampleEntry.example, savedExampleSource=fallbackExampleEntry.exampleSource;
  fallbackExampleEntry.example='This complete sentence has no matching recording yet.';
  fallbackExampleEntry.exampleSource='dictionary:test';
  window.__lexioStudy.goTo(0);
  const exampleAudioCount=(window.__audioInstances||[]).length;
  exampleSpeakButton.click();
  check('未录制的完整例句可用并明确标注设备 en-US 语音',
    !exampleSpeakButton.disabled && window.__lastUtterance?.text===fallbackExampleEntry.example &&
    (window.__audioInstances||[]).length===exampleAudioCount && window.__lastUtterance.lang==='en-US' &&
    exampleSpeakButton.textContent.includes('设备语音') && exampleSpeakButton.getAttribute('aria-label').includes('不是 voice-00 录音'));
  window.__lastUtterance?.onend?.();
  const blockedExample='Men who molest young boys must not be normalized.';
  fallbackExampleEntry.example=blockedExample;
  window.__lexioStudy.goTo(0);
  const audioBeforeBlocked=(window.__audioInstances||[]).length, utteranceBeforeBlocked=window.__lastUtterance;
  exampleSpeakButton.click();
  check('审核阻止短语及其嵌入句不会由设备语音兜底朗读',
    exampleSpeakButton.disabled && (window.__audioInstances||[]).length===audioBeforeBlocked &&
    window.__lastUtterance===utteranceBeforeBlocked);
  const batch044ModerationBlocked='I got undressed and got into the warm bath.';
  fallbackExampleEntry.example=batch044ModerationBlocked;
  window.__lexioStudy.goTo(0);
  const audioBeforeBatch044Blocked=(window.__audioInstances||[]).length, utteranceBeforeBatch044Blocked=window.__lastUtterance;
  exampleSpeakButton.click();
  check('批次044工具审核阻止的原文不会改走设备 TTS 兜底',
    exampleSpeakButton.disabled && (window.__audioInstances||[]).length===audioBeforeBatch044Blocked &&
    window.__lastUtterance===utteranceBeforeBatch044Blocked);
  fallbackExampleEntry.example=savedExample; fallbackExampleEntry.exampleSource=savedExampleSource;
  window.__lexioStudy.goTo(0);

  // 释义自测开关
  const meaningEl = doc.getElementById('studyMeaning');
  const hiddenBefore = meaningEl.classList.contains('is-hidden');
  doc.getElementById('revealMeaning').click();
  await sleep(20);
  check('显示释义按钮切换遮罩状态', meaningEl.classList.contains('is-hidden') !== hiddenBefore);
  doc.getElementById('revealMeaning').click();
  await sleep(20);
  check('隐藏释义按钮恢复遮罩', meaningEl.classList.contains('is-hidden') === hiddenBefore);

  // ---------- 3c. 左右滑动切词（只切卡，不冒充“已记住”） ----------
  function fire(type, target, x, y, pointerId = 1) {
    const event = new window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clientX', { value: x });
    Object.defineProperty(event, 'clientY', { value: y });
    Object.defineProperty(event, 'pointerId', { value: pointerId });
    Object.defineProperty(event, 'isPrimary', { value: true });
    Object.defineProperty(event, 'pointerType', { value: 'touch' });
    target.dispatchEvent(event);
  }
  doc.getElementById('nextWord').click(); // 确保 updateStudyCard 已用真实 bank 渲染
  await sleep(80);
  const pos0 = doc.getElementById('studyPosition').textContent;
  const known0 = parseInt((doc.getElementById('knownCount').textContent || '0').replace(/\D/g, ''), 10) || 0;
  fire('pointerdown', doc.getElementById('studyCard'), 300, 400);
  fire('pointermove', window, 220, 402);
  fire('pointermove', window, 120, 400);
  fire('pointerup', window, 120, 400);
  await sleep(520);
  const pos1 = doc.getElementById('studyPosition').textContent;
  check('左滑进入下一词', pos1 !== pos0, `${pos0} → ${pos1}`);
  check('左滑恰好记录一次', parseInt((doc.getElementById('knownCount').textContent || '0').replace(/\D/g, ''), 10) === known0 + 1,
    `known=${doc.getElementById('knownCount').textContent}`);
  // 滑动是纯导航：既不能标记已掌握，也不能把薄弱词从复习队列里删掉
  if (window.__lexioWeak) {
    const weakWord = (window.__lexioStudy.current() || {}).word;
    if (weakWord) {
      window.__lexioWeak.add(weakWord);
      const weakBefore = window.__lexioWeak.count();
      fire('pointerdown', doc.getElementById('studyCard'), 300, 400);
      fire('pointermove', window, 200, 400);
      fire('pointerup', window, 200, 400);
      await sleep(520);
      check('左滑移出待复习并记入掌握',
        window.__lexioWeak.count() === weakBefore - 1 && window.__lexioProgress.mastered().includes(weakWord),
        `weak ${weakBefore} → ${window.__lexioWeak.count()}`);
      fire('pointerdown', doc.getElementById('studyCard'), 200, 400);
      fire('pointermove', window, 300, 400);
      fire('pointerup', window, 300, 400);
      await sleep(520);
      window.__lexioWeak.remove(weakWord);
    }
  }
  check('左滑未误触发翻面', !cardFlip.classList.contains('is-flipped'));
  fire('pointerdown', doc.getElementById('studyCard'), 120, 400);
  fire('pointermove', window, 220, 398);
  fire('pointermove', window, 320, 400);
  fire('pointerup', window, 320, 400);
  await sleep(520);
  check('右滑 → 回到上一张词卡', doc.getElementById('studyPosition').textContent === pos0,
    `${pos1} → ${doc.getElementById('studyPosition').textContent}`);
  fire('pointerdown', doc.getElementById('studyCard'), 200, 400);
  fire('pointermove', window, 190, 400);
  fire('pointerup', window, 190, 400);
  await sleep(260);
  check('小幅拖动不切词不翻面', doc.getElementById('studyPosition').textContent === pos0 &&
    !cardFlip.classList.contains('is-flipped'));
  // “记住了”是唯一计入掌握的动作，并同步首页与记忆面板的真实数字
  doc.getElementById('knownWord').click();
  await sleep(80);
  const masteredNow = window.__lexioProgress ? window.__lexioProgress.mastered().length : -1;
  check('按钮与左滑共用记忆记录，右滑不计数',
    parseInt((doc.getElementById('knownCount').textContent || '0').replace(/\D/g, ''), 10) === known0 + 3 &&
    masteredNow === 2 && window.localStorage.getItem('lexio.masteredWords') !== null,
    `known=${doc.getElementById('knownCount').textContent} mastered=${masteredNow}`);
  check('首页进度卡显示同一份真实数据',
    doc.getElementById('heroKnownCount').textContent === String(masteredNow) &&
    doc.getElementById('heroWeakCount').textContent === String(window.__lexioWeak.list().length));

  // ---------- 4. 学习板块无宣传/订阅内容 ----------
  const study = doc.getElementById('study');
  check('学习板块无试用/订阅按钮', !study.querySelector('[data-open-trial]') && !study.querySelector('#directSubscribe'));
  check('学习板块无宣传文案块', !study.querySelector('.study-side-copy') && !study.textContent.includes('PRODUCT EXPERIENCE'));
  check('学习板块无 7 天体验字样', !study.textContent.includes('7 天体验') && !study.textContent.includes('定价'));
  const cssText = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  check('学习/词库 全屏锁定 + 隐藏营销导航(样式规则)',
    ['body[data-app-view="library"] { padding-bottom: 0; overflow: hidden; }',
     'body[data-app-view="study"], body[data-app-view="library"] { padding-bottom: 0; overflow: hidden; }',
     'body[data-app-view="library"] .site-header',
     'body[data-app-view="library"] .tabbar',
     'main > section[data-app-view="library"].is-active'].every((frag) => cssText.includes(frag)));
  check('词卡翻面 grid 布局(防重叠)与滑动样式',
    ['.card-flip { position: relative; display: grid;',
     '.card-face { grid-area: 1 / 1;',
     'min-height: clamp(220px, 36vh, 296px); max-height: clamp(250px, 46vh, 330px);',
     'overscroll-behavior: contain;',
     '#studyCard { touch-action: pan-y;',
     '.card-flip.is-flipped .card-front { pointer-events: none; }'].every((frag) => cssText.includes(frag)));
  check('切换动画不透底(实心背景+FAQ背景+动画禁毛玻璃)',
    ['.section { padding: 100px 0; background: var(--cream); }',
     '.hero { position: relative; isolation: isolate; overflow: hidden; padding: 62px 0 71px; background: var(--cream); }',
     '.faq-section { padding: 103px 0 104px; background: var(--cream); }',
     'background: #fcfcfa;', 'background: #fdfdfc;',
     'body.view-anim-lock .site-header',
     'backdrop-filter: none !important'].every((frag) => cssText.includes(frag)));

  // 只允许路由这一处动画：入场动画与滚动显影会和它叠在同一个元素上，
  // 叠出来的两层 transform / 半透明就是"重影、失真、掉帧"的来源。
  check('切页动画只有一层（入场/显影/错峰动画已关闭）',
    cssText.includes('body[data-app-view="home"] .hero-copy { animation: none !important; }') &&
    !cssText.includes('.menu-card:nth-child(1) { animation-delay') &&
    cssText.includes('main > section[data-app-view] .stagger-1,'));
  for (const view of ['library','study','pricing','progress','home']) {
    window.__lexioShow(view);
    check('连续点按不叠页、不丢导航：'+view, viewNames().every(name=>name===view) && viewNames().length>0 && animClean());
  }
  check('进度链接直接定位本机记录', doc.querySelector('.feature-card a[href="#progress"]').textContent.includes('查看我的学习进度') && doc.querySelector('#progress').textContent.includes('本机学习记录'));
  check('释义未揭晓时完全不显示(透明,非马赛克)',
    cssText.includes('.study-meaning.is-hidden { color: transparent;'));
  check('学习词卡与词库滚动容器有上下圆角和安全区留白',
    cssText.includes('box-sizing: border-box; height: 100%; width: 100%; max-width: 600px;') &&
    cssText.includes('padding-bottom: calc(18px + env(safe-area-inset-bottom))') &&
    cssText.includes('library-shell .library-panel { box-sizing: border-box;') &&
    cssText.includes('data-app-view="library"].is-active > .container { height: 100%;') &&
    cssText.includes('padding: 12px 0 calc(12px + env(safe-area-inset-bottom))'));
  const pageHtml = doc.documentElement.outerHTML;
  check('例句优先播放精确录音，缺录完整句用设备英语语音兜底',
    pageHtml.includes("playPronunciation(sentence,'en-US',1,url,onDone,onError,true,allowSystemFallback,onDeviceFallback)") &&
    pageHtml.includes("speak(sentence,'en-US',finish,fail,1)") &&
    pageHtml.includes('isSpeechExcludedText(sentence)') && pageHtml.includes('onDeviceFallback?.()'));
  check('例句按钮区分录音与设备语音回退，不把合成声称作 voice-00',
    pageHtml.includes('使用设备 en-US 系统语音朗读例句；不是 voice-00 录音') &&
    pageHtml.includes('⏸ 设备语音 · 停止') && !pageHtml.includes('正在播放美式例句'));
  check('页面移除原站跳转及外部 Arena 联系链接',
    !pageHtml.includes('原站入口') && !pageHtml.includes('arena.site') && !doc.querySelector('a[href^="https://"]'));
  check('支付宣传统一为“支持多种方式支付”且不展示个人结算承诺',
    pageHtml.includes('支持多种方式支付') && !pageHtml.includes('结算给我') &&
    !pageHtml.includes('微信支付、支付宝'));
  check('不再显示/绑定手动导入，保留联网同步入口，且界面不出现 GitHub 字样',
    !pageHtml.includes('importWordsBtn') && !pageHtml.includes('wordFile') && !pageHtml.includes('function importFile') &&
    !!doc.getElementById('syncWordsBtn') && !!doc.getElementById('wordSourceDialog') &&
    !/github/i.test(doc.body.textContent) && !/github/i.test(doc.getElementById('wordSourceDialog').innerHTML));
  check('手机首页采用 App 栏、底部 Tab 和安全区布局',
    cssText.includes('body[data-app-view="home"] .site-header') &&
    cssText.includes('body[data-app-view="home"] .proof-band') &&
    cssText.includes('env(safe-area-inset-top)') && cssText.includes('env(safe-area-inset-bottom)'));
  check('首页/订阅进场动画和订阅价格切换动效存在',
    cssText.includes('@keyframes appHomeEnter') && cssText.includes('@keyframes appPricingEnter') &&
    cssText.includes('@keyframes pricePop') && cssText.includes('.price strong.is-changing') &&
    cssText.includes('prefers-reduced-motion: reduce'));
  check('Service Worker 保留 v124 音频缓存，安装时不再下载大安装视频',
    swSource.includes("CACHE_NAME = 'lexio-shell-v124-word-audio-batch-008'") &&
    swSource.includes("'./data/daily-conversation.json'") &&
    !swSource.slice(0,swSource.indexOf('const bulkAssets')).includes("'./media/install-guide.mp4'") &&
    pageHtml.includes('controllerchange') && pageHtml.includes('swRefreshing'));
  check('离线全库下载是用户主动选择并显示进度',
    !!doc.getElementById('prepareOfflineAudioBtn') && !!doc.getElementById('voiceCacheStatus') &&
    pageHtml.includes("requestOfflineAudio('all')") && pageHtml.includes('offline-cache-progress'));
  check('词库/口语句库走网络优先，已安装用户也能拿到新的纯英文例句',
    /if \(url\.pathname\.includes\('\/data\/'\) && url\.pathname\.endsWith\('\.json'\)\)/.test(swSource) &&
    swSource.indexOf("url.pathname.includes('/data/')") < swSource.indexOf('Static app assets are cache-first'));

  // ---------- 5. 三子面板 ----------
  const panels = [...doc.querySelectorAll('.study-panel')];
  check('学习面板 = 3 个子面板', panels.length === 3, `实际 ${panels.length}`);
  const planPanel = doc.querySelector('[data-study-panel="plan"]');
  const memoryPanel = doc.querySelector('[data-study-panel="memory"]');
  const battlePanel = doc.querySelector('[data-study-panel="battle"]');
  check('默认子面板 = 智能词单（卡片）', planPanel.classList.contains('is-active') &&
    !!planPanel.querySelector('.study-word-card') && !!planPanel.querySelector('#knownWord'));
  check('卡片面板无 side-copy', !planPanel.querySelector('.study-side-copy'));

  const memTab = doc.querySelector('[data-demo-tab="memory"]');
  memTab.click();
  await sleep(30);
  check('点“记忆引擎”→ 切到薄弱词面板', memoryPanel.classList.contains('is-active') &&
    !planPanel.classList.contains('is-active') && !battlePanel.classList.contains('is-active'));
  check('记忆引擎只显示薄弱词列表',
    !!doc.getElementById('weakList') && !!doc.getElementById('weakCount') &&
    !memoryPanel.querySelector('[data-open-trial]') && !memoryPanel.textContent.includes('订阅'));

  const weakApi = window.__lexioWeak;
  check('__lexioWeak 已暴露', typeof weakApi === 'object' && typeof weakApi.add === 'function');
  weakApi.add('serendipity');
  weakApi.add('persevere');
  await sleep(30);
  check('薄弱词可添加并渲染', weakApi.list().length === 2 &&
    doc.querySelectorAll('#weakList .weak-item').length === 2 &&
    doc.getElementById('weakEmpty').hidden === true,
    `count=${weakApi.list().length}`);
  doc.querySelector('[data-weak-ok="serendipity"]').click();
  await sleep(30);
  check('点“记住了”移出薄弱词', weakApi.list().length === 1 &&
    doc.querySelectorAll('#weakList .weak-item').length === 1);
  weakApi.remove('persevere');
  await sleep(30);
  check('清空后显示空态', weakApi.list().length === 0 && doc.getElementById('weakEmpty').hidden === false);

  const battleTab = doc.querySelector('[data-demo-tab="battle"]');
  battleTab.click();
  await sleep(30);
  check('点“好友对战”→ 切到对战面板', battlePanel.classList.contains('is-active') &&
    !planPanel.classList.contains('is-active') && !memoryPanel.classList.contains('is-active'));
  check('对战面板只有对战 UI',
    !!doc.getElementById('battleStart') && !!doc.getElementById('battleMyScore') &&
    !battlePanel.querySelector('[data-open-trial]') && !battlePanel.textContent.includes('免费体验'));

  // ---------- 5b. 真实感对战（每局新对手：中文/英文/特殊字符名） ----------
  const battleApi = window.__lexioBattle;
  check('__lexioBattle 已暴露', typeof battleApi === 'object' && typeof battleApi.nextName === 'function');
  const nameSeq = [];
  for (let i = 0; i < 30; i++) nameSeq.push(battleApi.nextName());
  check('对手名不重复相邻(连续抽取)', nameSeq.every((n, i) => n && (i === 0 || n !== nameSeq[i - 1])),
    `sample=${nameSeq.slice(0, 5).join('/')}`);
  const hasCJK = nameSeq.some((n) => /[一-鿿]/.test(n));
  const hasLatin = nameSeq.some((n) => /[A-Za-z]/.test(n));
  const hasSymbolic = nameSeq.some((n) => /[^一-鿿A-Za-z0-9\s]/.test(n));
  check('名字池含中文名/英文名/特殊符号名', hasCJK && hasLatin && hasSymbolic,
    `cjk=${hasCJK} latin=${hasLatin} sym=${hasSymbolic}`);
  check('对手卡元素齐全',
    !!doc.getElementById('battleFoeName') && !!doc.getElementById('battleFoeAvatar') &&
    !!doc.getElementById('battleFoeStats') && !!doc.getElementById('battleFoeStatus'));
  // 真实匹配流程：点击开始 → 等待匹配 → 出现随机对手名
  doc.getElementById('battleStart').click();
  await sleep(120);
  check('匹配中状态', doc.getElementById('battleState').textContent === '匹配中…' &&
    doc.getElementById('battleFoeName').textContent === '匹配中…');
  await sleep(3400); // 匹配 1.3~2.8s + 出场 1.1s
  const foeName = doc.getElementById('battleFoeName').textContent;
  check('匹配成功且对手有真实感名字', foeName && foeName !== '匹配中…' && foeName !== '尚未匹配',
    `opponent=${foeName}`);
  check('对手资料明确标注为模拟对手（不假装真人 / 不编造延迟）',
    /模拟对手/.test(doc.getElementById('battleFoeStats').textContent) &&
    !/ms|延迟|在线房间/.test(doc.getElementById('battleFoeStats').textContent),
    doc.getElementById('battleFoeStats').textContent);
  battleApi.start(); // 重新匹配 → 必须换新对手
  await sleep(3400);
  const foeName2 = doc.getElementById('battleFoeName').textContent;
  check('再开一局换新对手', foeName2 && foeName2 !== '匹配中…' && foeName2 !== foeName,
    `${foeName} → ${foeName2}`);
  // 回归：battle.foe 字段不再被比分自增破坏（曾导致消息里名字变 undefined / 比分变 [object Object]）
  let sawFoeAnswer = false;
  for (let i = 0; i < 75 && !sawFoeAnswer; i++) {
    await sleep(150);
    const sc = doc.getElementById('battleFoeScore').textContent;
    const st = doc.getElementById('battleFoeStatus').textContent;
    if (sc !== '0' || st.includes('答错')) sawFoeAnswer = true;
  }
  const scTxt = doc.getElementById('battleFoeScore').textContent;
  const msgTxt = doc.getElementById('battleMsg').textContent;
  const cardName2 = doc.getElementById('battleFoeName').textContent;
  check('对手作答后比分为纯数字', /^\d+$/.test(scTxt), `score=${scTxt}`);
  check('消息里没有 undefined（名字源完好）', !msgTxt.includes('undefined'), msgTxt);
  check('消息中的对手名与对手卡一致', !/接受|：|抢先|答错|击败|战成|获胜/.test(msgTxt) || msgTxt.includes(cardName2),
    `card=${cardName2} msg=${msgTxt}`);
  // 玩家节奏：固定 10 题 + 我答完立即进入下一题（不等对手）
  let st = doc.getElementById('battleState').textContent;
  for (let i = 0; i < 50 && !/第 1 \/ 10/.test(st); i++) {
    await sleep(150);
    st = doc.getElementById('battleState').textContent;
  }
  check('对战固定 10 道题', /\/ 10 题/.test(st), st);
  const battleQuestion = battleApi.question();
  const optBtn = [...doc.querySelectorAll('.battle-opt:not([disabled])')].find(option => option.textContent !== battleQuestion.meaning);
  check('第 1 题错误选项可点', !!optBtn, st);
  if (optBtn) optBtn.click();
  await sleep(900);
  const st2 = doc.getElementById('battleState').textContent;
  check('我答完立即换下一题（不等对手作答）', /第 2 \/ 10/.test(st2), st2);
  check('对战答错词自动进入记忆引擎', weakApi.list().includes(battleQuestion.word), battleQuestion.word);

  // 连打到第 10 题并结算 —— 杜绝“只有7题”
  let deepOk = true, deepLabel = st2;
  for (let r = 2; r <= 10; r++) {
    deepLabel = doc.getElementById('battleState').textContent;
    if (!new RegExp(`第 ${r} / 10 题`).test(deepLabel)) { deepOk = false; break; }
    if (r === 10) break;
    const optsDeep = doc.querySelectorAll('.battle-opt');
    (optsDeep[0] || { click() {} }).click();
    await sleep(480);
  }
  check('连答推进到第 10 / 10 题（杜绝7题）', deepOk, deepLabel);
  const optsFinal = doc.querySelectorAll('.battle-opt');
  (optsFinal[0] || { click() {} }).click();
  await sleep(520);
  const battleStats = battleApi.stats();
  check('第10题答完 → 对局结算(再来一局)',
    doc.getElementById('battleState').textContent === '已结束' &&
    doc.getElementById('battleStart').textContent.includes('再来一局') &&
    doc.getElementById('battleWord').textContent.includes('胜利') && battleStats.over && battleStats.answered === 10 && battleStats.total === 10,
    `${doc.getElementById('battleState').textContent} | 已答 ${battleStats.answered}/${battleStats.total} | ${doc.getElementById('battleStart').textContent}`);

  // Advance just the simulated rival's clock; no player answers are submitted.
  const nativeTimer = window.setTimeout;
  window.setTimeout = (fn, ms, ...args) => nativeTimer(fn, ms >= 1100 && ms <= 5300 ? 1 : ms, ...args);
  battleApi.start(); await sleep(220);
  window.setTimeout = nativeTimer;
  check('对手独立完成十题即胜，不等待玩家', battleApi.stats().over && battleApi.stats().answered===0 && doc.querySelector('#battleFoeScore').textContent==='10' && doc.querySelector('#battleWord').textContent==='对手获胜');
  doc.querySelector('[data-demo-tab="plan"]').click();
  await sleep(30);
  check('可切回智能词单', planPanel.classList.contains('is-active'));

  // ---------- 6. 宣传内容移到介绍视图 ----------
  const intro = doc.querySelector('section.showcase-intro');
  check('产品介绍并入首页', intro && intro.getAttribute('data-app-view') === 'home' &&
    !!intro.querySelector('#showcasePanel') && intro.textContent.includes('PRODUCT EXPERIENCE'));
  const proofBand = doc.querySelector('.proof-band');
  check('首页宣传改为可核对的产品配置，不显示虚高累计记忆数',
    !!proofBand && proofBand.textContent.includes('10 题') && proofBand.textContent.includes('1,100 句') &&
    !proofBand.textContent.includes('本轮学习计划') &&
    !proofBand.textContent.includes('11 亿') && !proofBand.textContent.includes('282 万') &&
    !proofBand.textContent.includes('4.9 / 5'));

  // ---------- 7. 其它路由仍兼容 ----------
  await setHashSettled('#pricing');
  check('#pricing → 订阅视图（长轴整页）',
    doc.body.getAttribute('data-app-view') === 'pricing' &&
    ['ops', 'pricing', 'faq'].every((id) => doc.getElementById(id).classList.contains('is-active')));
  check('订阅页动画后无残留', animClean());

  await setHashSettled('#method');
  check('#method → 首页锚点（介绍不再单独成页）',
    doc.body.getAttribute('data-app-view') === 'home' &&
    doc.getElementById('method').classList.contains('is-active') &&
    doc.querySelectorAll('main > section[data-app-view="about"]').length === 0);

  await setHashSettled('#library');
  check('#library → 词库视图', doc.body.getAttribute('data-app-view') === 'library' &&
    doc.getElementById('library').classList.contains('is-active') && animClean());
  const lib = doc.getElementById('library');
  check('词库 = 纯功能面板(无宣传)',
    !!lib.querySelector('#wordSearch') && !!lib.querySelector('#wordGrid') &&
    !lib.querySelector('.section-heading') && !lib.querySelector('.exam-grid') &&
    !lib.querySelector('.roots-panel') && !lib.querySelector('.migration-note'));
  check('词库无营销文案',
    !lib.textContent.includes('ONE LIBRARY') && !lib.textContent.includes('词库已核验') &&
    !lib.textContent.includes('WORD ROOT') && !lib.textContent.includes('[data-open-trial]'));
  check('词库介绍内容放在首页',
    !!doc.querySelector('section.library-intro[data-app-view="home"]') &&
    doc.querySelector('section.library-intro').querySelectorAll('.exam-card').length === 5 &&
    !!doc.querySelector('section.library-intro .roots-panel'));
  check('词库头部为功能提示(非营销)',
    lib.textContent.includes('点「学习此词」直接跳到学习面板'));
  check('已取消下载按钮(词库内置自动载入)',
    !doc.getElementById('exportBankBtn') && typeof window.__lexioExportBank === 'undefined' &&
    !lib.textContent.includes('下载词库') &&
    doc.documentElement.outerHTML.includes('original-site-wordbank.json'));
  doc.getElementById('dailyPhrasesTab').click();
  await sleep(50);
  check('口语首页先展示目录',!doc.querySelector('#dailyPhrasesMode').classList.contains('in-list'));
  doc.querySelector('[data-phrase-category="全部"]').click();
  check('日常口语库离线资源已载入且总数为 1,100 条',
    doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length === 50 &&
    doc.querySelectorAll('#phraseCategories [data-phrase-category]').length === 14 &&
    doc.getElementById('phraseCount').textContent.includes('1100'));
  for(let i=0;i<24;i++){
    const more=doc.querySelector('#dailyPhraseGrid .phrase-load-more');
    if(!more) break;
    more.click();
  }
  check('日常口语按需加载，能够浏览完整 1,100 条表达',
    doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length === 1100 &&
    !doc.querySelector('#dailyPhraseGrid .phrase-load-more'));
  const phraseSearch = doc.getElementById('phraseSearch');
  phraseSearch.value = 'pharmacy';
  phraseSearch.dispatchEvent(new window.Event('input', {bubbles:true}));
  await sleep(180); // 输入防抖
  const pharmacyPhrase = doc.querySelector('#dailyPhraseGrid .phrase-item');
  check('日常口语可以按英文/中文/场景搜索',
    !!pharmacyPhrase && pharmacyPhrase.textContent.includes('pharmacy nearby'));
  const oldSpeechCalls=window.__speechCalls||0;
  pharmacyPhrase.querySelector('[data-phrase-speak]').click();
  await sleep(30);
  const phraseAudio=window.__lastAudio, phraseURL=new URL(phraseAudio.src);
  check('口语播放所选音色的整句 MP3，正常速度', phraseURL.pathname.endsWith('/media/voice/pharmacy.mp3') && phraseAudio.playbackRate===1);
  phraseAudio.emit('error');
  const phraseFallbackUtteranceMatches=window.__lastUtterance?.text===pharmacyPhrase.querySelector('.phrase-en').textContent;
  const phraseFallbackStatus=pharmacyPhrase.querySelector('.phrase-audio-status').textContent;
  const phraseFallbackAria=pharmacyPhrase.querySelector('[data-phrase-speak]').getAttribute('aria-label');
  check('口语录音出错时明确标注设备英语语音且不冒称 voice-00',
    window.__speechCalls>oldSpeechCalls && phraseFallbackUtteranceMatches &&
    phraseFallbackStatus.includes('非 voice-00 录音') && phraseFallbackAria.includes('不是 voice-00 录音'),
    `speechCalls=${window.__speechCalls} before=${oldSpeechCalls} textMatch=${phraseFallbackUtteranceMatches} actual=${JSON.stringify(window.__lastUtterance?.text)} expected=${JSON.stringify(pharmacyPhrase.querySelector('.phrase-en').textContent)} status=${phraseFallbackStatus} aria=${phraseFallbackAria}`);
  window.__lastUtterance.onend?.();
  check('设备语音结束后恢复口语播放按钮与状态提示',
    pharmacyPhrase.querySelector('[data-phrase-speak]').dataset.speaking==='0' &&
    pharmacyPhrase.querySelector('.phrase-audio-status').hidden);
  phraseSearch.value = '';
  phraseSearch.dispatchEvent(new window.Event('input', {bubbles:true}));
  const medicalChip = [...doc.querySelectorAll('#phraseCategories [data-phrase-category]')].find(button => button.dataset.phraseCategory === '医疗药房');
  medicalChip.click();
  check('日常口语按医疗场景筛选并显示总数',
    doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length === 50 && doc.getElementById('phraseCount').textContent.includes('/ 100'));
  doc.querySelector('#dailyPhraseGrid .phrase-load-more').click();
  check('医疗场景可继续加载完整分类表达', doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length === 100);
  doc.querySelector('#phraseCategories [data-phrase-category="全部"]').click();
  doc.querySelector('[data-phrase-category="商务英语"]').click();
  const practiceId=doc.querySelector('[data-mark="再练一次"]').dataset.id;
  doc.querySelector('[data-mark="再练一次"]').click();doc.querySelector('[data-phrase-category="再练一次"]').click();
  check('商务句进入待练夹',doc.querySelectorAll('#dailyPhraseGrid article').length===1 && doc.querySelector('[data-mark="我记住了"]').dataset.id===practiceId);
  doc.querySelector('[data-mark="我记住了"]').click();check('已记住与再练一次互斥',!doc.querySelector('#dailyPhraseGrid article') && JSON.parse(window.localStorage.getItem('lexio.phraseMarks.v1'))[practiceId]==='我记住了');
  doc.getElementById('wordLibraryTab').click();
  check('词库目录和列表分层',!doc.querySelector('#wordBankMode').classList.contains('in-list'));
  doc.querySelector('[data-filter=all]').click();
  const tilesAll = doc.querySelectorAll('#wordGrid .word-tile');
  check('词库全量显示(无9条上限) — 24条全部渲染',
    tilesAll.length === 24 && !doc.getElementById('wordGrid').textContent.includes('前 9'),
    `tiles=${tilesAll.length}`);
  check('分页状态+加载更多按钮(静态)',
    doc.documentElement.outerHTML.includes('GRID_PAGE_SIZE') &&
    doc.documentElement.outerHTML.includes('加载更多'));
  const chipGk = [...doc.querySelectorAll('.filter-chip')].find((b) => b.dataset.filter === '高考');
  if (chipGk) chipGk.click();
  await sleep(40);
  const tilesGk = doc.querySelectorAll('#wordGrid .word-tile');
  const gkTags = [...tilesGk].map((t) => (t.querySelector('.word-tag') || {}).textContent);
  check('高考分类只显示高考词条', tilesGk.length >= 1 && gkTags.every((t) => t === '高考'),
    `count=${tilesGk.length} tags=${[...new Set(gkTags)].join(',')}`);
  if (tilesGk.length) {
    const selectedTile = tilesGk[0];
    const selectedWord = selectedTile.querySelector('h4').textContent;
    const wordGrid = doc.getElementById('wordGrid');
    wordGrid.scrollTop = 230;
    let tileTop = 137;
    selectedTile.getBoundingClientRect = () => ({top:tileTop, bottom:tileTop + 100, left:0, right:200, width:200, height:100});
    window.scrollY = 500;
    selectedTile.querySelector('[data-word-open]').click();
    await sleep(600);
    check('词库“学习此词”精准打开所选词卡',
      doc.body.getAttribute('data-app-view') === 'study' && doc.getElementById('studyWord').textContent === selectedWord,
      `selected=${selectedWord} card=${doc.getElementById('studyWord').textContent}`);
    const returnButton = doc.getElementById('returnLibraryBtn');
    check('从词库进入学习后显示返回词库按键', !!returnButton && !returnButton.hidden);
    tileTop = 600; // 模拟返回时词条在文档中的位置，验证滚动锚点恢复
    returnButton.click();
    await sleep(650);
    check('返回词库后保留原筛选和所选词位置',
      doc.body.getAttribute('data-app-view') === 'library' && chipGk.classList.contains('active') &&
      [...doc.querySelectorAll('#wordGrid .word-tile h4')].some((heading) => heading.textContent === selectedWord) &&
      Math.abs((tileTop - (wordGrid.scrollTop - 230)) - 137) < 1 && returnButton.hidden,
      `word=${selectedWord} gridScrollTop=${wordGrid.scrollTop} calls=${scrollCalls.length}`);
  }
  const chipAll = [...doc.querySelectorAll('.filter-chip')].find((b) => b.dataset.filter === 'all');
  if (chipAll) chipAll.click();
  await sleep(40);

  await setHashSettled('#top');
  check('#top → 返回首页', doc.body.getAttribute('data-app-view') === 'home' && animClean());
  check('回首页后学习区已隐藏', !doc.getElementById('study').classList.contains('is-active'));

  // ---------- 8. 模块跳转入口 ----------
  check('window.__lexioShow 已暴露', typeof window.__lexioShow === 'function');
  window.__lexioShow('study', 'study');
  await sleep(600);
  check('__lexioShow 可推入学习视图且动画清场',
    doc.body.getAttribute('data-app-view') === 'study' && animClean());

  const secs = [...doc.querySelectorAll('main > section')];
  check('所有板块都归组', secs.every((s) => s.hasAttribute('data-app-view')),
    `${secs.length} sections`);
  const resumeWord = window.__lexioStudy.current();
  window.__lexioStudy.goTo(0);
  window.localStorage.setItem('lexio.lastStudyWordId', resumeWord.id);
  window.__lexioStudy.restore();
  check('学习卡断点按稳定词条 ID 保存并恢复',
    window.__lexioStudy.current().id === resumeWord.id && window.localStorage.getItem('lexio.lastStudyWordId') === resumeWord.id,
    `word=${resumeWord.word}`);
  window.location.hash = '';
  await sleep(550);
  check('下次无指定路由启动时回到上次学习卡',
    doc.body.getAttribute('data-app-view') === 'study' && doc.getElementById('studyWord').textContent === resumeWord.word,
    `resumed=${doc.getElementById('studyWord').textContent}`);

  const conversation = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'daily-conversation.json'), 'utf8'));
  check('离线口语库含多场景、有中英句子且 ID 唯一',
    conversation.phrases.length === 1100 && new Set(conversation.phrases.map(item=>item.id)).size === 1100 &&
    conversation.phrases.every(item=>item.en && item.zh && item.scene) && conversation.categories.length === 11 &&
    conversation.categories.every(category=>conversation.phrases.filter(item=>item.category===category).length===100),
    `phrases=${conversation.phrases.length} scenes=${conversation.categories.length}`);
  const bundled = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'original-site-wordbank.json'), 'utf8'));
  const bundledWords = bundled.books.flatMap((book) => book.words || []);
  const schoolShelf=doc.querySelector('[data-stage="小学"]').closest('section');
  check('中小学在同一个分组，保留三个独立的年级入口', [...schoolShelf.querySelectorAll('[data-stage]')].map(b=>b.textContent).join('/')==='小学/初中/美国1-9年级');
  check('启动后只优先预缓存当前及接下来 20 张词卡的音频',
    pageHtml.includes('const upcoming=Math.min(21,bank.length)') &&
    pageHtml.includes("requestOfflineAudio('priority')") &&
    pageHtml.includes('点过的音频也会自动缓存'));
  check('全库离线预下载需用户主动点击，不会在首屏抢跑全量音频',
    !!doc.getElementById('prepareOfflineAudioBtn') &&
    pageHtml.includes("prepareOfflineAudioBtn.addEventListener('click'") &&
    pageHtml.includes("requestOfflineAudio('all')"));
  check('词库首页不直接列出各年级', !doc.querySelector('#wordCatalog [data-grade]') && doc.querySelectorAll('#wordCatalog [data-stage]').length===3);
  for(const [stage,total] of Object.entries({小学:6,初中:3,美国:9})){
    doc.querySelector(`[data-stage="${stage}"]`).click();
    const choices=[...doc.querySelectorAll('#gradeChoices [data-grade]')];
    check(`${stage}二级目录数量和词库一致`, choices.length===total && choices.every((button,i)=>{
      const key=stage==='美国'?`美国${i+1}年级`:`${stage} · ${i+(stage==='初中'?7:1)}年级`;
      const count=bundled.books.filter(book=>book.category===key).reduce((n,book)=>n+book.words.length,0);
      return count>0 && button.dataset.grade===key && button.querySelector('small')?.textContent===`${count} 条`;
    }));
    doc.querySelector('#gradeBack').click();
  }
  const usGradeBooks = bundled.books.filter((book) => /^us-grade-[1-9]$/.test(book.id));
  const usGradeWords = usGradeBooks.flatMap((book) => book.words || []);
  const expectedUSCounts = [175,175,250,250,250,300,300,300,300];
  const gradeWordRecordings = JSON.parse(html.match(/const selectedWordRecordings = (\{[\s\S]*?\});/)[1]);
  const gradeRuntimeWordRecordings={...gradeWordRecordings};
  const simulatedMissingGradeWord=usGradeWords.find(word=>Object.hasOwn(gradeRuntimeWordRecordings,String(word.word).trim().toLowerCase()));
  check('missing-audio regression fixture starts with a real mapped US-grade word',Boolean(simulatedMissingGradeWord));
  delete gradeRuntimeWordRecordings[String(simulatedMissingGradeWord.word).trim().toLowerCase()];
  const gradeRuntimeHtml=html.replace(/const selectedWordRecordings = (\{[\s\S]*?\});/,`const selectedWordRecordings = ${JSON.stringify(gradeRuntimeWordRecordings)};`);
  const gradeSentenceRecordings = JSON.parse(html.match(/const selectedRecordings = (\{[\s\S]*?\});/)[1]);
  const gradeMeaningMigrations = bundled.metadata.wordFieldMigrations || {};
  const gradeMeaningMigrationErrors = usGradeWords.filter(word=>{
    const migration=gradeMeaningMigrations[word.id]?.meaning;
    const fromValues=Array.isArray(migration?.from)?migration.from:[migration?.from];
    return !/[\u3400-\u9fff]/.test(word.meaning||'') || !String(word.meaningEn||'').trim() ||
      !String(word.meaningSource||'').trim() || migration?.to!==word.meaning || !fromValues.includes(word.meaningEn);
  });
  check('美国1—9年级全部2300条释义均为中文，保留英文原释义并有精确迁移记录',
    usGradeWords.length===2300 && gradeMeaningMigrationErrors.length===0,`errors=${gradeMeaningMigrationErrors.length}`);
  const completeUSGradeBank = usGradeBooks.flatMap((book) => (book.words || []).map((word,index) => ({ ...word, category:book.category, order:index })));
  const gradeVC = new VirtualConsole();
  gradeVC.on('jsdomError', () => {});
  gradeVC.on('error', () => {});
  gradeVC.on('warn', () => {});
  const gradeDom = new JSDOM(gradeRuntimeHtml, {
    url:'http://localhost/',
    runScripts:'dangerously',
    pretendToBeVisual:true,
    virtualConsole:gradeVC,
    beforeParse(gradeWindow) {
      gradeWindow.localStorage.setItem('lexio.fallbackBank', JSON.stringify(completeUSGradeBank));
      gradeWindow.__gradeAudioInstances=[];
      gradeWindow.Audio = function (src) {
        this.src=src;this.listeners={};
        this.addEventListener=(type,callback)=>{(this.listeners[type]||=[]).push(callback);};
        this.play=()=>Promise.resolve();this.pause=()=>{};
        this.emit=type=>(this.listeners[type]||[]).forEach(callback=>callback({type}));
        gradeWindow.__gradeAudioInstances.push(this);
      };
      gradeWindow.fetch = (url) => {
        if (String(url).includes('daily-conversation.json')) {
          const phrases = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'daily-conversation.json'), 'utf8'));
          return Promise.resolve({ ok:true, json:()=>Promise.resolve(phrases) });
        }
        return Promise.reject(new Error('Network disabled in grade-list regression test'));
      };
      gradeWindow.SpeechSynthesisUtterance = function (text) { this.text=text;this.lang='';this.rate=1;gradeWindow.__lastGradeUtterance=this; };
      gradeWindow.__gradeSpeechCalls=0;
      gradeWindow.speechSynthesis = {
        speaking:false,pending:false,paused:false,getVoices:()=>[{lang:'en-US'}],addEventListener(){},resume(){},cancel(){},
        speak(utterance){gradeWindow.__gradeSpeechCalls++;gradeWindow.__lastGradeUtterance=utterance;}
      };
    },
  });
  const gradeDoc = gradeDom.window.document;
  for(let attempt=0;attempt<50 && !gradeDoc.getElementById('bankCountLabel').textContent.includes('2,300');attempt++) await sleep(20);
  check('美国年级运行时回归测试已载入 2,300 条本机词库',
    gradeDoc.getElementById('bankCountLabel').textContent.includes('2,300'),
    gradeDoc.getElementById('bankCountLabel').textContent);
  gradeDoc.getElementById('wordLibraryTab').click();
  gradeDoc.querySelector('[data-stage="美国"]').click();
  for(let grade=1;grade<=9;grade++){
    if(grade>1) gradeDoc.querySelector('[data-up="wordBankMode"]').click();
    gradeDoc.querySelector(`[data-grade="美国${grade}年级"]`).click();
    await sleep(25);
    const grid=gradeDoc.getElementById('wordGrid');
    const rendered=grid.querySelectorAll('.word-tile').length;
    const expected=expectedUSCounts[grade-1];
    const missingTileIPA=[...grid.querySelectorAll('.word-tile .phonetic')].filter(el=>!el.textContent.trim()||el.textContent.includes('音标待补充')).length;
    const summary=[...grid.querySelectorAll('.empty-state')].at(-1)?.textContent||'';
    const crumb=gradeDoc.getElementById('wordCrumb').textContent;
    check(`选择美国${grade}年级后完整呈现 ${expected} 条词条`,
      rendered===expected && summary===`共 ${expected.toLocaleString()} 条` && crumb.endsWith(`${expected} 条`) && !grid.querySelector('.word-load-more'),
      `tiles=${rendered} crumb=${crumb} summary=${summary} loadMore=${!!grid.querySelector('.word-load-more')}`);
    check(`美国${grade}年级每张词库卡正面都显示音标`,missingTileIPA===0,`missing=${missingTileIPA}`);
  }
  const mappedGradeWordIndex=usGradeWords.findIndex(word=>gradeRuntimeWordRecordings[String(word.word).trim().toLowerCase()]);
  const mappedGradeWord=usGradeWords[mappedGradeWordIndex];
  gradeDom.window.__lexioStudy.goTo(mappedGradeWordIndex);
  const gradeWordButton=gradeDoc.getElementById('studySpeak');
  const gradeAudioBeforeWord=(gradeDom.window.__gradeAudioInstances||[]).length;
  const gradeSpeechBeforeWord=gradeDom.window.__gradeSpeechCalls;
  gradeWordButton.click();
  const gradeWordAudio=gradeDom.window.__gradeAudioInstances.at(-1);
  check('美国年级单词只播放精确匹配的 voice-00 美式录音',
    mappedGradeWordIndex>=0 && !gradeWordButton.disabled && gradeWordAudio?.src.includes(`/media/voice/${gradeWordRecordings[mappedGradeWord.word.toLowerCase()]}.mp3`) &&
    gradeDom.window.__gradeAudioInstances.length===gradeAudioBeforeWord+1 && gradeDom.window.__gradeSpeechCalls===gradeSpeechBeforeWord);
  check('美国年级卡锁定美式音标与 voice-00，不提供英式替代入口',
    gradeDoc.getElementById('studyPhonetic').textContent.includes(mappedGradeWord.usPhonetic||mappedGradeWord.phonetic) &&
    gradeDoc.querySelector('[data-accent="en-GB"]').disabled && gradeDoc.querySelector('[data-accent="en-US"]').classList.contains('active'));
  gradeWordAudio?.emit('error');
  await sleep(20);
  check('voice-00 单词录音播放失败也不会回退到设备语音',gradeDom.window.__gradeSpeechCalls===gradeSpeechBeforeWord);

  const missingGradeWordIndex=usGradeWords.findIndex(word=>!gradeRuntimeWordRecordings[String(word.word).trim().toLowerCase()]);
  gradeDom.window.__lexioStudy.goTo(missingGradeWordIndex);
  const missingWordButton=gradeDoc.getElementById('studySpeak');
  const missingWordInitiallyDisabled=missingWordButton.disabled;
  const audioBeforeMissingWord=(gradeDom.window.__gradeAudioInstances||[]).length;
  const speechBeforeMissingWord=gradeDom.window.__gradeSpeechCalls;
  missingWordButton.disabled=false; // Exercise the defensive handler, not just the disabled control.
  missingWordButton.click();
  check('无精确 voice-00 单词录音时按钮禁用且绝不改用设备语音或词典源',
    missingGradeWordIndex>=0 && missingWordInitiallyDisabled && missingWordButton.title.includes('不会使用设备语音') &&
    (gradeDom.window.__gradeAudioInstances||[]).length===audioBeforeMissingWord &&
    gradeDom.window.__gradeSpeechCalls===speechBeforeMissingWord);

  const mappedExampleIndex=usGradeWords.findIndex(word=>word.example&&Object.hasOwn(gradeSentenceRecordings,word.example));
  const mappedExampleWord=usGradeWords[mappedExampleIndex];
  gradeDom.window.__lexioStudy.goTo(mappedExampleIndex);
  const mappedExampleButton=gradeDoc.getElementById('exampleSpeak');
  const audioBeforeExample=(gradeDom.window.__gradeAudioInstances||[]).length;
  const speechBeforeExample=gradeDom.window.__gradeSpeechCalls;
  mappedExampleButton.click();
  const gradeExampleAudio=gradeDom.window.__gradeAudioInstances.at(-1);
  check('美国年级已录例句只播放与原文精确匹配的 voice-00 音频',
    mappedExampleIndex>=0 && !mappedExampleButton.disabled &&
    gradeExampleAudio?.src.includes(`/media/voice/${gradeSentenceRecordings[mappedExampleWord.example]}.mp3`) &&
    gradeDom.window.__gradeAudioInstances.length===audioBeforeExample+1 &&
    gradeDom.window.__gradeSpeechCalls===speechBeforeExample);
  gradeExampleAudio?.emit('error');
  await sleep(20);
  check('voice-00 例句播放失败也不会回退到设备语音',gradeDom.window.__gradeSpeechCalls===speechBeforeExample);

  const shortPhraseIndex = usGradeWords.findIndex(word => word.word==='exhaust');
  const shortPhraseWord = usGradeWords[shortPhraseIndex];
  gradeDom.window.__lexioStudy.goTo(shortPhraseIndex);
  const shortPhraseButton = gradeDoc.getElementById('exampleSpeak');
  const shortPhraseInitiallyDisabled=shortPhraseButton.disabled;
  const audioBeforeUnmappedExample=(gradeDom.window.__gradeAudioInstances||[]).length;
  const speechBeforeUnmappedExample=gradeDom.window.__gradeSpeechCalls;
  shortPhraseButton.disabled=false; // Exercise the defensive handler for a missing recording.
  shortPhraseButton.click();
  check('没有精确 voice-00 例句时明确禁用且不借用设备语音或其他录音',
    shortPhraseIndex>=0 && shortPhraseWord.example==='The exhaust pipe is rusty.' && shortPhraseInitiallyDisabled &&
    shortPhraseButton.title.includes('不会使用设备语音') &&
    gradeDoc.getElementById('tryVoicedCard').hidden &&
    (gradeDom.window.__gradeAudioInstances||[]).length===audioBeforeUnmappedExample &&
    gradeDom.window.__gradeSpeechCalls===speechBeforeUnmappedExample &&
    gradeDoc.getElementById('studyPhonetic').textContent.includes(shortPhraseWord.phonetic));
  gradeDom.window.close();
  const missingExamples = bundledWords.filter((word) => !String(word.example || '').trim()).length;
  const missingUSExamples = usGradeWords.filter((word) => !String(word.example || '').trim()).length;
  const missingNonUSExamples = bundledWords.filter((word) => !String(word.example || '').trim() && !String(word.id || '').startsWith('school-us')).length;
  const missingMnemonics = bundledWords.filter((word) => !String(word.mnemonic || '').trim()).length;
  const cjkExamples = bundledWords.filter((word) => /[\u4e00-\u9fff]/.test(String(word.example || ''))).length;
  const realExamples = bundledWords.filter((word) => String(word.exampleSource || '').startsWith('dictionary:')).length;
  check('美国 1–9 年级导入完整候选词包，并保留诚实的分级说明',
    usGradeBooks.length === 9 && usGradeWords.length === 2300 &&
    usGradeBooks.every((book,index)=>book.words.length===expectedUSCounts[index]) &&
    new Set(usGradeWords.map(word=>word.id)).size===2300 &&
    bundled.metadata.retiredBundledWords.length===90 &&
    pageHtml.includes('1–6 年级为来源年级估计') && pageHtml.includes('7–9 年级按难度启发式分级'),
    `books=${usGradeBooks.length} words=${usGradeWords.length} counts=${usGradeBooks.map(book=>book.words.length).join('/')}`);
  const missingUSPhonetics = usGradeWords.filter(word=>!String(word.phonetic||word.ipa||'').trim());
  const phoneticMetadata = bundled.metadata.phoneticEnrichment || {};
  const cmuPhoneticCount = usGradeWords.filter(word=>String(word.phoneticSource||'').startsWith('CMUdict 1.1.3')).length;
  const manualPhoneticCount = usGradeWords.filter(word=>word.phoneticSource==='manual broad en-US IPA').length;
  check('美国1–9年级2,300张词卡均有美式IPA，保留既有音标并标注补充来源',
    missingUSPhonetics.length===0 && cmuPhoneticCount===1468 && manualPhoneticCount===33 &&
    phoneticMetadata.coverage===2300 && phoneticMetadata.preexistingEntriesPreserved===799 &&
    phoneticMetadata.cmudictMissingWords?.length===32 && phoneticMetadata.manualCorrections?.includes('scythe'),
    `missing=${missingUSPhonetics.length} CMU=${cmuPhoneticCount} manual=${manualPhoneticCount}`);
  check('每个已有例句都是可读英文；上游未提供用例的美国词条不编造例句',
    bundledWords.length === 30624 && missingExamples === 358 && missingUSExamples === 358 &&
    missingNonUSExamples === 0 && missingMnemonics === 0 && cjkExamples === 0 && realExamples > 22000,
    `total=${bundledWords.length} missing=${missingExamples} (US=${missingUSExamples}) nonUS=${missingNonUSExamples} cjk=${cjkExamples} real=${realExamples}`);
  check('词库总数说明与内置记录一致',
    pageHtml.includes('30,624 条分类学习记录') && pageHtml.includes('新增中小学和美国分级词汇 5,600 条'));
  const contentLicenses = fs.readFileSync(path.join(__dirname, '..', 'data', 'CONTENT-LICENSES.md'), 'utf8');
  check('美国词包保留 CC BY-SA 4.0 署名、改动说明与相同方式共享要求',
    contentLicenses.includes('Coderrob/spelling-bee-prep') && contentLicenses.includes('CC BY-SA 4.0') &&
    contentLicenses.includes('Changes made:') && contentLicenses.includes('Share-alike:'));
  check('美国分级练习卡不显示逐词来源标签',
    pageHtml.includes('const hidePracticeSourceLabels = isUSGrade;') &&
    pageHtml.includes("const sourceLabel = hidePracticeSourceLabels ? '' : exampleSource.startsWith('dictionary:')") &&
    pageHtml.includes("const mnemonicLabel = hidePracticeSourceLabels ? '' : word.mnemonicSource.startsWith('dictionary:')"));
  {
    // Non-US dictionary fragments remain phrase-only; US grade cards must never use device TTS.
    const phraseWord = doc.querySelector('#studyExampleSource');
    check('例句来源标签区分「词典原句」与「词典短语」',
      pageHtml.includes('词典短语 · ') && pageHtml.includes('isDictionaryPhrase(exampleText)'));
    check('非美国词库保留既有回退；美国年级未录短语禁用设备语音与错配录音',
      pageHtml.includes('const exampleClip = recordingFor(word.example);') &&
      pageHtml.includes('const canUseDeviceVoice = !isUSGrade && !speechExcluded && !exampleIsPhrase;') &&
      pageHtml.includes('exSpeakBtn.disabled = speechExcluded || (!exampleClip && !canUseDeviceVoice);') &&
      pageHtml.includes('const allowDeviceVoiceFallback = !isUSGradeExample && !isDictionaryPhrase(word.example);') &&
      pageHtml.includes('该美国年级例句暂无精确匹配的 voice-00 录音；不会使用设备语音替代') &&
      pageHtml.includes('🔊 朗读短语') && pageHtml.includes('暂无可播放语音'));
    check('审核阻止及内容筛查文本被明确排除在系统语音兜底之外',
      pageHtml.includes('const SPEECH_EXCLUDED_TEXTS = [') &&
      pageHtml.includes("'men who molest young boys'") &&
      pageHtml.includes("'The community works to prevent rape.'") &&
      pageHtml.includes('if(isSpeechExcludedText(sentence))'));
    // 生成的练习提示句必须标注“不是真实语料例句”
    check('自动生成的提示句明确标注非真实语料',
      pageHtml.includes('练习提示句 · 不是真实语料例句') &&
      pageHtml.includes('自动生成的学习句 · 非真实语料例句'));
    void phraseWord;
  }

  {
    // 4) 朗读音色：优先美国女声，语速/音高更明亮
    check('朗读优先选用美国女声（Samantha / Ava / Google US English 等）',
      pageHtml.includes("const VOICE_PREFERENCE = {") &&
      pageHtml.includes("'Samantha', 'Ava', 'Allison'") &&
      pageHtml.includes('FEMALE_HINTS') && pageHtml.includes('MALE_HINTS'));
    check('语速 1.0 + 音高 1.08（年轻明亮，不再是老的 .9 低沉）',
      pageHtml.includes('utterance.rate = rate;') && pageHtml.includes('utterance.pitch = 1.08;') &&
      !pageHtml.includes('utterance.rate = .9;'));
    // 用真实浏览器语音列表跑一遍 pickVoice 的行为
    const dom2 = new JSDOM(fs.readFileSync(htmlPath, 'utf8'), {
      url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true,
      virtualConsole: vc,
      beforeParse(w2) {
        w2.Audio = undefined; // exercise offline device-voice fallback
        w2.SpeechSynthesisUtterance = function (t) { this.text = t; };
        w2.speechSynthesis = {
          speaking: false, pending: false, paused: false,
          getVoices: () => [
            { lang: 'en-US', name: 'Alex' },
            { lang: 'en-US', name: 'Samantha' },
            { lang: 'en-GB', name: 'Daniel' },
          ],
          addEventListener() {}, resume() {}, cancel() {},
          speak(u) { w2.__picked = u.voice && u.voice.name; w2.__rate = u.rate; w2.__pitch = u.pitch; },
        };
        w2.fetch = () => Promise.reject(new Error('offline'));
      },
    });
    await sleep(400);
    const w2 = dom2.window;
    const usVoice = w2.document.querySelector('.accent-toggle [data-accent="en-US"]');
    if (usVoice) usVoice.click(); // 默认英式，先切到美式再测
    await sleep(60);
    // All demo words may gain local recordings in later batches. Use a test-only
    // spelling so this fallback test remains stable as the queue grows.
    w2.__lexioStudy.goTo(4);
    w2.__lexioStudy.current().word = '__unmapped_voice_fallback_test__';
    w2.document.getElementById('studySpeak').click();
    await sleep(120);
    check('美式发音在有 Alex 与 Samantha 的设备上会挑 Samantha（女声）',
      w2.__picked === 'Samantha', String(w2.__picked));
    check('朗读参数为 rate 1 / pitch 1.08',
      w2.__rate === 1 && w2.__pitch === 1.08, `rate=${w2.__rate} pitch=${w2.__pitch}`);
    w2.__picked=null;
    const w2ExampleButton=w2.document.getElementById('exampleSpeak');
    w2ExampleButton.click();
    check('例句录音无法启动时清楚标注设备 en-US 语音且不冒称 voice-00',
      w2.__picked==='Samantha' && w2.__rate===1 && w2.__pitch===1.08 &&
      w2ExampleButton.textContent.includes('设备语音') && w2ExampleButton.getAttribute('aria-label').includes('不是 voice-00 录音'),
      `voice=${w2.__picked} rate=${w2.__rate} pitch=${w2.__pitch} label=${w2ExampleButton.textContent}`);
    dom2.window.close();

    // iPhone Safari should use device speech immediately when the browser
    // reports offline; online taps still start dictionary audio synchronously.
    const iosDom = new JSDOM(fs.readFileSync(htmlPath, 'utf8'), {
      url: 'https://lexio.test/', runScripts: 'dangerously', pretendToBeVisual: true,
      virtualConsole: vc,
      beforeParse(w3) {
        Object.defineProperty(w3.navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1'});
        Object.defineProperty(w3.navigator,'onLine',{configurable:true,value:false});
        w3.SpeechSynthesisUtterance = function (t) { this.text=t; this.lang=''; };
        w3.speechSynthesis = {
          speaking:false, paused:false, getVoices:()=>[{lang:'en-US',name:'Samantha'}],
          addEventListener(){}, resume(){}, cancel(){}, speak(){w3.__iosTtsCalls=(w3.__iosTtsCalls||0)+1;w3.__iosTtsInsideTap=!!w3.__iosTapActive;},
        };
        w3.Audio = function(src) {
          this.src=src; this.listeners={}; w3.__lastIosAudio=this;
          this.addEventListener=(type,fn)=>{(this.listeners[type]||=[]).push(fn);};
          this.play=()=>{w3.__iosPlayInsideTap=!!w3.__iosTapActive;return Promise.resolve();};
          this.pause=()=>{};
        };
        w3.fetch=()=>Promise.reject(new Error('offline test'));
      },
    });
    await sleep(350);
    const iw=iosDom.window, iosWordButton=iw.document.getElementById('studySpeak');
    const iosUsToggle=iw.document.querySelector('.accent-toggle [data-accent="en-US"]');
    if(iosUsToggle)iosUsToggle.click();
    // Use an explicitly unmapped test spelling; sample words may gain local clips as batches ship.
    iw.__lexioStudy.goTo(4);
    iw.__lexioStudy.current().word='__unmapped_voice_fallback_test__';
    iosWordButton.addEventListener('click',()=>{iw.__iosTapActive=true;},{capture:true});
    iosWordButton.addEventListener('click',()=>{iw.__iosTapActive=false;});
    iosWordButton.click();
    check('iPhone Safari 离线时立即在点击手势内使用 en-US 设备语音',
      !iw.__lastIosAudio && iw.__iosTtsInsideTap===true && (iw.__iosTtsCalls||0)===1,
      `audio=${!!iw.__lastIosAudio} tts=${iw.__iosTtsCalls||0}`);
    Object.defineProperty(iw.navigator,'onLine',{configurable:true,value:true});
    const ttsBeforeOnline=iw.__iosTtsCalls||0;
    iosWordButton.click();
    check('iPhone Safari 在线时仍在点击手势内尝试美式词典音频',
      !!iw.__lastIosAudio && new URL(iw.__lastIosAudio.src).searchParams.get('type')==='2' &&
      iw.__iosPlayInsideTap===true && (iw.__iosTtsCalls||0)===ttsBeforeOnline,
      `audio=${!!iw.__lastIosAudio} type=${iw.__lastIosAudio&&new URL(iw.__lastIosAudio.src).searchParams.get('type')} tts=${iw.__iosTtsCalls||0}`);
    // A successful play() promise is not proof of decoded sound; simulate media failure.
    const mediaError=(iw.__lastIosAudio.listeners.error||[])[0];
    if(mediaError)mediaError();
    await sleep(40);
    check('iPhone Safari 在线词典音频失败后回退系统 en-US 语音',
      (iw.__iosTtsCalls||0)>ttsBeforeOnline,`tts=${iw.__iosTtsCalls||0}`);
    iosDom.window.close();
  }

  check('词卡和口语不使用合成 WAV 端点', !html.includes('local-sentence.wav') && !swSource.includes('renderLexioWave'));
  check('内置词库逐词有记忆线索/复习提示', missingMnemonics === 0 &&
    bundledWords.filter((word) => word.mnemonicSource === 'generated-recall-cue').length > 0,
    `missing=${missingMnemonics}`);

  // ---------- 8b. 搜索框不会被手机浏览器放大 ----------
  const viewportMeta = doc.querySelector('meta[name="viewport"]').getAttribute('content');
  check('禁止双击缩放且保留用户手势缩放', !/maximum-scale|user-scalable/.test(viewportMeta));
  check('搜索框字号 ≥16px（iOS Safari 不触发聚焦放大）',
    /\.search-input, #wordSearch, #phraseSearch, \.source-url-input \{ font-size: 16px/.test(cssText) &&
    /\.search-input, #wordSearch, #phraseSearch \{ font-size: 16px !important; \}/.test(cssText));
  // 逐条检查手机断点里所有 display:none 规则，确认没有一条会命中首页进度卡
  (function () {
    const card = doc.querySelector('#top .hero-visual');
    const cardClasses = [...card.classList];
    const mobileBlocks = [];
    cssText.replace(/@media\s*\(max-width:\s*760px\)\s*\{/g, (match, offset) => {
      let depth = 1, i = offset + match.length;
      const start = i;
      for (; i < cssText.length && depth > 0; i += 1) {
        if (cssText[i] === '{') depth += 1;
        else if (cssText[i] === '}') depth -= 1;
      }
      mobileBlocks.push(cssText.slice(start, i - 1));
      return match;
    });
    const hideRules = [];
    mobileBlocks.forEach((block) => {
      block.replace(/([^{}]+)\{([^{}]*)\}/g, (all, selector, body) => {
        if (/display\s*:\s*none/.test(body)) hideRules.push(selector.trim());
        return all;
      });
    });
    const hitsCard = hideRules.some((selector) => selector.split(',').some((part) => {
      const simple = part.trim();
      if (!simple.startsWith('body[data-app-view="home"]')) return false;
      const wanted = [...simple.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
      const nots = [...simple.matchAll(/:not\(\.([\w-]+)\)/g)].map((m) => m[1]);
      if (!wanted.length) return false;
      if (!wanted.every((cls) => cardClasses.includes(cls))) return false;
      return !nots.some((cls) => cardClasses.includes(cls));
    }));
    check('首页进度卡不会被手机断点里的 display:none 命中',
      !!card && cardClasses.includes('hero-progress') && !hitsCard,
      `hide rules: ${hideRules.join(' | ') || 'none'}`);
  })();

  {
    // 任何可输入的文本控件都必须 ≥16px，否则 iOS 聚焦时会放大整页
    const textFields = [...doc.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), textarea, select')];
    const uncovered = textFields.filter((el) => {
      const id = el.id ? `#${el.id}` : '';
      const cls = el.className ? `.${String(el.className).trim().split(/\s+/).join('.')}` : '';
      return !(id && cssText.includes(id)) && !(cls && cssText.includes(cls.split('.')[1]));
    });
    check('所有文本输入框都有 16px 字号规则（iOS 聚焦不缩放）',
      textFields.length > 0 && uncovered.length === 0,
      `${textFields.length} fields, uncovered: ${uncovered.map((el) => el.id || el.className).join(', ') || 'none'}`);
  }

  check('手机布局不会误把真实进度卡一起隐藏',
    cssText.includes('body[data-app-view="home"] .hero-visual:not(.hero-progress)') &&
    !cssText.includes('body[data-app-view="home"] .hero-visual,\n      body[data-app-view="home"] .hero-social'));
  check('手机首页是仪表盘：标题之后就是真实数字，营销段落只留桌面端',
    cssText.includes('body[data-app-view="home"] .hero-pill,\n      body[data-app-view="home"] .hero-lede,\n      body[data-app-view="home"] .hero-meta { display: none !important; }'));
  check('搜索框有 16px 内联回退，避免样式加载前的放大',
    doc.getElementById('wordSearch').getAttribute('style') !== null ||
    html.includes('id="wordSearch"') && html.includes('id="phraseSearch"') &&
    typeof window.__lexioSearchRelease === 'function');

  // ---------- 9. 本次请求的界面行为 ----------
  // 6) 安装按钮 → 安装引导（含视频）
  await setHashSettled('#top');
  const installBtn = doc.getElementById('installBtn');
  check('右上角安装按钮文案为「安装」', installBtn && installBtn.textContent.trim() === '安装');
  installBtn.click();
  await sleep(80);
  const installDialog = doc.getElementById('installDialog');
  check('点安装 → 打开安装引导弹窗', !!installDialog && installDialog.hasAttribute('open'));
  check('安装引导内有安装视频与手动步骤',
    !!doc.getElementById('installVideo') &&
    !!installDialog.querySelector('source[src="./media/install-guide.mp4"]') &&
    !!installDialog.querySelector('source[type="video/mp4"]') &&
    installDialog.textContent.includes('添加到主屏幕'));

  // 6b) 首页「日常口语」入口 → 词库视图的口语模式
  await setHashSettled('#top');
  const phraseEntry = doc.querySelector('[data-open-daily-phrases]');
  // 2b) “让每个目标都有清晰路线”下面的日常短句标签卡
  const tagBoard = doc.getElementById('phraseTagBoard');
  // 首页必须立刻有内容（静态骨架），词库载入后再换成带场景筛选的实时标签
  const skeletonTags = [...(tagBoard ? tagBoard.querySelectorAll('.phrase-tag') : [])];
  check('目标页有日常短句标签卡（首页立即可见，不用等口语句库）',
    skeletonTags.length === 9 && skeletonTags.every((a) => /100 句/.test(a.textContent)),
    `${skeletonTags.length} tags`);
  await sleep(400);
  const tagLinks = [...tagBoard.querySelectorAll('[data-phrase-tag]')];
  check('标签卡由真实口语句库渲染（可点击的场景标签）',
    tagLinks.length === 9 && tagLinks.every((a) => /\d+ 句/.test(a.textContent)),
    `${tagLinks.length} clickable tags`);
  check('标签数量与口语句库一致（每个场景 100 句）',
    tagLinks.every((a) => /100 句/.test(a.textContent)),
    tagLinks.map((a) => a.textContent.trim().replace(/\s+/g, ' ')).slice(0, 3).join(' | '));
  tagLinks[1].click();
  await sleep(700);
  check('点标签 → 进入词库并把该场景作为筛选条件',
    doc.body.getAttribute('data-app-view') === 'library' &&
    [...doc.querySelectorAll('#phraseCategories [data-phrase-category]')]
      .some((b) => b.dataset.phraseCategory === tagLinks[1].dataset.phraseTag && b.getAttribute('aria-pressed') === 'true') &&
    doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length === 50,
    tagLinks[1].dataset.phraseTag);
  await setHashSettled('#top');

  check('首页有「日常口语」入口', !!phraseEntry);
  phraseEntry.click();
  await sleep(700);
  const phrasePanel = doc.getElementById('dailyPhrasesMode');
  const wordPanel = doc.getElementById('wordBankMode');
  check('点「日常口语」→ 词库视图切换为口语模式并渲染句子',
    doc.body.getAttribute('data-app-view') === 'library' &&
    phrasePanel && !phrasePanel.hidden && phrasePanel.classList.contains('is-active') &&
    wordPanel && wordPanel.hidden &&
    doc.querySelector('[data-library-mode="phrases"]').getAttribute('aria-selected') === 'true' &&
    doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length > 0,
    `phrases=${doc.querySelectorAll('#dailyPhraseGrid .phrase-item').length} hidden=${phrasePanel && phrasePanel.hidden}`);

  // 7) 例句来源 → 随机一张词卡背面
  doc.querySelector('[data-close-dialog]').click();
  await sleep(60);
  const beforeRandom = doc.getElementById('studyWord').textContent;
  doc.querySelector('[data-open-random-example]').click();
  await sleep(600);
  check('例句来源按钮 → 打开学习视图并翻到词卡背面',
    doc.body.getAttribute('data-app-view') === 'study' &&
    doc.getElementById('wordCardFlip').classList.contains('is-flipped') &&
    doc.getElementById('studyExample').textContent.length > 10,
    `word=${doc.getElementById('studyWord').textContent} (was ${beforeRandom})`);

  // 8) 游戏化闯关 → 好友对战
  await setHashSettled('#top');
  const battleLinks = [...doc.querySelectorAll('[data-open-battle]')];
  check('“游戏化闯关”与首页“好友对战”都已接线', battleLinks.length >= 2);
  battleLinks[0].click();
  await sleep(700);
  check('点游戏化闯关 → 进入学习视图的好友对战并开始匹配',
    doc.body.getAttribute('data-app-view') === 'study' &&
    doc.querySelector('[data-study-panel="battle"]').classList.contains('is-active') &&
    doc.getElementById('battleState').textContent !== '未开始',
    `state=${doc.getElementById('battleState').textContent}`);
  // 让对战计时器结束，避免污染后面的测试
  await sleep(4200);

  // 9) 记忆曲线 / 进展 = 本机真实记录
  const progressApi = window.__lexioProgress;
  check('进度 API 暴露本机真实数据', !!progressApi && typeof progressApi.mastered === 'function');
  const weakBefore = progressApi.weak();
  await setHashSettled('#study');
  doc.querySelector('[data-demo-tab="plan"]').click();
  await sleep(50);
  const masteredBefore = progressApi.mastered().length;
  // 确保测试词没有被前面的用例标记过，避免重复点击同一张卡
  if (window.__lexioStudy && typeof window.__lexioStudy.goTo === 'function') {
    const masteredSet = new Set(progressApi.mastered());
    for (let probe = 0; probe < 12; probe += 1) {
      const cur = window.__lexioStudy.current && window.__lexioStudy.current();
      if (cur && !masteredSet.has(cur.word)) break;
      window.__lexioStudy.goTo(probe + 1);
    }
  }
  // 今日计数只加一次：按钮本身记录一次，markMastered 不再重复记录
  const histBefore = JSON.parse(window.localStorage.getItem('lexio.studyHistory') || '[]');
  const todayKey = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
  const knownBeforeDay = (histBefore.find(r => r.day === todayKey) || {}).known || 0;
  await sleep(40);
  doc.getElementById('knownWord').click();
  const histAfter = JSON.parse(window.localStorage.getItem('lexio.studyHistory') || '[]');
  const knownAfterDay = (histAfter.find(r => r.day === todayKey) || {}).known || 0;
  check('点“记住了”今日计数只 +1，不重复记录', knownAfterDay - knownBeforeDay === 1);
  await sleep(80);
  const masteredAfterKnown = progressApi.mastered().length;
  const weakAfterKnown = progressApi.weak();
  const againWord = (window.__lexioStudy.current() || {}).word;
  const wasAlreadyWeak = window.__lexioWeak ? window.__lexioWeak.list().includes(againWord) : false;
  doc.getElementById('againWord').click();
  await sleep(80);
  // 点「还不熟悉」：当前词进入薄弱队列（已在队列里不重复计数）、并退出已记住
  check('已记住 / 没记牢随实际标记变化',
    masteredAfterKnown === masteredBefore + 1 &&
    window.__lexioWeak.list().includes(againWord) &&
    progressApi.weak() === weakAfterKnown + (wasAlreadyWeak ? 0 : 1) &&
    !progressApi.mastered().includes(againWord),
    `mastered=${masteredBefore}→${masteredAfterKnown} weak=${weakBefore}→${weakAfterKnown}→${progressApi.weak()} (wasWeak=${wasAlreadyWeak})`);
  doc.querySelector('[data-demo-tab="memory"]').click();
  // 面板渲染由 updateProgressUI 触发；jsdom 里的定时器偶有延迟，等它落定再断言
  for (let settle = 0; settle < 20; settle += 1) {
    if (doc.getElementById('memoryMastered').textContent === String(progressApi.mastered().length)) break;
    window.__lexioProgress.refresh();
    await sleep(30);
  }
  const memoryOk = doc.getElementById('memoryMastered').textContent === String(progressApi.mastered().length) &&
    doc.getElementById('memoryWeak').textContent === String(progressApi.weak()) &&
    /^\d+$/.test(doc.getElementById('studyStreak').textContent);
  check('记忆面板显示真实已记住 / 没记牢 / 连续天数', memoryOk,
    `mastered=${doc.getElementById('memoryMastered').textContent}/${progressApi.mastered().length} weak=${doc.getElementById('memoryWeak').textContent}/${progressApi.weak()}`);
  // 学习页左下“今日学习进度”条必须来自真实比例，而不是虚构的每日 30 词配额
  const stats = JSON.parse(window.localStorage.getItem('lexio.dailyStats') || '{}');
  window.__lexioProgress.refresh();
  const expectedPct = (Number(stats.known) + Number(stats.again))
    ? Math.round((Number(stats.known) / (Number(stats.known) + Number(stats.again))) * 100) : 0;
  const meterWidth = parseFloat(doc.getElementById('studyProgress').style.width) || 0;
  check('学习页进度条按今日真实标记比例显示',
    Math.abs(meterWidth - expectedPct) < 0.6,
    `width=${meterWidth}% expected=${expectedPct}% (known=${stats.known} again=${stats.again})`);
  check('页面里不再出现虚构的 30 词每日配额',
    !html.includes('const target = 30') && !html.includes('本轮学习计划'));

  check('最近 7 天柱状图按本机记录渲染 7 根柱子',
    doc.querySelectorAll('#memoryBars > div').length === 7);

  // Learning-journal metric cards must navigate to the actual local records,
  // not just animate or display a decorative count.
  doc.querySelector('#appTabbar a[data-tab="progress"]').click();
  await sleep(600);
  check('底部“记录”选项卡实际进入学习记录页',
    doc.body.dataset.appView==='progress' && doc.querySelectorAll('#progress .record-metric').length===3);
  const knownMetric = doc.querySelector('[data-record-filter="known"]');
  const weakMetric = doc.querySelector('[data-record-filter="weak"]');
  const recordPanel = doc.getElementById('recordWordPanel');
  const expectedKnownWords = progressApi.mastered();
  knownMetric.click();
  const renderedKnownWords = [...doc.querySelectorAll('#recordWordList li strong')].map(el=>el.textContent);
  check('点击累计已记住显示完整本机已掌握单词列表',
    !recordPanel.hidden && doc.getElementById('recordWordListTitle').textContent==='已掌握单词' &&
    Number(doc.getElementById('recordWordListSummary').textContent.split(' ')[0].replace(/,/g,''))===expectedKnownWords.length &&
    expectedKnownWords.every(word=>renderedKnownWords.includes(word)) && knownMetric.getAttribute('aria-expanded')==='true' &&
    recordPanel.tabIndex===-1 && doc.activeElement===recordPanel,
    `rendered=${renderedKnownWords.length} expected=${expectedKnownWords.length}`);
  const expectedWeakWords = window.__lexioWeak.list();
  weakMetric.click();
  const renderedWeakWords = [...doc.querySelectorAll('#recordWordList li strong')].map(el=>el.textContent);
  check('点击待巩固显示本机未掌握单词列表',
    !recordPanel.hidden && doc.getElementById('recordWordListTitle').textContent==='待巩固单词' &&
    Number(doc.getElementById('recordWordListSummary').textContent.split(' ')[0].replace(/,/g,''))===expectedWeakWords.length &&
    expectedWeakWords.every(word=>renderedWeakWords.includes(word)) && weakMetric.getAttribute('aria-expanded')==='true' && knownMetric.getAttribute('aria-expanded')==='false',
    `rendered=${renderedWeakWords.length} expected=${expectedWeakWords.length}`);
  doc.querySelector('[data-close-record-list]').click();
  check('单词列表关闭按钮恢复折叠状态', recordPanel.hidden && weakMetric.getAttribute('aria-expanded')==='false');
  const memoryMetric=doc.getElementById('recordStreak').closest('[data-open-memory]');
  check('三张记录卡都是可操作的整卡控件',
    knownMetric.tagName==='BUTTON' && weakMetric.tagName==='BUTTON' && !knownMetric.disabled && !weakMetric.disabled &&
    memoryMetric.tagName==='A' && memoryMetric.getAttribute('href')==='#study');
  check('三张真实指标卡有呼吸灯与明确的触控反馈',
    doc.querySelectorAll('#progress .record-metrics>.record-metric').length===3 &&
    cssText.includes('record-metric::after') && cssText.includes('animation:edgeBreath 2.6s ease-in-out infinite') &&
    cssText.includes('prefers-reduced-motion:no-preference') && cssText.includes('prefers-reduced-motion:reduce') &&
    cssText.includes('touch-action:manipulation') && cssText.includes('pointer-events:auto') && cssText.includes('.record-metric:active'));
  memoryMetric.click();
  await sleep(80);
  check('点击连续学习实际跳到记忆引擎并更新导航地址',
    doc.body.dataset.appView==='study' && window.location.hash==='#study' &&
    doc.querySelector('[data-study-panel="memory"]').classList.contains('is-active') &&
    doc.querySelector('[data-demo-tab="memory"]').getAttribute('aria-selected')==='true');
  await setHashSettled('#progress');

  // 11) 到期前 14 / 7 / 1 天本机提醒
  const shownDay = new Date();
  const startAt = Date.now() - 6 * 86400000 - 3600000; // 距到期约 23 小时
  window.localStorage.setItem('lexio.demoTrialStarted', String(startAt));
  window.localStorage.removeItem('lexio.reminderShown');
  const reminderFn = window.__lexioMaybeReminder;
  check('提醒函数已暴露', typeof reminderFn === 'function');
  if (typeof reminderFn === 'function') {
    reminderFn();
    await sleep(60);
    const reminder = doc.getElementById('reminderDialog');
    check('到期前 1 天打开 App → 弹出本机到期提醒',
      reminder.hasAttribute('open') && doc.getElementById('reminderCopy').textContent.includes('1 天'),
      doc.getElementById('reminderTitle').textContent);
    const stored = JSON.parse(window.localStorage.getItem('lexio.reminderShown') || '{}');
    check('同一天同阶段不重复弹窗', !!stored[1]);
    doc.getElementById('reminderLaterBtn').click();
    await sleep(40);
    check('点“稍后处理”关闭提醒', !reminder.hasAttribute('open'));
  }
  window.localStorage.removeItem('lexio.demoTrialStarted');
  window.localStorage.removeItem('lexio.reminderShown');

  // 12/13) 采购与学校服务文案
  const teamText = doc.querySelector('.team-row').textContent + doc.querySelector('.price-card').textContent;
  const teamOk = !doc.body.textContent.includes('团队版') && !teamText.includes('pricing.config.json');
  check('老师/学校采购区只做宣传，不提团队版接入', teamOk);
  check('FAQ 写入面向中学/大学的学习跟进与模板服务说明',
    doc.getElementById('faq').textContent.includes('学习跟进服务') &&
    doc.getElementById('faq').textContent.includes('模板') &&
    !/多所中学|多所大学|合作学校|已有\s*\d+\s*所/.test(doc.getElementById('faq').textContent));
  check('宣传页无虚构成绩/用户数字',
    !pageHtml.includes('平均词汇量') && !pageHtml.includes('提升 23%') && !pageHtml.includes('% 记忆保持'));

  // 13a) 全屏 / 开发信息 / 学校文案 / 包月两句话
  check('iOS 全屏所需 meta 齐全（主屏快捷方式打开时无地址栏）',
    pageHtml.includes('<meta name="apple-mobile-web-app-capable" content="yes">') &&
    pageHtml.includes('<meta name="mobile-web-app-capable" content="yes">') &&
    pageHtml.includes('apple-mobile-web-app-status-bar-style') &&
    pageHtml.includes('viewport-fit=cover') &&
    manifest.display === 'fullscreen' && manifest.display_override.includes('standalone') && Array.isArray(manifest.display_override));
  check('页面不出现开发相关字样（IndexedDB / PWA / 不上传服务器）',
    !/IndexedDB|indexedDB/.test(visibleText) && !/\bPWA\b/.test(visibleText) &&
    !/不上传|不会上传/.test(visibleText),
    (visibleText.match(/IndexedDB|\bPWA\b|不上传|不会上传/g) || []).join(',') || 'clean');
  {
    const faq = doc.getElementById('faq');
    const q = [...faq.querySelectorAll('summary')].find((el) => el.textContent.trim() === '我们能提供什么？');
    check('学校/老师 FAQ 标题改为「我们能提供什么？」并写明服务类目',
      !!q && faq.textContent.includes('我们是专业提供学习辅助服务类目及学习跟进服务') &&
      !faq.textContent.includes('学校、老师可以获得哪些支持'),
      q ? q.textContent.trim() : 'missing');
  }
  {
    const life = doc.querySelector('.price-card .price-life');
    const lines = life ? [...life.querySelectorAll('span')].map((el) => el.textContent.trim()) : [];
    check('包月宣传卡加入两句生活化文案（独立配色）',
      lines.length === 2 && lines[0] === '日常英语及情境英语练习' && lines[1] === '一个软件从小学到留学' &&
      cssText.includes('.price-life span') && cssText.includes('.price-life span:first-child'),
      lines.join(' / '));
    check('包月卡在每日学习之外强调生活场景（不是只讲考试）',
      doc.getElementById('pricing').textContent.includes('日常英语') &&
      doc.getElementById('pricing').textContent.includes('留学'));
  }
  check('浅色化的产品体验区不再使用深色大块（配色失衡修复）',
    cssText.includes('.showcase-intro { background: var(--cream);') &&
    cssText.includes('.showcase-card:before') &&
    !/<section class="dark-section showcase-intro"/.test(pageHtml));

  // 13b) 所有页内链接都指向真实存在的区块（App 外壳不能有死链）
  {
    const ids = new Set([...doc.querySelectorAll('[id]')].map((el) => el.id));
    const dead = [...new Set([...doc.querySelectorAll('a[href^="#"]')]
      .map((a) => a.getAttribute('href').slice(1))
      .filter((target) => target && target !== 'main' && !ids.has(target)))];
    check('页内锚点全部有对应区块（无死链）', dead.length === 0, dead.join(', ') || 'ok');
  }

  // 14) 老用户升级：安装过的词库会被内容迁移修正（不再夹带中文例句）
  {
    const fnStart = pageHtml.indexOf('async function mergeBundledStudyContent(meta)');
    let fnSource = '';
    if (fnStart >= 0) {
      let depth = 0;
      for (let i = pageHtml.indexOf('{', fnStart); i < pageHtml.length; i += 1) {
        if (pageHtml[i] === '{') depth += 1;
        else if (pageHtml[i] === '}') { depth -= 1; if (depth === 0) { fnSource = pageHtml.slice(fnStart, i + 1); break; } }
      }
    }
    check('内容迁移函数存在（老用户升级路径）', fnSource.length > 100);
    const bundled = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'original-site-wordbank.json'), 'utf8'));
    const bundledRecords = bundled.books.flatMap((b) => (b.words || []).map((w) => ({ ...w, category: w.category || b.category || b.name })));
    const normalize = (item) => ({
      id: item.id || `${item.category || 'x'}-${item.word}`, word: item.word, category: item.category || 'x',
      meaning: item.meaning || '', phonetic: item.phonetic || '', pos: item.pos || '',
      example: item.example || '', exampleSource: item.exampleSource || '',
      exampleTranslation: item.exampleTranslation || '', mnemonic: item.mnemonic || '',
      mnemonicSource: item.mnemonicSource || '',
    });
    // Simulate an install whose IndexedDB copy still has the 8,587 mix-language
    // gloss examples the previous bundle shipped.
    const installed = bundledRecords.slice(0, 900).map((w, i) => normalize({
      ...w,
      example: i % 3 === 0 ? `The word “${w.word}” means “释义” in this context.` : (w.example || ''),
      exampleSource: i % 3 === 0 ? 'generated-gloss-prompt' : (w.exampleSource || ''),
    }));
    const chineseBefore = installed.filter((w) => /[\u4e00-\u9fff]/.test(w.example)).length;
    let persisted = null;
    const runner = new Function(
      'fetch', 'extractRecords', 'normalizeWord', 'persistWordRecords', 'idbSetMeta',
      'BUNDLED_CONTENT_VERSION', 'bank', 'meta',
      `return (async () => { ${fnSource}; await mergeBundledStudyContent(meta); return bank; })();`
    );
    const migrated = await runner(
      () => Promise.resolve({ ok: true, json: () => Promise.resolve(bundled) }),
      () => bundledRecords,
      (item) => normalize(item),
      async (records) => { persisted = records; },
      async () => {},
      (pageHtml.match(/BUNDLED_CONTENT_VERSION\s*=\s*'([^']+)'/) || [])[1] || 'v0',
      installed,
      { isDemo: false, contentVersion: 'example-mnemonic-2026-11-v1' }
    );
    const chineseAfter = migrated.filter((w) => /[\u4e00-\u9fff]/.test(w.example)).length;
    check('已安装用户的旧中文例句会被迁移替换为纯英文',
      chineseBefore > 0 && chineseAfter === 0 && !!persisted,
      `before=${chineseBefore} after=${chineseAfter}`);
    const version = (pageHtml.match(/BUNDLED_CONTENT_VERSION\s*=\s*'([^']+)'/) || [])[1];
    check('内容版本号已递增，老客户端会触发这次迁移',
      version === 'school-grades-2026-11-v19', String(version));

    const explicitMigrations = bundled.metadata.exampleTextMigrations || {};
    const migrationEntries = Object.entries(explicitMigrations);
    const bundledById = new Map(bundledRecords.map(record => [record.id, record]));
    const correctedGradeExamples = {
      'school-us6-outback': ['The family went camping outback.', 'The family went camping in the Australian outback.'],
      'school-us6-testify': ['The expert was called to testify about.', 'The expert was called to testify in court.'],
      'school-us6-crawling': ['The baby learns crawling.', 'The baby is crawling across the floor.'],
      'school-us6-discharge': ['The hospital staff ensures patients discharge properly.', 'The hospital staff must discharge patients safely.'],
      'school-us6-truthful': ['The teacher wanted truthful', 'The teacher wanted a truthful answer.'],
      'school-us6-trample': ['We must be careful not to trample', "Please stay on the path so we don't trample the flowers."],
      'school-us7-variety': ['The store has a variety', 'The store sells a wide variety of fruit.'],
      'school-us7-impression': ['The artist made beautiful impression.', 'The artist made a strong impression on the audience.'],
      'school-us7-memorize': ['The actor needs to memorize script', 'The actor needs to memorize the script.'],
      'school-us7-estimated': ['The cost is estimated', 'The engineer estimated the cost of the repair.'],
      'school-us6-gangster': ['The gangster is trying to change', 'The former gangster wants to change his life.'],
      'school-us7-certainty': ['The test showed certainty about.', 'She answered the question with certainty.'],
      'school-us9-authorise': ['You must get her to authorise.', 'The principal must authorise the field trip before it can take place.'],
      'school-us7-underwear': ['underwear is an essential part of my outfit.', 'She packed a clean pair of underwear for the weekend trip.'],
      'school-us7-laborer': ['The migrant laborer faces many challenges', 'The laborer repaired the old fence before sunset.'],
      'school-us8-omelette': ['The chef makes big omelette.', 'The chef made a cheese omelette for breakfast.'],
      'school-us8-interfere': ['The noise will interfere outside.', 'Loud music can interfere with my concentration.'],
      'school-us8-stockpile': ['Government builds emergency stockpile.', 'The town keeps a stockpile of water for emergencies.'],
      'school-us9-courgette': ['The farmer grows big courgette.', 'She sliced a courgette and added it to the soup.'],
      'school-us9-housework': ['My mom teaches me housework', 'I help my family with the housework on weekends.'],
      'school-us9-sightseeing': ['My family loves sightseeing places', 'We spent the afternoon sightseeing in the city.'],
      'school-us9-outwardly': ['The students interact outwardly with their teachers freely', 'Outwardly, she seemed calm, but she felt nervous.'],
      'school-us9-memorise': ['The actor needs to memorise script', 'The actor needs to memorise the script before opening night.'],
      'school-us9-caribbean': ['The caribbean is a big ocean.', 'The Caribbean islands are known for their warm climate.'],
      'school-us9-pleasantly': ['The waitress serves us pleasantly and fast', 'The waitress greeted us pleasantly and served our meal quickly.'],
      'school-us9-presidency': ['The presidency role is big.', 'She studied the powers and duties of the presidency.'],
      'school-us9-jealously': ['He feels jealously when I get to go to camp.', 'He watched jealously as his friend received the award.'],
      'school-us9-devastate': ['The hurricane will devastate people.', "The team's defeat would devastate its fans."],
      'school-us9-drinkable': ['The company makes drinkable filters', 'After testing, the water sample was found to be drinkable.'],
      'school-us9-unnatural': ['He feels very sad and acts unnatural outside now', "The actor's movements looked unnatural on stage."],
    };
    const gradeCorrectionsMatch = Object.entries(correctedGradeExamples).every(([id, [from, to]]) =>
      bundledById.get(id)?.example === to &&
      explicitMigrations[id]?.from === from && explicitMigrations[id]?.to === to
    );
    check('30 条美国年级例句语法/完整性修正确保旧安装按词条 ID 精确迁移',
      Object.keys(correctedGradeExamples).length === 30 && gradeCorrectionsMatch);

    const reviewedGradeExamples = {
      'school-us6-wrongly': ['The new employee was trained wrongly somehow.', 'The employee was wrongly blamed for the mistake.'],
      'school-us6-starving': ['The homeless man is starving.', 'The lost dog was starving when a family found it.'],
      'school-us6-contempt': ['The courtroom erupted in a moment of contempt for the verdict.', 'The audience showed contempt for the unfair verdict.'],
      'school-us6-dropout': ['The school counselor talks to the dropout student daily.', 'The dropout returned to school to earn a diploma.'],
      'school-us6-cripple': ['The economic downturn can cripple small businesses.', "A prolonged power outage could cripple the factory's production."],
      'school-us6-flirting': ['The teacher discussed flirting.', 'The novel describes two characters flirting at a school dance.'],
      'school-us6-dreadful': ['dreadful things can be caused by bad decisions.', 'The team had a dreadful start to the season.'],
      'school-us6-suppress': ['The new policy will suppress freedom.', 'The editor tried to suppress the story.'],
      'school-us6-slaughter': ['The government regulates animal slaughter.', 'Animal slaughter is regulated by law.'],
      'school-us6-brewery': ['The local brewery offers free samples.', 'The old brewery is now a local history museum.'],
      'school-us6-strangle': ['The venomous snake is going to strangle its prey.', 'Thick vines can strangle the young trees around them.'],
      'school-us6-probable': ['The detective searched for probable clues carefully', 'Rain is probable this afternoon.'],
      'school-us6-visibly': ['The effects of the storm are visibly damaging', 'The storm visibly damaged the roof.'],
      'school-us7-cowardly': ['The boy in my class often acts cowardly around others.', 'His cowardly actions hurt his teammates.'],
      'school-us7-ungodly': ['The novel described an ungodly character.', 'We waited an ungodly long time for the bus.'],
      'school-us7-cigarette': ['The man smokes a cigarette outside.', 'A street cleaner picked up a cigarette butt from the sidewalk.'],
      'school-us7-elaborate': ['elaborate means bigger.', 'The artist added elaborate patterns to the vase.'],
      'school-us7-conclusion': ["The math problem's answer is 12, not conclusion.", 'In conclusion, the evidence supports the proposal.'],
      'school-us7-holocaust': ['The holocaust was a tragic historical event.', 'The Holocaust was a tragic historical event.'],
      'school-us7-signpost': ['signpost has signs.', 'A wooden signpost marked the trail through the forest.'],
      'school-us7-corruption': ["The government official took money illegally, that's corruption", 'The official was arrested for corruption.'],
      'school-us7-primitive': ['The primitive tribe lived simply.', 'The archaeologist compared primitive stone tools with later designs.'],
      'school-us7-checkpoint': ['The border has a strict checkpoint', 'Drivers stopped at the border checkpoint.'],
      'school-us7-dynamite': ['dynamite is used safely.', 'The museum displayed a replica of a dynamite box from the old mine.'],
      'school-us7-shortness': ['The movie had shortness.', 'The shortness of the book made it easy to finish.'],
      'school-us7-toothpaste': ['toothpaste is good for mornings.', 'The dentist recommended a toothpaste with fluoride.'],
      'school-us7-protection': ['We discuss protection.', 'A helmet provides protection for your head.'],
      'school-us7-bulimia': ['bulimia is a mental health problem.', 'Bulimia is a serious eating disorder that deserves compassionate care.'],
      'school-us7-ageless': ['The ageless beauty shines', 'The ageless story continues to inspire readers.'],
      'school-us7-inspection': ['We have inspection daily now.', 'The school schedules a fire inspection every year.'],
      'school-us7-ideology': ["The politician's ideology helped people.", "The author's ideology shaped the themes of her books."],
      'school-us8-settlement': ['The Native Americans taught the settlers about the settlement.', 'The settlement grew around a small harbor.'],
      'school-us8-bartender': ['The bartender creates drinks.', 'The bartender served drinks to the guests.'],
      'school-us8-raspberry': ['My favorite is raspberry', 'My favorite ice cream flavor is raspberry.'],
      'school-us8-overboard': ['The crew tried to save him when he went overboard suddenly.', 'A life ring was thrown to the sailor who fell overboard.'],
      'school-us8-thereafter': ['The students work thereafter.', 'The train departed at noon, and shortly thereafter, the platform was empty.'],
      'school-us8-furthermore': ['The book is fun. furthermore, it teaches.', 'The course is affordable; furthermore, it includes all materials.'],
      'school-us9-hypocrite': ['The politician was called a hypocrite by the media.', 'The character is a hypocrite because he demands honesty but often lies.'],
      'school-us9-similarly': ['My brother runs similarly fast.', 'The twins dress similarly, so their friends often confuse them.'],
      'school-us9-execution': ['The judge ordered an execution.', 'The careful execution of the plan helped the team succeed.'],
      'school-us9-battlefield': ['The general walked on the battlefield', 'The general walked across the battlefield.'],
      'school-us9-diarrhoea': ['diarrhoea is often caused by bacteria.', 'Diarrhoea is often caused by bacteria.'],
      'school-us9-unfriendly': ['The unfriendly store owner yelled loudly.', 'The unfriendly receptionist ignored our greeting.'],
      'school-us9-alcoholic': ['The community supported the alcoholic family member.', 'The term alcoholic can sound stigmatizing, so many people prefer person-first language.'],
      'school-us9-sympathize': ['The charity helps us sympathize with poor people.', 'She could sympathize with a neighbor who had lost a job.'],
      'school-us6-cocktail': ['The mixologist created a unique cocktail recipe.', 'The chef served a fruit cocktail for dessert.'],
      'school-us8-guerrilla': ['guerrilla warfare was used in the Vietnam War.', 'Guerrilla warfare shaped the course of the Vietnam War.'],
      'school-us8-aggression': ['The psychologist studied child aggression patterns.', 'The psychologist studied patterns of aggression among children.'],
      'school-us6-downfall': ["The city's downfall was caused by war.", "The company's downfall began after years of poor decisions."],
      'school-us7-suspicious': ['The stranger looks very suspicious.', 'The suspicious package was reported to airport security.'],
      'school-us6-backward': ['The athlete runs backward quickly around.', 'The athlete runs backward around the track.'],
      'school-us6-cascade': ['The hikers watched the cascade from upstairs.', 'Water flowed over the rocks in a small cascade.'],
      'school-us6-densely': ['The painting is densely covered with colors.', 'Tall trees grow densely in the valley.'],
      'school-us6-dominate': ['The big and powerful dog will dominate other small animals easily.', 'The old castle dominates the valley from its hilltop.'],
      'school-us6-exclaim': ['The tourists exclaim with wonder freely.', 'The children exclaimed when they saw the rainbow.'],
    };
    const reviewedGradeCorrectionsMatch = Object.entries(reviewedGradeExamples).every(([id, [from, to]]) => {
      const word = bundledById.get(id), migration = explicitMigrations[id];
      return word?.example === to && word?.exampleSource === 'Lexio · 例句复核' &&
        migration?.from === from && migration?.to === to;
    });
    check('55 条美国年级例句经人工文字复核，修正自然度/语法/语义并保留精确旧文迁移',
      Object.keys(reviewedGradeExamples).length === 55 && reviewedGradeCorrectionsMatch);

    const gradeBundleRow=bundledById.get(usGradeWords[0].id);
    const oldEnglishMeaningInstall=[normalize({...gradeBundleRow,meaning:gradeBundleRow.meaningEn})];
    let meaningMigrationPersisted=null;
    const migratedGradeMeaning=await runner(
      async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,
      async(records)=>{meaningMigrationPersisted=records;},async()=>{},version,
      oldEnglishMeaningInstall,{isDemo:false,contentVersion:'school-grades-2026-11-v9'}
    );
    check('已安装美国年级词库的旧英文释义按词条ID精确迁移为中文',
      migratedGradeMeaning[0].meaning===gradeBundleRow.meaning && !!meaningMigrationPersisted);
    const customMeaningInstall=[normalize({...gradeBundleRow,meaning:'学习者自定义释义'})];
    const keptCustomMeaning=await runner(
      async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,
      customMeaningInstall,{isDemo:false,contentVersion:'school-grades-2026-11-v9'}
    );
    check('释义迁移保留与旧版英文值不匹配的用户自定义释义',keptCustomMeaning[0].meaning==='学习者自定义释义');
    const ipaBundleRow=bundledById.get('school-us4-duvet');
    const oldIpaInstall=[normalize({...ipaBundleRow,phonetic:''})];
    const migratedIpaInstall=await runner(
      async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,
      oldIpaInstall,{isDemo:false,contentVersion:'school-grades-2026-11-v8'}
    );
    const customIpaInstall=[normalize({...ipaBundleRow,phonetic:'user-custom-ipa'})];
    const preservedCustomIpa=await runner(
      async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,
      customIpaInstall,{isDemo:false,contentVersion:'school-grades-2026-11-v8'}
    );
    check('v9 内容迁移为旧美国词卡补上缺失 IPA，同时保留用户自定义音标',
      migratedIpaInstall[0]?.phonetic===ipaBundleRow.phonetic && preservedCustomIpa[0]?.phonetic==='user-custom-ipa',
      `added=${migratedIpaInstall[0]?.phonetic} custom=${preservedCustomIpa[0]?.phonetic}`);
    const migrationRecord = bundledById.get(migrationEntries[0]?.[0]);
    const rewrittenInstall = migrationEntries.map(([id, migration]) => {
      const record = bundledById.get(id);
      const oldExample = Array.isArray(migration.from) ? migration.from[0] : migration.from;
      return normalize({
        ...record,
        example: oldExample,
        exampleSource: 'dictionary:old-source',
        exampleTranslation: '这条旧译文应在改写同步时隐藏。',
      });
    });
    let migrationPersisted = null;
    const migratedRewrite = await runner(
      async () => ({ ok: true, json: async () => bundled }),
      () => bundledRecords,
      normalize,
      async records => { migrationPersisted = records; },
      async () => {},
      version,
      rewrittenInstall,
      { isDemo: false, contentVersion: 'school-grades-2026-11-v2' }
    );
    const everyRewriteMigrated = migrationEntries.every(([id, migration], index) =>
      migratedRewrite[index]?.id === id && migratedRewrite[index]?.example === migration.to &&
      migratedRewrite[index]?.exampleTranslation === (bundledById.get(id)?.exampleTranslation || '')
    );
    check('870 条精确例句迁移按词条 ID 生效，并隐藏旧译文',
      migrationEntries.length === 870 && migrationEntries.length === 815 + Object.keys(reviewedGradeExamples).length && everyRewriteMigrated && !!migrationPersisted,
      `entries=${migrationEntries.length} migrated=${migratedRewrite.filter((record,index)=>record?.id===migrationEntries[index]?.[0] && record?.example===migrationEntries[index]?.[1].to && record?.exampleTranslation===(bundledById.get(migrationEntries[index]?.[0])?.exampleTranslation||'')).length}`);

    const explicitWordFieldMigrations = bundled.metadata.wordFieldMigrations || {};
    const allWordFieldMigrationEntries = Object.entries(explicitWordFieldMigrations);
    const bundledUSGradeIds=new Set(usGradeWords.map(word=>word.id));
    const wordFieldMigrationEntries = allWordFieldMigrationEntries.filter(([id,fields])=>
      !(bundledUSGradeIds.has(id) && Object.keys(fields).every(field=>field==='meaning'))
    );
    const wordFieldMigrationCount = wordFieldMigrationEntries.reduce((count,[,fields])=>count+Object.keys(fields).length,0);
    const oldWordFieldInstall = wordFieldMigrationEntries.map(([id,fields]) => normalize({
      ...bundledById.get(id),
      ...Object.fromEntries(Object.entries(fields).map(([field,migration]) => [
        field, Array.isArray(migration.from) ? migration.from[0] : migration.from
      ])),
    }));
    const migratedWordFields = await runner(
      async () => ({ok:true,json:async()=>bundled}),
      () => bundledRecords,
      normalize,
      async () => {},
      async () => {},
      version,
      oldWordFieldInstall,
      {isDemo:false,contentVersion:'school-grades-2026-11-v3'}
    );
    const everyWordFieldMigrated = wordFieldMigrationEntries.every(([id,fields],index) =>
      Object.keys(fields).every(field => migratedWordFields[index]?.[field] === bundledById.get(id)?.[field])
    );
    check('5 组、12 项已确认的词条字段修复能迁移到旧安装',
      wordFieldMigrationEntries.length === 5 && wordFieldMigrationCount === 12 && everyWordFieldMigrated,
      `records=${wordFieldMigrationEntries.length} fields=${wordFieldMigrationCount} migrated=${migratedWordFields.filter((record,index)=>record?.id===wordFieldMigrationEntries[index]?.[0] && Object.keys(wordFieldMigrationEntries[index]?.[1]||{}).every(field=>record[field]===bundledById.get(record.id)?.[field])).length}`);

    const customHeadwordInstall = [normalize({...bundledById.get('school-pep-7-1-203'),word:'my personal headword'})];
    const migratedCustomHeadword = await runner(
      async () => ({ok:true,json:async()=>bundled}),
      () => bundledRecords,
      normalize,
      async () => {},
      async () => {},
      version,
      customHeadwordInstall,
      {isDemo:false,contentVersion:'school-grades-2026-11-v3'}
    );
    check('词条字段迁移不会覆盖用户自行编辑的词头',
      migratedCustomHeadword[0]?.word === 'my personal headword', String(migratedCustomHeadword[0]?.word));

    const previouslyPublishedRewrites = migrationEntries.filter(([,migration])=>Array.isArray(migration.alsoFrom));
    const previouslyPublishedInstall = previouslyPublishedRewrites.map(([id,migration]) => normalize({
      ...bundledById.get(id), example:migration.alsoFrom[0], exampleSource:'dictionary:previous-bundle',
      exampleTranslation:'旧版译文'
    }));
    const migratedPreviouslyPublished = await runner(
      async () => ({ ok:true, json:async()=>bundled }),
      () => bundledRecords,
      normalize,
      async () => {},
      async () => {},
      version,
      previouslyPublishedInstall,
      { isDemo:false, contentVersion:'school-grades-2026-11-v3' }
    );
    const everyPreviouslyPublishedRewriteMigrated = previouslyPublishedRewrites.every(([id,migration],index)=>
      migratedPreviouslyPublished[index]?.id===id && migratedPreviouslyPublished[index]?.example===migration.to &&
      migratedPreviouslyPublished[index]?.exampleTranslation===(bundledById.get(id)?.exampleTranslation||'')
    );
    check('已有版本中曾发布的十二条例句也能迁移到安全改写',
      previouslyPublishedRewrites.length===12 && everyPreviouslyPublishedRewriteMigrated,
      `entries=${previouslyPublishedRewrites.length} migrated=${migratedPreviouslyPublished.filter((record,index)=>record?.example===previouslyPublishedRewrites[index]?.[1].to).length}`);

    const userEditedInstall = [normalize({
      ...migrationRecord,
      example: 'My own carefully edited sentence.',
      exampleSource: 'user-edited',
      exampleTranslation: '保留的用户译文。',
    })];
    await runner(
      async () => ({ ok: true, json: async () => bundled }),
      () => bundledRecords,
      normalize,
      async () => {},
      async () => {},
      version,
      userEditedInstall,
      { isDemo: false, contentVersion: 'school-grades-2026-11-v2' }
    );
    check('例句迁移不覆盖与旧版本不完全匹配的用户自定义内容',
      userEditedInstall[0].example === 'My own carefully edited sentence.' &&
      userEditedInstall[0].exampleTranslation === '保留的用户译文。');

    const retiredUSPlaceholder = bundled.metadata.retiredBundledWords.find(row=>row.id==='school-us1-nest');
    const legacyUSInstall = [normalize(retiredUSPlaceholder)];
    await runner(async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,legacyUSInstall,
      {isDemo:false,contentVersion:'school-grades-2026-11-v6'});
    const legacyUSCount=legacyUSInstall.filter(row=>/^school-us[1-9]-/.test(row.id)).length;
    const retiredUSRetained=legacyUSInstall.some(row=>row.id===retiredUSPlaceholder.id);
    check('升级时按 ID 移除未编辑的美国占位词并载入完整 1–9 年级包',
      !retiredUSRetained && legacyUSCount===2300,
      `retiredRetained=${retiredUSRetained} usCount=${legacyUSCount} total=${legacyUSInstall.length}`);
    const editedUSPlaceholder=normalize({...retiredUSPlaceholder,example:'A sentence I wrote myself.'});
    const editedUSInstall=[editedUSPlaceholder];
    await runner(async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,editedUSInstall,
      {isDemo:false,contentVersion:'school-grades-2026-11-v6'});
    check('美国占位词有用户自定义内容时按保护规则保留',
      editedUSInstall.some(row=>row.id===retiredUSPlaceholder.id&&row.example==='A sentence I wrote myself.'));

    const installedExam = bundledRecords.filter(r => !r.id.startsWith('school-')).map(normalize);
    const migrate = rows => runner(async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,rows,{sourceFile:'原站内嵌词库 · original-site-wordbank.json'});
    await migrate(installedExam); await migrate(installedExam);
    check('旧内置词库升级后 30,624 条，重复执行不增词', installedExam.length === 30624 && new Set(installedExam.map(r=>r.id)).size===30624);
    const custom = normalize({id:'my-word',word:'my word',category:'自选'});
    const synced = [custom];
    await runner(async()=>({ok:true,json:async()=>bundled}),()=>bundledRecords,normalize,async()=>{},async()=>{},version,synced,{sourceFile:'网络同步'});
    check('同步词库也补齐校园词条，并保留自选词', synced.length===5601 && synced[0]===custom);
    // 上一版已经替换成英文、但仍是词典残句的记录也要升级成完整句子
    const fragmentInstall = [normalize({
      ...bundledRecords.find((r) => r.word === 'energetic'),
      example: 'an energetic man', exampleSource: 'dictionary:雅思',
    })];
    const upgraded = await runner(
      () => Promise.resolve({ ok: true, json: () => Promise.resolve(bundled) }),
      () => bundledRecords,
      (item) => normalize(item),
      async () => {},
      async () => {},
      version, fragmentInstall, { isDemo: false, contentVersion: 'example-english-only-2026-11-v2' }
    );
    const upgradedExample = upgraded[0] && upgraded[0].example;
    check('词典残句会被升级成可朗读的完整英文句子',
      !!upgradedExample && /^[A-Z]/.test(upgradedExample) && /[.!?]$/.test(upgradedExample),
      String(upgradedExample));
  }

  console.log(failed === 0 ? '\n导航测试全部通过 ✔' : `\n${failed} 项失败 ✘`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
