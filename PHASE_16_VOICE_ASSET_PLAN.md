# PHASE_16_VOICE_ASSET_PLAN — 角色中文语音资产清单与管线（B 档）

- 目标：为主要 NPC、主线关键对白、三域 Boss 建立**稳定、可辨识、可独立管理、可扩展**的普通话中文语音；普通 NPC 以文字为主 + 简短语音；全部保留文字字幕，可跳过，播放失败自动退回文字；**运行时零外部 TTS 依赖**。
- 生成方式：离线批量（`edge-tts`）→ 静态 MP3 入库 → 运行时按文本哈希查 manifest 播放。**费用 0、无 API Key、不在游戏里调用任何在线 TTS**。
- 资源清单：`tools/voice/voice-script.json`（131 行，6 个 speaker），构建产物 `public/audio/voice/manifest.json` + `public/audio/voice/<speaker>/<key>.mp3`，构建报告 `tools/voice/voice-build-report.json`。

## 1. 角色声音设定档（6 个 speaker，禁止共用音色）

| speaker | 角色 | Edge 神经音色 | rate | pitch | 声音性格 | 行数 |
| --- | --- | --- | --- | --- | --- | --- |
| `keeper` | 岑岚（星岚守望者） | `zh-CN-XiaoxiaoNeural` | −6% | −3Hz | 沉稳温和、克制，句尾下沉；51 岁守望者的稳 | 55 |
| `artisan` | 闻砚（星岚匠人） | `zh-CN-YunxiNeural` | −4% | −2Hz | 年轻但沉静，讲手艺/旧事时更慢；对云朔带一点无奈 | 28 |
| `ranger` | 云朔（巡林人） | `zh-CN-YunjianNeural` | −2% | −4Hz | 爽朗风尘、语速略快；讲夜巡和北行路签时压低音量 | 33 |
| `boss-mire` | 蚀潮沼主 | `zh-CN-YunyangNeural` | −14% | −12Hz | 低沉厚重、缓慢，像潮水压过来 | 5 |
| `boss-frost` | 霜镜司辰 | `zh-CN-XiaoyiNeural` | −8% | −6Hz | 清冷空灵、审视感，不带情绪起伏 | 5 |
| `boss-gate` | 守夜残影·无相 | `zh-CN-YunxiaNeural` | −16% | −10Hz | 幽远空无、少年声线被压得很平，像回声 | 5 |

选择依据：三位 NPC 的声线分属不同性别表达 + 不同音色族（Xiaoxiao 暖女 / Yunxi 青年男 / Yunjian 风尘男）；三位 Boss 再各占一个音色族（Yunyang 浑厚男 / Xiaoyi 清亮女 / Yunxia 少年），与 NPC 不重叠，六者互不串味。全部为普通话（`zh-CN`）。

## 2. 覆盖范围（按 `kind`，共 131 条）

| kind | 条数 | 说明 | 依据 |
| --- | --- | --- | --- |
| `mainline` | 12 | 主线三幕关键对白（岑岚 12 条，覆盖三幕主线节点） | `dialogues.ts#decorateWithMainline` 静态单句 |
| `mainline-hint` | 20 | 主线进行中的 NPC 提示语（岑岚 20 条） | `decorateWithMainline` 阶段提示 |
| `ending` | 3 | 结局《长夜有灯》后岑岚的 3 句收束 | `endingLines` |
| `side` | 12 | 支线关键对白（岑岚/闻砚/云朔） | `dialogues.ts` 支线分支静态句 |
| `greeting` | 15 | 见面问候（主要 NPC 的初遇/复访） | `dialogues.ts` 问候分支 |
| `ambient` | 4 | 三位 NPC 的环境闲聊短句 | `app.ts#AMBIENT_CHAT_LINES` |
| `dialogue` | 50 | 基础对话树静态单句（岑岚 20 / 闻砚 18 / 云朔 12） | 见 §3 |
| `boss-intro` | 3 | Boss 登场 | `combatPresentation.ts#BOSS_VOICE_LINES` |
| `boss-battle` | 3 | 战斗开始/开场宣言 | 同上 |
| `boss-phase2` | 3 | 阶段转换（50%/55%/50% 触发） | 同上 |
| `boss-hint` | 3 | 关键攻击/机制提示（仅首次进战 5.5 s 后播一次） | 同上 |
| `boss-death` | 3 | 死亡台词（死亡过场字幕，可与横幅并存） | 同上 |

按 speaker：`keeper 55 / artisan 28 / ranger 33 / boss-mire 5 / boss-frost 5 / boss-gate 5`。

### 2.1 覆盖率口径（如实披露，不冒充 100%）

- **Boss 语音**：三域 Boss × 5 类（登场 / 开战 / 二阶段 / 提示 / 死亡）= **15/15，100%**。
- **主要 NPC（岑岚 / 闻砚 / 云朔）**：`dialogues.ts` 中所有**静态、单句、无插值**的台词 100% 入清单（117 条）；加上 3 Boss 共 131 条。
- **未覆盖（记为缺失，必须让用户知道）**：
  1. `decorateWithPhase04C` 的 **5 条多说话者动态台词**（同一句可能挂在任一 NPC 上，无法用 `npcId` 单值绑定）；
  2. 含 `${}` 插值的动态文案（动态计数、地点、当目标数、当日赠礼限额等，运行时文本每次不同）；
  3. 制作/交付/赠礼/委托进度等运行时拼接对白；
  4. `openLore()` 见闻录文本与结局旁白（非角色对白）。
- **普通 NPC**：本作正式 NPC 仅三位（均为主要 NPC，已全覆盖）；没有额外普通 NPC 条目。普通 NPC 的「短问候/交互语音」边界在本作体现为：问候 15 条 + 环境短句 4 条 + 基础树 50 条，其余动态长文本仍以文字呈现。

## 3. `dialogue` 50 条的来源与扩展流程

- 首轮 81 条（主线/支线/问候/结局/环境/Boss）在 e2e 暴露「岑岚首句无语音」后，定位根因为 `dialogues.ts` 基础对话树（`keeperDialogue / artisanDialogue / rangerDialogue` 内单引号静态句）未入脚本。
- 用一次性扫描规则提取：函数体在 `keeper/artisan/ranger` 对话块内、单引号字符串、长度 ≥ 7、以 `。！？…”` 结尾、含汉字、不含 `${}`；得 keeper 20 / artisan 18 / ranger 12 = 50 条，以 `kind: 'dialogue'` 追加进 `voice-script.json`；随后 `build-voice.mjs` 增量生成 50 条（`built=50 skipped=81 failures=0`）。
- **扩展新台词**：向 `voice-script.json.lines` 追加 `{ speaker, kind, text }`（文本逐字抄自代码）→ 运行 `npm run voice:build`（可用 `--only/--limit/--dry/--force`）→ 生成器计算 key、调用 TTS、写 MP3、更新 manifest 与报告 → 跑 `npm run test` 与 `npm run e2e:phase16`。新增台词无需改任何游戏运行时代码。

## 4. 构建管线（`tools/voice/build-voice.mjs`）

1. 读 `voice-script.json`，对每行计算 `key = speaker + '-' + fnv1a32(speaker + ':' + normalizeVoiceText(text))`（与 `src/game/voice.ts` 同一算法，单测用向量锁定：`keeper` + 「炉上的水开了，歇一会儿再走。」→ `keeper-5275d1b4`）。
2. 已存在且大小/校验通过的条目默认跳过（增量 81 skipped）；`--force` 全量重建。
3. 调 `EDGE_TTS_BIN`（默认 `edge-tts`，本机 `%TEMP%\ew_tts_venv\Scripts\edge-tts.exe`），参数 `--voice <voice> --rate <rate> --pitch <pitch> --text <text> --write-media <mp3>`，经 `VOICE_PROXY` 代理。
4. 校验输出：文件存在、大小 > 阈值、MP3 头（ID3 或 `0xFF 0xFB`）；失败计入 `failures` 并保留原 manifest 条目，不写空/静音占位。
5. 读取 MP3 时长（解析帧头估算），写 `public/audio/voice/manifest.json`（schema 1、baseUrl、lines）与 `tools/voice/voice-build-report.json`（bySpeaker / byKind / totalBytes / totalDurationSec / avgBytesPerLine / voices / thisRun / missing / coverageComplete）。
6. 首次样本（`docs/evidence/phase16-voice-samples/{keeper,artisan,ranger}-sample.mp3`）用于人工/自动核对音色辨识度与中文断句，确认后才批量。

## 5. 资源规模与分发

| 指标 | 实测 |
| --- | --- |
| 条目 | 131（6 speaker） |
| 总字节 | 4,936,608 B（4.71 MiB；平均 37.7 kB/条） |
| 总时长 | 822.8 s（13.7 分钟；平均 6.3 s/条） |
| 格式 | MP3（MPEG-1 Layer III，24 kHz，48 kbps，单声道，ID3v2 头） |
| manifest | `public/audio/voice/manifest.json`（约 30 kB，静态 JSON） |
| 仓库位置 | `public/audio/voice/<speaker>/<key>.mp3`，与代码分目录、可整体替换/删除 |
| 加载策略 | 不预载全量；按当前对白 `playForText` 懒加载单条；单实例元素，切句停旧播新 |

## 6. 运行时契约（`src/game/voice.ts`，详见 `PHASE_16_VOICE_REPORT.md`）

- `VoiceSpeakerId = 'keeper' | 'artisan' | 'ranger' | 'boss-mire' | 'boss-frost' | 'boss-gate'`；`voiceKeyForDialogue(npcId, text)` 将三位 NPC 映射到 speaker。
- `VoicePlaybackState = 'idle' | 'playing' | 'missing' | 'muted' | 'error' | 'blocked'`：`missing`（manifest 无此 key）、`muted`（语音音量 0 或静音不发起请求）、`error`（加载/解码失败）、`blocked`（浏览器拒绝自动播放）——全部**静默降级为文字**，绝不抛错、绝不阻塞对话。
- 音量：`VOLUME_STORAGE_KEY = 'everworld.settings.volume.v1'`，独立于存档（不触碰 `SAVE_VERSION = 6`）；默认 master 0.8 / music 0.65 / sfx 0.85 / voice 0.95；语音有效增益 = `voice × master`。
- 跳字：`KeyX` 跳过当前语音（`voiceSkip`，不推进对白）；对话关闭/切换/打开见闻录/暂停/结局/回标题/失焦/隐藏均 `stop()`。
- 失败降级测试：`tests/phase16.test.ts` 覆盖 manifest 131 行、字节/时长阈值、每 speaker 下限、key 向量、音量校验/持久化、状态归一化。

## 7. 合规与风险

- **允许**：免费、无 Key 的 `edge-tts` 离线生成；生成音频作为静态文件入库随游戏分发；不使用任何真人声音克隆。
- **披露**：`edge-tts` 为 Microsoft Edge 在线朗读服务的非官方客户端，**无商用 SLA / 无明确再分发授权**；若商用或需明确授权，应使用自有录音或持牌 TTS 按同一 `voice-script.json` 重渲染替换（不改代码）。已记 `KNOWN_ISSUES.md` KI-51。
- **性能**：运行时只产生 1 个 `HTMLAudioElement`、按需单条拉取，不阻塞加载、不参与每帧循环。
