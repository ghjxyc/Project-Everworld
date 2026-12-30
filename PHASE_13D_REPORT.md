# Project Everworld — Phase 13-D 成长与装备平衡

- 版本：v1.6.0
- 目标：让主线推进与玩家成长同步，避免刷怪墙与 Boss 数值墙；所有结论标注自动化模拟假设，不冒充真人体验。

## 1. 审查与调整
- 等级/属性/熟练度：沿用既有玩家等级、战斗/探索/生活三轨熟练度与派生属性；为 Phase 13 主线/支线新增一次性熟练度事件（`mainline:act1-start`、`mainline:elite-grove`、`mainline:act2-start`、`mainline:elite-reed`、`mainline:boss-mire`、`mainline:act2-end`、`mainline:act3-start`、`mainline:elite-frost`、`mainline:boss-frost`、`mainline:act3-end`、`mainline:boss-gate`、`side:keeper-wick`、`side:ranger-tag`），事件只结算一次。
- Boss 数值调整：`boss-frost` HP 250→300、防御 9→10；`boss-gate` HP 300→360、防御 10→11；`boss-mire` 260/9 保持。其余精英：`elite-grove` 120/6、`elite-reed` 140/7、`elite-frost` 150/7。
- 装备定位：新增 6 件主线唯一装备（`unique=true`、`craftable=false`）覆盖探索/生存/攻击/防御/特殊效果：林径风针、苇影织护、潮纹短刃、听风残甲、霜镜长剑、破晓星坠；与既有制作/强化装备形成“打造可强化、主线奖励定位鲜明且不可制作”的分工，不制造数量堆砌。
- 消耗品：基础恢复药剂（恢复生命）与霜盐醒神饮（恢复体力/醒神）分别由主线/支线奖励发放；保留既有 3 瓶恢复药剂作为 Boss 战模拟上限。
- 强化收益：武器/护符强化 +1..+3 的固定收益有界（武器 +3 = 攻击 +3；护符 +3 = 防御 +3 / 生命 +4 / 耐力 +6），总材料需求有界（星铁矿 6 / 沉星砂 6 / 灯油 1），不要求无限刷怪。
- 资源获取节奏：主线任务奖励直接补给灯油、药剂、醒神饮与区域素材（霜垣盐晶 ×2），旧委托与采集/制作循环保持原产出，不靠刷怪堆数值。

## 2. 确定性平衡模拟（`tests/phase13d.test.ts`，5 项通过）
假设（全部为确定性零方差模型，非真人实测）：三段轻击循环、无暴击、耐力恢复 12.5/s、每次连击额外 1.0 s 走位；允许最多 3 瓶基础恢复药剂；按章节配置 4 套典型 loadout：
- Act 1：星辉短剑 + 基础护符（熟练度 2/3/2）
- Act 2：+1 星辉短剑（3/4/3）
- Act 3：+1 潮纹短刃 + 听风残甲（5/5/4）
- Final：+2 霜镜长剑 + 1 听风残甲（6/6/5）

验证项：
1. 三场正式 Boss 的击杀时间处于合理区间，且随时间推进 `boss-mire < boss-frost < boss-gate` 递增；有效生命池递增。
2. 特殊攻击不会秒杀：玩家可承受 8+ 次命中（无药）与 12+ 次命中（带药），给观察与闪避留出窗口。
3. 装备强化 +1..+3 收益线性且有界，材料总量固定。
4. 奖励装备定位差异存在（非纯攻击力排序），6 件唯一装备均不可制作且唯一。
5. 支线奖励（基础恢复药剂 ×1 / 霜盐醒神饮 ×1）数值合理，不破坏 Boss 消耗品预算。

## 3. 验证等级与局限
- 以上均为代码审计 + 确定性单测（A/B 级）；自动化真实战斗由 `phase13-full-run.mjs` / `phase13-special-e2e.mjs` 以真实 `playerCombat.requestLight` 击破全部精英/Boss（C 级，无头 Edge，战斗中 QA 回血防止脚本停滞，不作为难度证明）。
- 真人操作难度、手感、装备选择偏好未验证：KI-42 `WAITING_FOR_USER_PLAYTEST`。