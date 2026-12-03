# Lexio 新窗口交接：美国年级词库、voice-00 补录与部署

> **先读本页。** 下方旧批次说明已经重整为当前核对状态；以 Git 中的词库、音频清单和 MP3 为准，不以旧 ZIP 或旧交接计数为准。

## 当前分支与发布

- 仓库：`lyu888us-beep/struggle`。
- 固定分支：`arena/749eb136-struggle`（active；不得切换、改名或推送到别的分支），分支基点 `acf72ed4b80c34f0ec92ef462f02155557fc8fe4`。
- 批次 017 的最新 Pages 部署已核实：**实际部署提交 `24b54a508772c03586ca38fda9598d754e8f9d7f`**，Pages run `46287389315` **成功**（https://github.com/lyu888us-beep/struggle/actions/runs/46287389315），GitHub deployment `8148396966` 状态为 `success`，站点为 https://lyu888us-beep.github.io/struggle/。workflow run 的 `head_sha` 与 Pages deployment API 返回的 SHA 一致。该部署发布了批次 017 的 74 条安全例句精确录音及离线资源；美国年级审计为词头 `2,253 / 2,300`、例句 `886 / 1,942`。上一批次 016 的部署为 SHA `007481f20c4d19b9d8131c8f6e16291c9e8df240`（run `46285775694`、deployment `8148180116`）；更早的成功部署为 SHA `543323589f6c50e8dffaea4abfbd3937d2654828`（run `46282095067`）。较早的 run `45648359898` 曾失败，已被后续成功部署取代。每次推送都必须核实 Pages workflow 结果和实际部署 SHA，不能把 Git push 成功当成部署成功。本次核验后仅更新根目录交接文档；该路径不在 Pages workflow 的 push paths 内，因此站点内容部署 SHA 仍为上述应用提交。
- 自动部署工作流：`.github/workflows/deploy-lexio-pages.yml`。推送本分支中 `lexio-pwa-full/**` 的改动会触发 GitHub Pages 部署。
- 批次 035 集成后的 `cd lexio-pwa-full && npm test` 已通过导航、语音、Service Worker 与美国年级语音审计；美国年级审计、实时待办及全库语音队列均已复核，`git diff --check` 通过。变更仍待推送；推送后必须核验对应 Pages workflow 成功，不能以 Git push 成功代替部署确认。

## 当前美国 1—9 年级内容与发音状态
> 音色续接：继续使用用户已选定的 `voice-00 / en-US`，没有重新试听或换音色。此前词头批次新增 609 个通过对齐、安全边界与解码检查的片段；22 个缺少已审核对齐读音的词、25 个受不安全边界影响的词未发布。例句批次 015 对 486 条候选逐词精确对齐，发布 454 条；批次 016 对 486 条进行内容筛查，选取 390 条合成，356 条通过精确对齐、安全切片及解码后发布；批次 017 审核 82 条（80 条新例句、2 条旧边界暂缓项独立处理），10 条源轨均精确对齐并解码，74 条安全切片发布，4 个不安全边界关联的 8 条继续跳过。批次 017 中两条旧例句被单独作为精确 utterance 处理，没有强切或绕过筛查；其中一条复用此前生成的独立探针，故本批新生成源轨为 9 条、解码源轨共 10 条。批次 016 的 56 条新内容排除、34 条不安全/歧义跳过均未发布；批次 015 仅因不安全边界暂缓的 7 条后来在批次 016 以新源音频重新对齐并单独通过新安全切点检查。累计 78 条内容筛查排除文本绝不能进入映射、发布音频、离线缓存、待录队列或设备语音兜底。自动对齐/解码/测试不等于逐条人工听检；批次 015—017 均未逐条人耳听检。不要要求用户查找服务端 voice ID。

- 本机词库共 30,624 条分类记录；美国 1—9 年级共 2,300 条，数量依次 `175 / 175 / 250 / 250 / 250 / 300 / 300 / 300 / 300`。
- 2,300 条卡片 `meaning` 为中文；原英文保存在 `meaningEn`，带 `meaningSource` 与逐词 `wordFieldMigrations`。`BUNDLED_CONTENT_VERSION` 为 `school-grades-2026-11-v12`，测试覆盖旧英文释义精确迁移为中文且保留用户自定义释义。
- 美国年级卡显示美式音标，锁定 `en-US`，英式切换不可用。词头和例句只允许精确文本对应的 voice-00 音频；缺录或播放失败均不回退到设备语音、词典音频或其他词条录音。无词头录音时禁用按钮；无例句录音时不提供可点朗读按钮。
- 当前美国年级音频审计（`node scripts/us-grade-voice-audit.mjs`）：
  - 词头：`2,300 / 2,300` 有精确映射，待录 **0**；精确词头文件未映射数为 **0**。
  - 现有唯一例句：`1,675 / 1,942` 有精确映射，**267** 条无映射，其中 **78** 条内容筛查排除、**189** 条仍可录；精确例句文件未映射数 **0**，已映射音频缺失或错误数 **0**。
  - `node scripts/us-grade-voice-audit.mjs --pending` 当前输出 **189 行**精确任务 JSONL：0 个词头 + 189 条可录例句；排除文本不会再次进入队列。不要把“队列覆盖”说成已经录制。
- 全库 `voice-queue.mjs` 当前状态：19,298 条可录完整句，19,101 条已有录音、197 条待录；78 条内容排除。471 个词典短语均有映射，映射音频缺失数为 0。
- 通用词队列有 9,830 个词头音频映射（5 个用户确认样音 + 9,825 个队列生成片段）；美国年级另有 666 个词头 MP3。本地 `word-audio-manifest.json` 共 10,496 个单词音频映射；美国年级 2,300 个词头均已精确录制。
- 批次 034/035 内容版本为 v12、例句迁移共 815 条。批次 035 对 10 条剩余修订例句分别生成 voice-00/en-US WAV，10/10 通过解码、受限对齐与音量检查；4 条最终 MP3 通过自由识别、复核后发布，6 条仍暂缓。`authorise`／`memorise` 的等音美式识别拼写 `authorize`／`memorize` 仅在比较中归一；`pleasantly` 的 WAV 初次识别通过，但最终 MP3 复核不符，故未发布。所有批次 035 音频均未逐条人工听检，暂缓项不在离线清单。

## 接手后的首要工作：继续 voice-00 补录并部署

1. 在固定分支先核查 `git status` 与本交接文档，再运行完整 `npm test`、`node scripts/us-grade-voice-audit.mjs`、`node scripts/us-grade-voice-audit.mjs --pending`、`node scripts/voice-queue.mjs` 与 `node scripts/voice-queue.mjs --pending`。批次 035 集成后的完整测试和实时审计已通过；每次后续更新仍须重跑，并核实 Pages workflow 与实际部署 SHA。
2. 当前剩余美国年级任务为 **189 条可录例句，词头待录 0**。只使用用户此前确认的 `voice-00 / en-US`；必须核实目标文本、最终 MP3 解码、精确对齐、独立自由识别与音量后才发布，不能换音色、使用设备 TTS、别的声音、错配录音或猜读音填空。已排除的 **78 条**例句不得重新合成。批次 034 的 5 条以及批次 035 的 6 条识别分歧例句继续暂缓，不得映射或发布，除非未来独立重录全部通过最终检查。不要要求用户查找服务端 ID。
3. 精确文件名规则：词头为 `w-` + `sha256(trimmed lowercase headword)` 前 16 位；例句为 `s-` + `sha256(trimmed exact example text)` 前 16 位。录音和映射必须逐项与待录 JSONL 的 `text` 精确一致。
4. 音频切片必须按原批次的保守安全边界流程：先对齐，再检查边界并解码；有歧义/不安全就跳过，不能强切，也不能用重新拆分、换声线或改写审核阻止文本来绕过安全审核。自动对齐、文件解码、脚本测试都不等于逐条人耳听检；报告中必须分别标注。
5. 仅把通过检查的 MP3 加入 `lexio-pwa-full/media/voice/`，并同步更新 `index.html` 精确映射、voice manifest、Service Worker 离线资源清单及相关测试。更新审计结果、未完成数和交接文档；提交后只推送固定分支，并核实 Pages workflow 成功及其实际部署 SHA。部署成功不代表真机试听或逐条人耳审核通过。

## 内容释义与许可限制（不可弱化）

- 释义生成材料：`lexio-pwa-full/scripts/build_us_grade_meanings.py`、`data/us-grade-meaning-overrides.json`、`data/us-grade-chinese-meanings.json`；2,300 条原始词包在 `data/original-site-wordbank.json`。
- ECDICT 候选来自固定仓库提交 `39cfb9672c0906b63569e0453c2e6abfb9ab182a`，CSV SHA-256 `d1ecbdf9ee2b920afb6f430ca6b6bb9f559588cf0dff86e04bd255f9390843cc`。上游仓库的 MIT LICENSE 文本已与该固定版本核对，但其仓库级 MIT 声明**不能证明混合来源底层数据逐项均可再分发**。
- 词典候选覆盖率、字符检查、词性匹配和 72 条定向人工覆盖都不代表 2,300 条译义完成逐条语义审校；在完成审校和许可核验前，不要宣称词条数据已完成完整语义审校或底层数据许可已完全厘清。

## 现有语音资产与历史注意事项

- 生产源文件以 `lexio-pwa-full/media/voice/`、`media/voice/word-audio-manifest.json`、`media/voice/sentence-audio-manifest.json` 和 HTML 精确映射为准。批次 017 集成后音频目录共 **29,876 个 MP3**。此前词头批次新增 609 个安全切片且 FFmpeg 解码 609/609 通过。例句批次 015 生成并解码 10/10 个临时 voice-00/en-US 源轨，发布 454 条；22 条内容筛查排除，另有 12 条因 6 个不安全边界暂缓。批次 016 另生成并解码 10/10 个源轨，从 390 条候选中发布 356 条，56 条内容排除、34 条因安全/歧义未发布；批次 015 中 7 条仅因旧切点不安全暂缓的例句，在批次 016 的新源窗口重新精确对齐并独立通过安全切点后恢复，剩余不安全项仍未强切。批次 016 的 g9 组 26 条未通过整组序列对齐，全部跳过；另有 29 条合格候选递延。批次 017 对应 80 条新例句及 2 条旧 `unsafe-boundary` 暂缓例句，10/10 源轨序列精确对齐并解码；其中 9 条源轨为本批新生成、1 条为既有独立探针。74 条通过边界检查的 MP3 已集成；4 个不安全切点关联的 8 条保持跳过，未映射、未发布。内容筛查的 78 条累计排除文本没有重试或写入待录/映射/离线资源。发布片段的 manifest 字节数/SHA-256、精确映射、离线资源和解码检查已通过，**无逐条人工听检**。批次 003 原始素材和报告仍在本机 `.tmp-voice/` 忽略目录；Git manifest 保存发布/跳过的审计元数据，暂存内容不等于已部署。批次 016 前的部署 `543323589f6c50e8dffaea4abfbd3937d2654828`（run `46282095067`）曾被批次 016 部署 `007481f20c4d19b9d8131c8f6e16291c9e8df240`（run `46285775694`，deployment `8148180116`）取代；批次 017 应用提交 `24b54a508772c03586ca38fda9598d754e8f9d7f` 已经推送并由 Pages run `46287389315` / deployment `8148396966` **成功部署及核验**。
- 根目录 `LEXIO-PRONUNCIATION-BUNDLE-2026-11.zip` 是旧归档快照（约 56.9 MB、7,919 个 MP3），不包含当前生产目录的全部资产；不要据此判断当前录音覆盖率，也不要无必要地重打包/推送这个大 ZIP。
- `.tmp-voice/` 是忽略/本机暂存目录；里面即使有原始 WAV、切片或报告，也不能默认已提交或已部署。先与 Git 中 manifest、HTML 映射及生产 MP3 逐项核验。批次 008 的 1,240 个安全词音频属于通用词队列 9,830 个映射的一部分，不要重复发布。
- 根目录 `VOICE-00-WORD-REVIEW.mp3` 是已确认音色的试听样本，不是任何词条的生产录音；不要加入应用音频清单或提交。
- 批次 001—010 的通用词音频曾按 voice-00/en-US 生成；旧交接中的“批次 008 待生成”“7,441 已映射”等数字已过时，以当前 manifest 与本页美国年级语音审计计数为准。
- iPhone 16 Pro Max／iOS 27 真机回归仍未确认；模拟浏览器测试不能当作真机测试。

## 相关路径

- 应用：`lexio-pwa-full/index.html`
- Service Worker：`lexio-pwa-full/sw.js`
- 美国年级词库：`lexio-pwa-full/data/original-site-wordbank.json`
- 释义脚本/覆盖：`lexio-pwa-full/scripts/build_us_grade_meanings.py`、`lexio-pwa-full/data/us-grade-meaning-overrides.json`
- 美国年级音频审计/通用队列：`lexio-pwa-full/scripts/us-grade-voice-audit.mjs`、`lexio-pwa-full/scripts/voice-queue.mjs`
- 语音 manifest：`lexio-pwa-full/media/voice/word-audio-manifest.json`、`sentence-audio-manifest.json`
- 测试：`lexio-pwa-full/test/nav.test.js`、`speech.test.js`、`sw.test.js`
- Pages workflow：`.github/workflows/deploy-lexio-pages.yml`
