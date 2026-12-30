# 霜垣盐原小型遗迹谜题：星光三镜（FROSTVEIL_PUZZLE_DESIGN）

- 适用版本：v1.2.0 候选（Phase 09-C）
- 位置：旧观星台后方（z≈−172 至 −181），与既有「旧观星台星晷校准」闭环相邻但互不阻塞
- 实现：`src/game/frostveilData.ts`（状态纯函数/提示文本/奖励）、`src/game/frostveil.ts`（三面观星镜、星图刻石、馈赠座、指针与发光视觉）、`src/game/app.ts`（交互处理、toast、持久化、调试锚点）
- 存档：`SaveFrostveil.mirrorA/mirrorB/mirrorC`（0=北、1=东、2=南、3=西），`mirrorSolved`，`mirrorRewardClaimed`；旧档缺省全 0 且按 `[0,1,0]` 推导 `mirrorSolved`（兼容 additive）。

## 设计目标与原则

- 与星象/观测/环境有关：三面观星镜各有一个指针方向，目标为「三镜指向同一颗星」。
- 玩家可通过观察获得提示：星图刻石 `puzzle-clue` `(-13.0, -172.5)` 明确写着「左镜朝北，中镜朝东，右镜朝北。三镜指向同一颗星，星晷的馈赠才会亮起。」
- 明确反馈：每次交互 toast「镜面缓缓转向{东/南/西/北}」，镜面/指针/发光随朝向实时更新；三镜对齐时弹出「星光三镜 · 归位」并点亮馈赠座。
- 不依赖随机猜测：固定 4 方向、3 面镜，任意时刻可按刻石提示逐步对齐。
- 失败可无限重试：每次转动顺时针 +1（北→东→南→西→北），无惩罚、无次数限制；转 4 次回到原位。
- 不影响既有星晷校准闭环：谜题交互位于观星台后方，`observatory` 星晷交互点仍在 `(-10, -168.6)`；未解三镜也能正常完成三线索→星晷→`stargazer-lens`；三镜奖励不含 `stargazer-lens`，不重复发唯一护符。
- 不是复杂数字密码锁：没有数字键盘、没有隐藏随机序列，提示就在可读刻石上。

## 谜题元素与坐标

| 元素 | 交互 key / candidate id | 坐标 (x,z) | 半径 | 行为 |
| --- | --- | --- | --- | --- |
| 星图刻石 | `puzzle-clue` / `frostveil-puzzle-clue` | (-13.0, -172.5) | 2.8 | 只读提示；不改变谜题状态；调试传送锚点设在 (-15.4, -172.4) 避免相机贴石碑 |
| 左观星镜 | `mirror-0` / `frostveil-mirror-0` | (-15.0, -179.0) | 2.8 | 顺时针转动，提示「转动 · 观星镜左（方向）」 |
| 中观星镜 | `mirror-1` / `frostveil-mirror-1` | (-10.0, -181.0) | 2.8 | 顺时针转动；初始即东（1） |
| 右观星镜 | `mirror-2` / `frostveil-mirror-2` | (-5.0, -179.0) | 2.8 | 顺时针转动 |
| 星晷馈赠座 | `puzzle-claim` / `frostveil-puzzle-claim` | (-10.0, -177.2) | 3.0 | 未解时提示「三面观星镜尚未对齐…」并拒绝；已解可领奖一次 |

目标朝向 `MIRROR_TARGET = [0, 1, 0]`（左北、中东、右北）；初始 `[0,0,0]`，玩家需要把中镜从北转向东一次即解，其他镜可自由转动后再转回。

## 状态机与事务安全

- `cycleMirror(state, index)`：若 `mirrorSolved` 返回 `already-done`（已解后镜子锁定回看）；否则对应镜 `(value+1)%4`，随后若 `mirrorsMatchTarget(next)` 则置 `mirrorSolved=true` 返回 `solved`，否则 `rotated`。纯函数、不可变。
- `claimMirrorReward(inventory, state)`：
  - 未解 → `not-solved`（不扣物、不发奖）；
  - 已领取 → `already-done`（幂等）；
  - `grantItemsAtomic` 发放 `frost-salt×2 + frost-salt-tonic×1`；背包满 → `inventory-full` 整体回滚，保持 `mirrorRewardClaimed=false`，可腾空后重领。
- 存档：每次成功转动/解谜/领奖后 `commitState` + `persistGame`；刷新/重进恢复镜子方向、解谜状态、发光视觉与领取状态；E2E 验证重进 `puzzleSolved=true` 且奖励不重复。
- 调试锚点（`teleportToFrostveil`）：`puzzle-clue`(-15.4,-172.4)、`puzzle-claim`(-10,-175.1)、`mirror-0`(-16.8,-178.4)、`mirror-1`(-11.9,-180.6)、`mirror-2`(-3.2,-178.4)。

## 验收对照

| 验收项 | 结果/证据 |
| --- | --- |
| 谜题提示 | 刻石 toast 文案可读、`phase09-e2e` 断言读提示碑不改变谜题状态 |
| 谜题交互 | `cycleMirror` 单测 + E2E 转动镜子 / 快照 mirror 方向变化 |
| 失败重试 | 单测转 4 次循环回原位；E2E 左镜转 4 次可重试且未误判解谜 |
| 谜题完成 | `[0,1,0]` 触发 `solved`，`phase09c-puzzle-mirrors.png` 可见镜面/指针/交互提示；`phase09c-observatory-complete.png` 可见完整观星台（热修后） |
| 未解领奖拒绝 | 单测 + E2E `claim before solving is rejected and grants nothing` |
| 奖励幂等 | 单测 + E2E `claim grants … once` / `reward idempotent on re-interaction` |
| 背包满 | 单测覆盖原子回滚且不标记领取 |
| 不影响星晷 | 单测 + E2E Phase 08 回归：观星台校准仍完成并只给 `stargazer-lens×1` |
| 存档恢复 | 单测 + E2E save/reload 恢复谜题状态与奖励且不重复 |
| 区域退出与资源释放 | 离开霜垣 `liveResources=0`；重进 `liveResources=77` 一致并恢复谜题视觉 |

## 资产与许可

三面观星镜（环/座/指针/菱形顶饰）、星图刻石（深色石碑 + 青色星图板 + 小菱晶）、馈赠座（柱座 + 冷光菱晶）全部由 `frostveil.ts` 程序化几何生成，无外部模型/贴图；经 `currentScope.own` 登记随区域释放；无版权第三方素材。