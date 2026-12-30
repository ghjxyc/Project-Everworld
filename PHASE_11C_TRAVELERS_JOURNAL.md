# Phase 11-C 旅者见闻录设计（Traveller's Journal）

> 实现：`src/game/journal.ts`、`src/game/overlay.ts`（overlay kind `journal`）、`src/game/app.ts`、`src/game/ui.ts`、`index.html`、`src/style.css`；测试 `tests/phase11.test.ts`（见闻录 5 条）+ `scripts/phase11-e2e.mjs`（见闻录/不剧透/持久化）。

## 1. 定位

旅者见闻录不是任务清单，也不是“地图收集进度条”。它是玩家在世界里留下的一本旅途手记：
- 由**真实游戏事件**触发（首次到达、首次读碑、首次经历天气、与 NPC 交谈、完成跨区委托等），不靠手点收集；
- 记录用旅者观察视角的短句，不写百科说明或空洞形容词；
- 未解锁条目不剧透：标题固定“尚未记录”、正文为空、只给一句氛围线索（`lockedHint`）；
- 不强制收集全部 24 条，不绑定数值奖励或通关条件，不干扰探索。

## 2. 结构与分类（24 条 / 6 类）

| 类别 | 中文标签 | 数量 | 条目 |
| --- | --- | --- | --- |
| region | 三域初印象 | 3 | region-xinglan《驿火未熄》、region-wetland《水汽漫过石阶》、region-frostveil《北门之外的白》 |
| landmark | 地标与路径 | 8 | landmark-grove《苔金林的光斑》、landmark-pool《镜池的倒影》、landmark-camp《星风营地的旧旗》、landmark-ferry《古渡口的石阶》、landmark-tower《落星台的残塔》、frostveil-basin《盐镜的刻度》、frostveil-ridge《听风石》、frostveil-observatory《旧观星台重新亮起》 |
| npc | 途中相逢 | 3 | npc-keeper《守望者岑岚》、npc-artisan《匠人闻砚》、npc-ranger《巡林人云朔》 |
| lore | 旧迹与手记 | 4 | lore-ferry-log《半截航簿》、lore-tower-page《观测塔日志》、lore-reed-post《旧灯柱刻字》、frostveil-archive《盐封旧匣里的旧影》 |
| weather | 天候与生态 | 3 | weather-coldwind《风寒过境》、weather-saltdust《盐尘起时》、weather-wetland-night《夜色里的萤火》 |
| bond | 驿使与旅迹 | 3 | bond-twin-winds《风过两域》、bond-ferry-salt《渡口的盐与砂》、bond-north-road-ledger《北行见闻已回驿》 |

每条记录包含：`id`、`category`、`region`、`title`、`body`、`lockedHint`。类别标签/排序集中定义，新增条目只需追加到目录并提供推导条件。

## 3. 解锁规则（全部由既有状态/真实事件推导）

| 条目 | 触发 |
| --- | --- |
| `region-xinglan` | 新档默认（进入星岚驿即视为已到达） |
| `region-wetland` | `wetland.visited`（真实走入湿地边界；或旧档已 visited） |
| `region-frostveil` | `frostveil.visited`（读过北门盐碑）**或**运行时观察到玩家已身处霜原（`frostveilArrived`，首次到达即记录并持久化） |
| `landmark-grove/pool/camp/ferry/tower` | 既有探索熟练度一次性事件 `landmark:grove/pool/camp/ancient-ferry/lost-tower` 已领取 |
| `npc-keeper/artisan/ranger` | `npcs.talked` 对应 NPC 计数 > 0 |
| `lore-ferry-log/tower-page/reed-post` | `wetland.loreRead` 已包含对应 ID |
| `frostveil-basin` / `ridge` | `frostveil.basinClue` / `ridgeClue` |
| `frostveil-observatory` | `observatoryLit` 或 `rewardClaimed` 或 `mirrorSolved` |
| `frostveil-archive` | `frostveil.saltArchiveStage ≥ 4` |
| `weather-coldwind` / `saltdust` | 玩家在霜原时 `activeWeatherKind` 为 `cold-wind` / `salt-dust`（运行时观察，本轮内持久化到 `journal.unlocked`） |
| `weather-wetland-night` | 玩家在湿地且时间为夜晚（`getTimePhase === 'night'`，运行时观察） |
| `bond-*` | 跨区委托 `twin-winds` / `ferry-salt` / `north-road-ledger` 已完成 |

> 世界设定边界：记录只使用既有世界观事实与本阶段新增的“旅者观察句”（如对天气/地标的感受），不新增或改写设定；旧档未领取过的地标事件不会凭空解锁（见 11A-06）。

## 4. 幂等与状态

- `SaveJournal { unlocked: string[]; unread: string[] }`（v6 增量字段）。
- `updateJournal(journal, derivedIds)`：只把**未解锁**的已知 ID 追加到 `unlocked` 并加入 `unread`，返回 `unlockedNow` 用于一次性 Toast；重复调用/刷新/重载/区域重载均不会重复生成记录或重复 Toast。
- `sanitizeJournal`：过滤未知 ID、重复、非字符串、非数组；`unread` 只保留已解锁 ID。
- `markJournalRead(journal,id)`：仅清除该条 `unread`；`markJournalUnread` 供未来使用。
- 应用层 `syncExplorationProgress` 每 0.5 秒（游戏时间）观察运行时并合并；读档/进入游玩/重置新游戏都执行静默同步（`announce=false`），不把老进度当新发现弹 Toast。
- 运行时天气/夜晚/霜原到达在 `applySaveToGame`/`enterPlaying`/`resetForNewGame` 重置，避免跨存档串状态。

## 5. 界面与交互（`ui.ts` + `index.html`）

- HUD 新增按钮 `#btn-hud-journal`：显示“旅者见闻 0/24 · V”，点击或按 `V` 打开。
- 独立覆盖层 `#journal-screen`（`overlayTop === 'journal'`）：暂停模拟、释放指针锁定、禁用移动输入；`Esc` 或 `V` 关闭。
- 顶部页签：`见闻录` / `驿使委托`（`.journal-tab[data-journal-tab]`）。
- 见闻录页：按 6 类分组的卡片网格（`.journal-category` / `.journal-entry`）：
  - 已解锁：显示区域、标题、正文；未读有 `.unread` + 小圆点；点击/回车标记已读。
  - 未解锁：`.locked`，标题固定“尚未记录”，正文显示 `lockedHint`，**不输出真实标题与正文**（E2E 用文本断言验证不泄漏）。
  - 顶部计数“已记录 X / 24”。
- 驿使委托页：3 张 `.cross-region-card[data-cross-id]`，按状态显示：
  - locked：只显示“尚未解锁”与线索，不显示详细目标/奖励；
  - available：显示发布人、简介、目标、奖励与“接取委托”按钮；
  - accepted：显示目标进度与材料 `have/need`，不可交付时无按钮/提示；
  - ready：显示“交付委托”按钮；
  - completed：显示已完成与领奖记录，无重复领奖按钮。
- 视觉沿用深青底、暗金/青绿描边与金/青文字；720px 以下响应式折叠网格；`prefers-reduced-motion` 兼容。不引入图片贴图或大插画，只有 CSS 卡片与既有图标语言，避免额外下载/渲染开销。

## 6. 文案质量与示例

例如：
- `region-xinglan`《驿火未熄》：“暮色把驿道的影子拉得很长。星岚驿的灯一盏一盏亮起来，像有人替晚归的旅人留着门。”
- `weather-coldwind`《风寒过境》：记录风从听风脊压下来时，旅人把围巾往上拉了一点的观察，而非“检测到冷风天气”。
- `bond-ferry-salt`《渡口的盐与砂》：把湿地砂与霜原盐放进同一句里，回扣闻砚的委托，而不是复述“任务完成”。

避免：系统提示式“已解锁XX”、重复模板、纯百科定义、无意义堆砌。具体文案以 `src/game/journal.ts` 为准，世界观事实均取自现有区域/地标/人物/天气。

## 7. 验证摘要

- 单测：24 条 ID 唯一/类别合法/文本非空；锁定视图不泄漏标题正文；状态推导正确；`updateJournal` 幂等且 unread 只出现一次；损坏数据清洗。
- E2E（Edge 真实构建）：V 打开覆盖层；24 卡/6 类；初始解锁 1 条且锁定卡不泄漏真实标题/正文；点击已解锁条目清除 unread；到达湿地/霜原解锁对应区域；完成委托解锁 `bond-*`；刷新后解锁保留；无页面/控制台错误。
- 截图：`docs/evidence/phase11-journal.png`、`docs/evidence/phase11-commissions.png`。
- 真人是否“愿意翻、看得懂、不觉得说教”仍待 KI-42 试玩反馈。