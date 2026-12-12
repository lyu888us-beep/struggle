# Lexio 新窗口交接：美国年级词库、voice-00 补录与部署

> **先读本页。** 逐批音频审核、保护项和生成报告以 Git manifest 为准；下方明确标注的旧批次数据是历史记录，不以旧 ZIP 或旧交接计数判断当前覆盖率。

## 当前分支与发布

- 仓库：`lyu888us-beep/struggle`。
- 固定分支：`arena/749eb136-struggle`（active；不得切换、改名或推送到别的分支），分支基点 `acf72ed4b80c34f0ec92ef462f02155557fc8fe4`。
- 最新成功 Pages 部署对应应用提交 `66b5f6c54183c34acb088ecc84c8ca93bd0bf308`：Actions run `48933376348` **success**（https://github.com/lyu888us-beep/struggle/actions/runs/48933376348），package 与 deploy jobs 均成功；GitHub Pages deployment `8490097192` **success**，部署 SHA 与该提交完全匹配，站点 https://lyu888us-beep.github.io/struggle/。该部署包含批次 051 的用户批准 dominate 更正音频及批次 048—050 历史内容。上一成功部署为批次 050 提交 `f4a625b649aadf09b08e160fe958bd8502f57a45`（run `48932245248` / deployment `8489958474`）；批次 049 cascade 部署为 `5dbf76f746f18cb70279fe11afb5587cc29c4f35`（run `48928800522` / deployment `8489531749`）。更早的成功部署与已恢复的 Pages 超时失败记录仍见 Git 历史。PR #2 仍为 OPEN、未合并；Actions 的 Node.js 20 弃用告警不影响成功部署。
- 自动部署工作流：`.github/workflows/deploy-lexio-pages.yml`。推送本分支中 `lexio-pwa-full/**` 的改动会触发 GitHub Pages 部署。
- 批次 048—051 集成后的 `cd lexio-pwa-full && npm test` 完整通过；`node --check`（sw.js 与三份测试脚本）及 `git diff --check` 通过。最新 `voice-queue.mjs`：19,297 条可录完整句、19,131 已录、166 待录、严格候选 0；471 个词典短语均有映射且缺失文件 0。美国年级审计：2,300/2,300 个词头、1,703/1,942 条例句精确映射、79 条内容排除、239 条未映射（160 条可录待补、严格候选 0）。批次 048 的 cascade 中间文案五份独立录音仍全部隔离，未发布/映射/缓存且禁止复用。批次 049 用户批准的 cascade 生产音频与映射继续保留，原 cascade 句仍在批次 022 deferred；旧 densely 与 dominate 文案的 deferred 记录也保留。批次 050 发布 “Tall trees grow densely in the valley.”（`school-us6-densely`）；批次 051 发布 “The old castle dominates the valley from its hilltop.”（`school-us6-dominate`），新音频经受限识别、独立词级对齐、自由识别、解码/电平和用户听检批准；旧 dominate 句的批次 022 deferred 记录保留，未映射或复用旧音频。

## 当前美国 1—9 年级内容与发音状态
> 音色续接：继续使用用户已选定的 `voice-00 / en-US`，没有重新试听或换音色。此前词头批次新增 609 个通过对齐、安全边界与解码检查的片段；22 个缺少已审核对齐读音的词、25 个受不安全边界影响的词未发布。例句批次 015 对 486 条候选逐词精确对齐，发布 454 条；批次 016 对 486 条进行内容筛查，选取 390 条合成，356 条通过精确对齐、安全切片及解码后发布；批次 017 审核 82 条（80 条新例句、2 条旧边界暂缓项独立处理），10 条源轨均精确对齐并解码，74 条安全切片发布，4 个不安全边界关联的 8 条继续跳过。批次 017 中两条旧例句被单独作为精确 utterance 处理，没有强切或绕过筛查；其中一条复用此前生成的独立探针，故本批新生成源轨为 9 条、解码源轨共 10 条。批次 016 的 56 条新内容排除、34 条不安全/歧义跳过均未发布；批次 015 仅因不安全边界暂缓的 7 条后来在批次 016 以新源音频重新对齐并单独通过新安全切点检查。截至批次 051，累计 79 条内容审核排除文本不得进入映射、发布音频、离线缓存、可录待办或设备语音兜底；其中 `school-us9-undressed` 被语音生成工具按原文拦截，未生成音频，禁止重试或改写绕过，并在运行时列入 TTS 排除。自动对齐/解码/测试不等于逐条人工听检；批次 015—017 均未逐条人耳听检。不要要求用户查找服务端 voice ID。

- 本机词库共 30,624 条分类记录；美国 1—9 年级共 2,300 条，数量依次 `175 / 175 / 250 / 250 / 250 / 300 / 300 / 300 / 300`。
- 2,300 条卡片 `meaning` 为中文；原英文保存在 `meaningEn`，带 `meaningSource` 与逐词 `wordFieldMigrations`。`BUNDLED_CONTENT_VERSION` 为 `school-grades-2026-11-v18`，测试覆盖旧英文释义精确迁移为中文且保留用户自定义释义。
- 美国年级卡显示美式音标，锁定 `en-US`，英式切换不可用。词头和例句只允许精确文本对应的 voice-00 音频；缺录或播放失败均不回退到设备语音、词典音频或其他词条录音。无词头录音时禁用按钮；无例句录音时不提供可点朗读按钮。
- 当前美国年级音频审计（`node scripts/us-grade-voice-audit.mjs`）：
  - 词头：`2,300 / 2,300` 有精确映射，待录 **0**；精确词头文件未映射数为 **0**。
  - 现有唯一例句：`1,703 / 1,942` 有精确映射，**239** 条无映射，其中 **79** 条内容审核排除、**160** 条仍在待补队列；精确例句文件未映射数 **0**，已映射音频缺失或错误数 **0**。
  - `node scripts/us-grade-voice-audit.mjs --pending` 当前输出 **160 行**精确任务 JSONL：0 个词头 + 160 条未映射例句；内容排除文本不会再次进入队列。`--eligible` 当前为 **0 行**；不要把队列覆盖说成已经录制。
- 全库 `voice-queue.mjs` 当前状态：19,297 条完整句，19,131 条已录、166 条待录；另有 79 条内容审核排除。471 个词典短语均有映射，映射音频缺失数为 0；剩余 166 条待录均命中历史保护，严格候选为 0。
- 通用词队列有 9,830 个词头音频映射（5 个用户确认样音 + 9,825 个队列生成片段）；美国年级另有 666 个词头 MP3。本地 `word-audio-manifest.json` 共 10,496 个单词音频映射；美国年级 2,300 个词头均已精确录制。
- 历史：批次 034/035 内容版本为 v12、当时例句迁移共 815 条。批次 035 对 10 条剩余修订例句分别生成 voice-00/en-US WAV，10/10 通过解码、受限对齐与音量检查；4 条最终 MP3 通过自由识别、复核后发布，6 条仍暂缓。`authorise`／`memorise` 的等音美式识别拼写 `authorize`／`memorize` 仅在比较中归一；`pleasantly` 的 WAV 初次识别通过，但最终 MP3 复核不符，故未发布。所有批次 035 音频均未逐条人工听检，暂缓项不在离线清单。

## 下一步：保持实时队列审计；严格候选为 0 时不重试保护项

1. 批次 048—051 的 `npm test`、两个 voice queue 与 US-grade pending/eligible 审计均已通过；应用提交 `66b5f6c54183c34acb088ecc84c8ca93bd0bf308` 已由 Actions run `48933376348` / deployment `8490097192` 成功部署且 SHA 完全匹配。PR #2 仍 OPEN。未来继续补录前，仍应在固定分支核查 `git status` 与本交接文档，并重跑完整 `npm test`、`node scripts/us-grade-voice-audit.mjs`、`node scripts/us-grade-voice-audit.mjs --pending`、`node scripts/us-grade-voice-audit.mjs --eligible`、`node scripts/voice-queue.mjs`、`node scripts/voice-queue.mjs --pending` 与 `node scripts/voice-queue.mjs --eligible`；每次 push 后核实 workflow 与 Pages 实际 SHA。
2. 当前美国年级有 **160 条未映射可录例句、词头待录 0，严格候选 0**；全站有 166 条待录，但都命中历史跳过、暂缓或延后保护。只沿用用户已选的 `voice-00 / en-US`；已内容排除的 **79 条**不得重试；批次 044 被生成工具拦截的原文不得再次提交或改写绕过，且不得走设备 TTS。批次 044/045/046/047/048 的失败或隔离尝试继续保持保护；尤其批次 046 的 `ielts:freudian` 两个识别失败 WAV、批次 048 cascade 中间文案的五份独立录音均禁止复用；`gaokao:get` 因 `stallion's` 缺已批准发音未生成。批次 047 旧句 `The athlete runs backward quickly around.`、批次 022 原始 cascade 句 `The hikers watched the cascade from upstairs.`、旧 densely 句 `The painting is densely covered with colors.`、旧 dominate 句 `The big and powerful dog will dominate other small animals easily.` 的 deferred 记录均须保留；批次 049、050、051 仅发布各自用户批准的更正文案。下一项批次 022 deferred `school-us6-exclaim` 需先做单独文字复核和用户确认；严格候选为 0 时不直接重试保护项。不要要求用户查找服务端 ID。
3. 精确文件名规则：词头为 `w-` + `sha256(trimmed lowercase headword)` 前 16 位；例句为 `s-` + `sha256(trimmed exact example text)` 前 16 位。录音和映射必须逐项与待录 JSONL 的 `text` 精确一致。
4. 音频切片必须按原批次的保守安全边界流程：先对齐，再检查边界并解码；有歧义/不安全就跳过，不能强切，也不能用重新拆分、换声线或改写审核阻止文本来绕过安全审核。自动对齐、文件解码、脚本测试都不等于逐条人耳听检；报告中必须分别标注。
5. 仅把通过检查的 MP3 加入 `lexio-pwa-full/media/voice/`，并同步更新 `index.html` 精确映射、voice manifest、Service Worker 离线资源清单及相关测试。更新审计结果、未完成数和交接文档；提交后只推送固定分支，并核实 Pages workflow 成功及其实际部署 SHA。部署成功不代表真机试听或逐条人耳审核通过。

## 内容释义与许可限制（不可弱化）

- 释义生成材料：`lexio-pwa-full/scripts/build_us_grade_meanings.py`、`data/us-grade-meaning-overrides.json`、`data/us-grade-chinese-meanings.json`；2,300 条原始词包在 `data/original-site-wordbank.json`。
- ECDICT 候选来自固定仓库提交 `39cfb9672c0906b63569e0453c2e6abfb9ab182a`，CSV SHA-256 `d1ecbdf9ee2b920afb6f430ca6b6bb9f559588cf0dff86e04bd255f9390843cc`。上游仓库的 MIT LICENSE 文本已与该固定版本核对，但其仓库级 MIT 声明**不能证明混合来源底层数据逐项均可再分发**。
- 词典候选覆盖率、字符检查、词性匹配和 72 条定向人工覆盖都不代表 2,300 条译义完成逐条语义审校；在完成审校和许可核验前，不要宣称词条数据已完成完整语义审校或底层数据许可已完全厘清。

## 现有语音资产与历史注意事项

- 生产源文件以 `lexio-pwa-full/media/voice/`、两个 voice manifest 与 HTML 精确映射为准。当前媒体目录有 **30,742 个 MP3**；`selectedRecordings` 有 19,748 个键、19,743 个不同映射 clip；单词音频映射 10,496 个，另有 503 个历史未映射哈希句子 MP3。批次 044/045/046/047/049/050/051 的通过项共发布七条；批次 044/045 仍未逐条人工听检，批次 046/047/049/050/051 的听检状态见 manifest。批次 049 cascade（`s-52a107c14ecff4bb.mp3`，27,185 bytes，SHA-256 `8cfb1833262d31ccaad841970f0f5d99b9e2f242b4732ba181b7999a690d86f6`）及批次 047 backward（`s-16cbb43ce30feea4.mp3`，21,333 bytes，SHA-256 `2d881523e7f9e36fb65eeff7ace576e7cfba4a66f890eaf9cf34d3224f94dccc`）继续保留；原 cascade、backward 与 densely 文案的 deferred 历史不可删除。批次 050 densely 文案为 `Tall trees grow densely in the valley.`，生产音频 `s-cd11f4f87451630c.mp3`（18,826 bytes，SHA-256 `6b47385148ba5edc413d71506afd767a71557dcd1b70ed7690d3cb80f327c792`），经用户听检批准。批次 051 dominate 文案为 `The old castle dominates the valley from its hilltop.`，生产音频 `s-dc38d86bf0f73b7e.mp3`（26,140 bytes，SHA-256 `7c3e16b06e6bb63e7ec2854dea4a5a1781d2fe734a8e169879fc3f51c1a28395`），时长 3.19275 秒，peak 24,758，RMS 3,237.31；受限/自由识别精确匹配、独立九词对齐、用户听检批准。原 dominate 句在批次 022 的 deferred 保护记录保留；批次 048 五份失败 cascade 录音不得复用、映射、发布或缓存。所有 79 条内容审核排除及其他保护项不得进入映射、离线资源或 TTS 兜底。逐条报告见 `lexio-pwa-full/media/voice/sentence-audio-manifest.json`。最新应用线上部署 SHA 为 `66b5f6c54183c34acb088ecc84c8ca93bd0bf308`，Actions run `48933376348` 与 GitHub Pages deployment `8490097192` 均 **success** 且 SHA 匹配；上一部署为 `f4a625b649aadf09b08e160fe958bd8502f57a45` / run `48932245248` / deployment `8489958474`。`.tmp-voice/` 是已由根目录 `.gitignore` 排除的本机暂存目录，WAV 或 staging 文件不等于已提交/已部署。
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

## Exclaim continuation after branch resync

- The approved source example for `school-us6-exclaim` is **“The children exclaimed when they saw the rainbow.”**; the exact prior sentence **“The tourists exclaim with wonder freely.”** remains deferred in batch 022. `index.html` is v19, the exact migration is in `data/original-site-wordbank.json`, and regression tests cover both migration and preserved history.
- Batch 052 restores the three failed takes for **“The students exclaimed when the experiment began to bubble.”** (text SHA-256 `e6eb938ac9d0066e7d18867dc24293fbde722ac40dd6db280b70489abb1fff1c`). Their hashes, sizes, and free-recognition failures are recorded; none may be reused, mapped, published, or cached.
- Batch 051 keeps its actual human review date `2026-11-20` and separately records follow-up `reviewDueDate: 2026-12-12`.
- A distinct take with SHA-256 `4c8fa93c33201d1652c4c92e55053351a57375905b59167cf46edae9d76e337d` was user-approved, but its ignored staging directory disappeared after a fresh checkout/branch resync. Its exact bytes were unavailable, so that hash was not published and its approval was not transferred to a different take.
- The replacement MP3 was presented and separately approved by its exact SHA-256 `c7a0486b62eb81e75aa726c94f409a0bfef1462b2371cabba80886df02706941` (19,244 bytes, 2.35 seconds). It is now published byte-for-byte as `media/voice/s-353a953d9e44faf2.mp3`, mapped to the rainbow sentence, added to the Service Worker’s offline assets, and audited in batch 053. No re-encoding or gain adjustment was applied.
- Batch 052 remains an audit-only hold for all three failed “experiment began to bubble” takes. None was reused, mapped, published, or cached; batch 022’s original exclaim deferral remains intact.
- The strict US-grade queue is now clear of eligible candidates; batch 053 is the only new recording for `school-us6-exclaim`. Full test and deployment checks should be completed before finalizing the branch.
