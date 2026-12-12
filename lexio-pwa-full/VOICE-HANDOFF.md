# 词卡背面朗读 · 续录交接

> 音色续接：继续沿用已选定的 `voice-00 / en-US`，未重新试听或换音色。美国 1–9 年级 2,300 个词头均有精确录音；1,942 条例句中 1,700 条有精确映射，79 条内容排除，163 条可录待补；实时严格候选为 0。批次 047 发布经用户批准的 `The athlete runs backward around the track.`（`school-us6-backward`；`s-16cbb43ce30feea4.mp3`，21,333 bytes，SHA-256 `2d881523e7f9e36fb65eeff7ace576e7cfba4a66f890eaf9cf34d3224f94dccc`）；独立生成，无拼接、剪切、增益或重编码。旧例句 `The athlete runs backward quickly around.` 的 deferred 保护记录保留不变，未复用旧文或隔离素材。批次 046 只发布 `The aggregate of these figures is 250.`（`s-eba0b5d44aef5c92.mp3`，52,661 bytes）；最终自由识别按 en-US 口读 “two hundred and fifty” 精确匹配。两条 `Freudian` WAV 的独立识别均不符，隔离且禁止复用；`stallion's` 因缺少已批准的精确发音而在生成前暂缓。批次 044/045/046/047 的唯一发布项均经相应机器检查；批次 046 与 047 的发布 MP3 已于 2026-11-20 通过用户人工听检，批次 044/045 仍未逐条人工听检。全站队列现为 19,297 条、已录 19,128、待录 169；471 个词典短语全部映射，缺失音频 0。批次 047 的完整 `npm test`、实时队列审计与语法/差异检查已通过；本轮 Pages 部署结果以仓库根目录 `LEXIO-PRONUNCIATION-HANDOFF.md` 及对应 GitHub Actions/Pages 记录为准，不以本地测试代替部署验证。逐项报告以 `media/voice/sentence-audio-manifest.json` 为准。

## 词卡/口语主队列历史批次（v29–v113）

| 批次 | 内容 | 本批新增不同原句 | 全站已有不同文本录音 | 仍待配音 |
|---|---|---:|---:|---:|
| v29 基线 | 日常及商务口语全部 1,100 条均可点播 | — | 1,137 | 16,437 |
| v30 / 词卡 01 | 高考词库中的完整例句，从 appreciate 到 essay（非连续行） | 180 | 1,317 | 16,257 |
| v31 / 词卡 02 | 高考词卡，从 fiction 到 hot（非连续行） | 180 | 1,497 | 16,077 |
| v32 / 词卡 03 | 高考词卡；日常穿着、旅行、校园等例句（非连续行） | 180 | 1,677 | 15,897 |
| v33 / 词卡 04 | 高考词卡；出行、餐饮、工作等例句（非连续行） | 180 | 1,857 | 15,717 |
| v34 / 词卡 05 | 高考词卡；旅行、学习与生活等例句（非连续行） | 180 | 2,037 | 15,537 |
| v35 / 词卡 06 | 按字符数分组；家庭、饮食、天气等例句 | 311 | 2,348 | 15,226 |
| v36 / 词卡 07 | 音乐、运动与职业等例句；两句切分不可靠留待重录 | 298 | 2,646 | 14,928 |
| v37 / 词卡 08 | 职业、学习与日常生活；含上批两句重录 | 286 | 2,932 | 14,642 |
| v38 / 词卡 09 | 校园、工作、出行与自然等例句 | 289 | 3,221 | 14,353 |
| v39 / 词卡 10 | 旅行、居家、工作与体育等例句 | 288 | 3,509 | 14,065 |
| v40 / 词卡 11 | 校园、求职、旅行与日常生活等例句 | 283 | 3,792 | 13,782 |
| v41 / 词卡 12 | 饮食、工作、旅行与校园等例句 | 289 | 4,081 | 13,493 |
| v42 / 词卡 13 | 购物、问路、饮食与校园等例句 | 298 | 4,379 | 13,195 |
| v43 / 词卡 14 | 学习方法、工作与日常表达等例句 | 282 | 4,661 | 12,913 |
| v44 / 词卡 15 | 旅行、饮食、自然与工作等例句 | 285 | 4,946 | 12,628 |
| v45 / 词卡 16 | 旅行、工作、音乐与日常表达等例句 | 276 | 5,222 | 12,352 |
| v46 / 词卡 17 | 出行、家庭、校园与工作等例句 | 297 | 5,519 | 12,055 |
| v47 / 词卡 18 | 问路、休闲、学习与日常表达等例句 | 300 | 5,819 | 11,755 |
| v48 / 词卡 19 | 学习方法、旅行、工作与日常表达等例句 | 286 | 6,105 | 11,469 |
| v49 / 词卡 20 | 点餐、问路、学习与日常表达等例句 | 287 | 6,392 | 11,182 |
| v50 / 词卡 21 | 购物、旅行与日常问答；一组 32 句未生成，仍待配音 | 272 | 6,664 | 10,910 |
| v51 / 词卡 22 | 学习方法与日常问答；含上批暂缓的 30 句 | 281 | 6,945 | 10,629 |
| v52 / 词卡 23 | 餐饮、出行、自然与工作等例句 | 271 | 7,216 | 10,358 |
| v53 / 词卡 24 | 旅行、餐饮、学校与日常问答等例句 | 278 | 7,494 | 10,080 |
| v54 / 词卡 25 | 家庭、颜色、动物、校园等基础短句与出行问答 | 458 | 7,952 | 9,622 |
| v55 / 词卡 26 | 季节、节日、职业、运动与日常出行问答 | 375 | 8,327 | 9,247 |
| v56 / 词卡 27 | 乐器、日常作息、校园生活、餐饮与旅行例句 | 341 | 8,668 | 8,906 |
| v57 / 词卡 28 | 待客邀约、饮食、健康、志愿服务与日常沟通 | 321 | 8,989 | 8,585 |
| v58 / 词卡 29 | 旅行、家庭、节日、兴趣与语言学习 | 311 | 9,300 | 8,274 |
| v59 / 词卡 30 | 日常生活、运动、自然观察、阅读与数学课堂用语 | 329 | 9,629 | 7,945 |
| v60 / 词卡 31 | 科学与阅读、低年级课堂、高考词汇与日常表达（无句末标点的完整原句保留原索引） | 331 | 9,960 | 7,614 |
| v61 / 词卡 32 | 衣着购物、动物、旅行、餐饮与日常交流 | 317 | 10,277 | 7,297 |
| v62 / 词卡 33 | 交通出行、家庭、饮食、学校科目与日常交流 | 331 | 10,608 | 6,966 |
| v63 / 词卡 34 | 天气、运动、音乐、职业与日常交流 | 334 | 10,942 | 6,632 |
| v64 / 词卡 35 | 语言学习、居家生活、工作与旅行 | 314 | 11,256 | 6,318 |
| v65 / 词卡 36 | 校园、语言学习、旅行、饮食与日常交流 | 342 | 11,598 | 5,976 |
| v66 / 词卡 37 | 旅行出行、地理、天气、家庭与校园交流 | 323 | 11,921 | 5,653 |
| v67 / 词卡 38 | 交通出行、餐厅预订、家庭、校园与工作交流 | 298 | 12,219 | 5,355 |
| v68 / 词卡 39 | 职场、科技、饮食、音乐与出行 | 280 | 12,499 | 5,075 |
| v69 / 词卡 40 | 交通出行、家庭、校园、饮食与天气 | 319 | 12,818 | 4,756 |
| v70 / 词卡 41 | 交通出行、地理、家庭、校园与日常交流 | 329 | 13,147 | 4,427 |
| v71 / 词卡 42 | 旅行见闻、校园学习、友谊与职场交流 | 315 | 13,462 | 4,112 |
| v72 / 词卡 43 | 旅行住宿、语言学习、购物与日常交流 | 341 | 13,803 | 3,771 |
| v73 / 词卡 44 | 餐饮、交通、校园与日常交流（首组 35 句未生成，保留待录） | 320 | 14,123 | 3,451 |
| v74 / 词卡 45 | 上批补录 19 句，另录 284 句；本次失败清单见文末 | 303 | 14,426 | 3,148 |
| v75 / 词卡 46 | 新录词卡例句；文末 19 个历史待录项未重试 | 325 | 14,751 | 2,823 |
| v76 / 词卡 47 | 新录词卡例句；文末 19 个历史待录项未重试 | 339 | 15,090 | 2,484 |
| v77 / 词卡 48 | 新录词卡例句；文末 19 个历史待录项未重试 | 184 | 15,274 | 2,300 |
| v78 / 词卡 49 | 补 175 个词库外词的发音表后新录；文末 19 个历史待录项未重试 | 167 | 15,441 | 2,133 |
| v79 / 词卡 50 | 放宽到 3 词短句后新录；文末 19 个历史待录项未重试 | 144 | 15,585 | 1,989 |
| v80 / 词卡 51 | 首次放开含数字例句（数字转英文读法后录制）；文末 19 个历史待录项未重试 | 183 | 15,768 | 1,806 |
| v81 / 词卡 52 | 数字/符号例句继续放量；文末 19 个历史待录项未重试 | 142 | 15,910 | 1,664 |
| v82 / 词卡 53 | 数字/符号例句；本轮 1 组音频额度用尽延后 31 句到下一批；文末 19 个历史待录项未重试 | 176 | 16,086 | 1,488 |
| v83 / 词卡 54 | 补齐上批延后的 31 句 + 新增 16 句；剩余候选进入生词/括号阶段；文末 19 个历史待录项未重试 | 47 | 16,133 | 1,441 |
| v84 / 词卡 55 | 第二轮生词表（375 个词）解锁例句；文末 19 个历史待录项未重试 | 211 | 16,344 | 1,230 |
| v85 / 词卡 56 | 常规句 + 括号释义句（朗读主句、不读括号注解）；文末 19 个历史待录项未重试 | 227 | 16,571 | 1,003 |
| v86 / 词卡 57 | 存量清理批：括号释义句、符号句、数字、序数与金额口头化 | 141 | 16,712 | 862 |
| v87 / 词卡 58 | 破折号/重音字符/软连字符归一化 + 40 词补音素；90 | 16,802 | 772 |
| v88 / 词卡 59 | 两词短语（搭配示例）+ 单位口头化（ft/km/kph/kg/cm）；43 | 16,845 | 729 |
| v89 / 词卡 60 | 残句机械修复（空格丢失/断词）+ 6 个 COLLOINEXA 词条改读释义短语；16 | 16,861 | 713 |
| v90 / 词卡 61 | 敏感词误判复核：christ/jew/naked/virgin/blood/slaving/die/shooting 等误伤句 13 条；13 | 16,874 | 700 |
| v91 / 词卡 62 | 编号/金额/日期口头化与格式修补（A100、W-CDMA、£50m、2x+1=7、Y2K、COVID-19、1185 等）；16 | 16,890 | 684 |
| v92 / 词卡 63 | 用户确认的 8 条重写句（e_SEnD 拆句、n&a 展开、括号释义升格、Thomas Watson 引语补全、Leckar 长句） | 8 | 16,898 | 676 |
| v93 / 词卡 64 | 全量审计：16,898 段音频 0 损坏；5 条「仅句末标点不同」的待录句改为别名指向已有音频（不新增 TTS） | 5 别名 | 16,903 键 | 671 |
| v94 / 词卡 65 | 「疑似机翻」桶逐条复核第一批：判定可用的 162 条（名词短语/学术句/常识句） | 162 | 17,065 键 | 509 |
| v95 / 词卡 66 | 逐条复核第二批：数字/年份/比分口头化后可录的 13 条（T Mall、Labour 2001、$9.75bn、1926/1987、2-0、Pearl Harbor 等） | 13 | 17,078 键 | 496 |
| v96 / 词卡 67 | 用户确认的第二批改写（语法/拼写修复 40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md） | 40 | 17,118 键 | 456 |
| v97 / 词卡 68 | 用户确认的第三批改写（语义断裂句按目标词重建 40 条，对照见 VOICE-REWRITE-CANDIDATES.md） | 40 | 17,158 键 | 416 |
| v98 / 词卡 69 | 模板/说明片段自动改写（42 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第四批） | 42 | 17,200 键 | 374 |
| v99 / 词卡 70 | 敏感内容自动改写（40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第五批） | 40 | 17,240 键 | 334 |
| v100 / 词卡 71 | 敏感内容自动改写第二批（40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第六批） | 40 | 17,280 键 | 294 |
| v101 / 词卡 72 | 敏感内容自动改写第三批（40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第七批） | 40 | 17,320 键 | 254 |
| v102 / 词卡 73 | 敏感内容自动改写第四批（40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第八批） | 40 | 17,360 键 | 214 |
| v103 / 词卡 74 | 敏感内容自动改写第五批：40 条中 27 条安全切分上线；另 13 条因句间无安全静音且本轮合成额度用尽而暂缓，详见第九批 | 27 | 17,387 键 | 187 |
| v104 / 词卡 75 | 补录 v103 暂缓的 13 条敏感例句（拆为 11 句与 2 句两段重录并安全切分） | 13 | 17,400 键 | 174 |
| v105 / 词卡 76 | 敏感内容自动改写第六批（40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第十批） | 40 | 17,440 键 | 134 |
| v106 / 词卡 77 | 敏感内容自动改写第七批（40 条，逐条对照见 VOICE-REWRITE-CANDIDATES.md 第十一批） | 40 | 17,480 键 | 94 |
| v107 / 词卡 78 | 11 条敏感语境尾项 + 26 条模板/说明片段 + 3 条数字/标记修整（第十二批） | 40 | 17,520 键 | 54 |
| v108 / 词卡 79 | 清理其余 43 条可改写模板/片段、标记与病句；11 条明确排除项保留待录 | 43 | 17,563 键 | 11 |
| v109 / 词卡 80 | 用户指示继续后，将此前保留的 11 条尾项中性改写并完成配音 | 11 | 17,574 键 | 0 |
| v110 / 美音修复 | 词卡单词美式发音统一为会话内锁定的系统 en-US 音色；不新增例句录音 | 0 | 17,574 键 | 0 |
| v111 / 美音兜底 | 系统语音无法启动时，本会话统一回退到 en-US 词典音源；不新增例句录音 | 0 | 17,574 键 | 0 |
| v112 / iOS 美音修复 | iPhone/iPad Safari 在点击手势内直接播放统一的 `type=2` 美音音源 | 0 | 17,574 键 | 0 |
| v113 / iOS 音频稳健性 | iOS 美音忽略不可靠的 `navigator.onLine` 假阴性，并将远程音频启动等待延长到 15 秒 | 0 | 17,574 键 | 0 |

分母以当前 `voice-queue.mjs` 动态去重结果为准，不按历史表格的起止词跳过待办。用户要求：逐批处理、测试、上传 GitHub、确认 Pages 部署，并在对话里报告；换窗口时先更新交接文档。不把后台离线下载描述成后台继续配音。词卡美音保持既有单一声源策略；iPhone/iPad Safari 的真实设备播放状态仍需用户复测，模拟测试不证明真实音频网络播放。非 iOS 的 `en-US` 声音在会话内锁定；英音入口保持原样。

美国年级语音当前队列：2,300/2,300 个词头有精确录音；1,942 条例句中 1,700 条有精确映射，79 条内容排除、163 条可录待补；实时严格候选 0。全站完整句队列统计为 19,297 条，已录 19,128、待录 169；471 个词典短语全部映射；映射缺失音频文件为 0。批次 038/039 共修订 50 条文案并保留精确旧文迁移，累计迁移 865 条；批次 038–045 共发布 21 条、记录 47 个识别分歧候选及 1 个词典发音缺项保护；批次 046 再发布 1 条，并于 2026-11-20 通过人工听检，另有 3 个未通过自由识别的音频尝试及 1 个生成前发音保护；批次 047 发布 1 条用户批准的修订例句并通过人工听检。批次 038–047 共发布 23 条、记录 50 个识别分歧候选及 1 个词典发音缺项保护。批次 044 的 5 条严格候选中，4 条生成独立 WAV、1 条被生成工具审核阻止；只有 `school-us9-imprisoned` 通过完整最终 MP3 检查并发布（37,659 bytes，SHA-256 `25fc7fd57d9ee2c722562ff44b5212235bf868aba8120d87c555de8756fdf364`）。`battlefield`、`diarrhoea`、`paralysis` 隔离且禁止复用；`school-us9-undressed` 没有生成音频，不重试、不改写绕过，并在运行时禁用设备 TTS。批次 045 的 5 条全站待录独立 WAV 均解码、受限对齐及音量通过；只有 `cet6:aggregate` 最终 MP3 全检通过并发布（58,139 bytes，SHA-256 `daadc8e28b361a127bbdabc29b881cd12db4c5e571a99218634443bac91c5b06`），`manifest`、`composite`、`fir`、`steppe` 的识别分歧录音隔离且禁止复用。批次 046 对 2 个合格句子共生成 4 条独立 WAV：只发布 `ielts:aggregate` 的一次重试（52,661 bytes，SHA-256 `d27ae0d67c4923455bd5c6584800023f8ac378795480ab2da841ab1fc1ebd3fe`）；该句的首版最终 MP3 因额外自由识别词被拒绝。`ielts:freudian` 两次自由识别均不符、不得复用；`gaokao:get` 的 `stallion's` 缺少已批准词典发音，未生成。批次 046 唯一发布 MP3 已于 2026-11-20 通过人工听检；其他批次的逐条听检状态见 manifest。旧批次的逐条文本、SHA、审核/识别结果及其他保护项见 `media/voice/sentence-audio-manifest.json`。

## 下一窗口如何接上

**后续录音：** 批次 044–047 已完成审核与集成。批次 044 仅发布 `school-us9-imprisoned`，未通过的 WAV 隔离；`school-us9-undressed` 被内容审核拦截，未生成音频，禁止重试或改写，并已排除设备 TTS。批次 045 仅发布 `cet6:aggregate`，其余四条识别分歧隔离。批次 046 仅发布 `ielts:aggregate` 的最终通过重试；首版最终 MP3 自由识别不符而隔离，`ielts:freudian` 的两条尝试识别分歧隔离且禁止复用，`gaokao:get` 的精确 `stallion's` 发音无批准词典项、未生成音频。批次 047 仅发布用户批准的修订例句 `The athlete runs backward around the track.`（`school-us6-backward`），通过自动审核及最终 MP3 检查和用户人工听检；旧文 `The athlete runs backward quickly around.` 的 deferred 保护记录保持不变，不重试、不删记录，也不复用旧文或隔离音频。所有失败/保护项均未映射、缓存或复用；自动核验本身不等于人耳听检，044/045 发布音频仍未逐条人工听检，046/047 唯一发布项均于 2026-11-20 通过用户听检。当前全站待录 169 条均命中历史跳过/暂缓/延后保护，全站严格 `node scripts/voice-queue.mjs --eligible` 候选 0；美国年级可录待补 163、严格候选 0。批次 047 的 `npm test`、实时队列审计、语法与差异检查均已通过。后续先刷新 `node scripts/voice-queue.mjs --pending`、`node scripts/voice-queue.mjs --eligible`、`node scripts/us-grade-voice-audit.mjs --pending` 和 `--eligible`，再按实时数据逐条复核，只从未受保护的新候选中选录；不复用任何旧快照或失败音频。批次 043 暂缓的 `school-us5-gunshot`、`school-us6-conquest`、`school-us6-cripple`、`school-us7-dynamite`、`school-us8-aggression`、`school-us8-guerrilla`、`school-us9-starvation` 均隔离；不得复用、重新生成、映射或发布同批原录音。批次 042 暂缓的 `school-us6-ruinous`、`school-us6-strangle`、`school-us7-cigarette`、`school-us7-bulimia`、`school-us9-obituary` 全部隔离；不得复用、重新生成、映射或发布同批原录音。批次 041 暂缓的 `school-us6-dropout`、`school-us6-flirting`、`school-us6-suppress`、`school-us7-checkpoint`、`school-us8-labourer`、`school-us9-alcoholic`、`school-us9-sympathize` 全部隔离；不得复用、重新生成、映射或发布同批原录音。特别是 `school-us8-labourer` 的原文 token `labourer's` 在审计 CMU 词典中无 approved 发音，须保留原文，不可通过拼写归一伪造对齐。`school-us6-suppress` 源 WAV 通过但最终 MP3 独立识别失败；暂存 MP3 不可发布。批次 040 暂缓的 `school-us7-inspection`、`school-us7-toothpaste`、`school-us7-ageless`、`school-us7-ideology`、`school-us8-bartender`、`school-us8-overboard`、`school-us9-unfriendly`、`school-us7-ungodly`、`school-us7-intruder` 以及批次 038/039 暂缓项、批次 016/036 历史跳过项都继续保护。当前批次 044/045/046 的隔离、审核阻止和缺发音项继续保持保护；批次 047 已发布修订文案，但旧句 `The athlete runs backward quickly around.` 的 deferred 记录继续保留且不得重试或删除；所有前序暂缓/跳过/排除项也继续保护。

1. 在平台指定分支的最新工作区，进入 `lexio-pwa-full`；运行 `node scripts/voice-queue.mjs --pending > /tmp/pending.jsonl`、`node scripts/us-grade-voice-audit.mjs --pending` 和 `--eligible` 对照实时计数。已发布的句子不会再次输出；历史跳过、暂缓、拒绝和批次 038–046 的识别分歧、批次 044 工具审核阻止项均保留保护，不得重试、复用、映射或发布；批次 047 的旧例句 `The athlete runs backward quickly around.` 仍保留 deferred 保护记录。保留英文原文、标点、来源、目标文件名；遇到带数字、缩写或生僻人名的句子，核对读法后再录，不从队列删除。
2. 句子只用原聊天选定的美式 `voice-00`，正常语速，不用系统音替代。参见 [音源档案](media/voice/README.md)，试听锚点 `media/voice/card-1.mp3`。**同一原对话仍有活动绑定时直接复用，不要要求用户提供服务端 ID。** 新窗口同名 ID 仍不证明是同一个声音；若新会话不接受原绑定，先暂停并说明，不要擅自重新选声。单词英美读音不改。
3. 美国年级例句必须每句独立生成一条录音；不把多句拼接后切分。其他批次若使用分组源音轨，仍需严格核验安全切点，禁止强切。每次对话最多生成 10 段、每段不超过 1,500 字符；临时音轨、队列和工具环境不上传。
4. 离线切分：在 Python 环境安装 `numpy pocketsphinx imageio-ffmpeg`；执行 `python scripts/cut-voice-batch.py groups.json wav_dir staging_dir`。数字需先明确口头读法，未知词需补发音。切点有疑问时优先核验波形和原文；脚本允许第四个参数传已核对的切点 JSON。**未对齐或静音不要发布。** 输出为暂存 MP3 和 `clips.json`；这一步不会修改线上映射。
5. 检查本批键均不在旧 `selectedRecordings` 中；将仅通过完整独立复核的 MP3 复制到 `media/voice`，把精确文本映射合入 `index.html` 并加入 `sw.js` 的 `bulkAssets` 与相应测试。沿用现有 v124 缓存名以保留用户已下载资源，不因补录清除旧音频缓存。不要覆盖旧录音、变更词条 ID、或移除未录的文字。
6. 运行 `npm test`、`node scripts/voice-queue.mjs`、`git diff --check`。核对新增文件数、媒体可播放性、剩余数量；更新队列计数与声音档案；自动对齐/识别不等于逐条人工听检。提交并推送当前工作分支，检查此次提交对应的 Pages 工作流成功后再通知用户。

第 12 批试听：[Would you like some salad with your pasta?](media/voice/s-cd0be31bedd3c712.mp3)

第 13 批试听：[Could you wrap this separately, please?](media/voice/s-690c03e8a4777e71.mp3)

第 18 批试听：[Excuse me, but is this the right way to the subway station?](media/voice/s-4eee582d1a62cf87.mp3)

- v61 / 词卡 32 试听：[We are traveling on a tight budget](https://lyu888us-beep.github.io/struggle/media/voice/s-a8b28599ce83cc65.mp3)
- v62 / 词卡 33 试听：[I would like to pay with a credit card](https://lyu888us-beep.github.io/struggle/media/voice/s-ba89c1319545298a.mp3)
- v64 / 词卡 35 试听：[Please call me at my hotel later](https://lyu888us-beep.github.io/struggle/media/voice/s-dcef833afa4a697c.mp3)

- v99 / 词卡 70 试听：[My sister works as a professional photographer.](media/voice/s-3fbf83d8700f775d.mp3)

- v100 / 词卡 71 试听：[A steady drumbeat guided the dancers.](media/voice/s-4d017ead00990e8b.mp3)

- v101 / 词卡 72 试听：[The road seemed endless as we drove across the desert.](media/voice/s-fc2630d0b80723c2.mp3)

- v102 / 词卡 73 试听：[The rain began to intensify as evening approached.](media/voice/s-3affee2c5a898afa.mp3)

- v103 / 词卡 74 试听：[Spain is known for its art, music, and regional traditions.](media/voice/s-fd476b558751f990.mp3)

- v104 / 词卡 75 试听：[The firefighter became a local hero after the rescue.](media/voice/s-1f9d5ba51be86bde.mp3)

- v105 / 词卡 76 试听：[The Netherlands is known for its canals and cycling routes.](media/voice/s-dc647e8ed6518ab1.mp3)

- v106 / 词卡 77 试听：[She remained faithful to her promise, even when the journey became difficult.](media/voice/s-11ed61ca2a2b5da1.mp3)

- v107 / 词卡 78 试听：[Fresh grass covered the hillside after the spring rain.](media/voice/s-222c77d398c610b8.mp3)

- v108 / 词卡 79 试听：[The speaker gave a wonderful lecture on astronomy.](media/voice/s-c6c96592ce61cf8b.mp3)

- v109 / 词卡 80 试听：[This lunch box is made from recycled plastic.](media/voice/s-4091ede944d4407f.mp3)

### v74 历史失败项复核

v73 的 35 句已补录 19 句；其余 16 句与 v50 原计划复核出的 3 个待录候选同组重试，整组未通过语音服务审核，未返回音频。服务未指出具体是哪一句触发；以下 19 项不计入已完成。v36 的两句已在 v37 补录。

- v50 候选：Do you have difficulty understanding what women or small children say to you?
- v50 候选：Are you an idiot?
- v73：My grandfather often nods over his newspaper
- v73：He seized me by the neck
- v73：He was too tired to go any farther
- v73：I look on watching TV as a waste of time
- v73：Mary tried to comfort Tom
- v73：I've never lived on a farm, but both of my parents grew up on farms
- v73：This intersection is dangerous
- v73：There are no taxis, so I must walk
- v73：There are four seasons in this country
- v73：He is mad about music
- v73：They seldom watch television these days
- v73：I fell asleep while I was watching TV
- v73：Let us weigh one catty of cuttlefish
- v73：The space race was an exciting time in history
- v73：The knife is not sharp
- v73：The bird escaped from its cage
- v50 候选：Esperanto, an official language of the European Union, now!
