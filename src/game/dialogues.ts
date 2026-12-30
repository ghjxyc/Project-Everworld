import type { NpcId } from './npcData';
import type { TimePhase } from './worldTime';
import { TIME_PHASE_LABELS } from './worldTime';
import {
  NPC_BRANCH_META,
  NPC_MILESTONE_META,
  createInitialDaily,
  getFerryLampStatus,
  getNpcGreeting,
  getShallowSampleStatus,
  normalizeDaily,
  type NpcChoiceKey,
  type NpcChoiceValue,
  type NpcChoices,
  type SaveDaily,
} from './wetlandStory';
import {
  ARTISAN_GIFTS,
  ARTISAN_MAX_GIFT_POINTS,
  artisanAffectionLabel,
  getDailyCommission,
  type SaveArtisan,
} from './artisanStory';

export type QuestDialogueStatus = 'not-started' | 'active' | 'completed';

export interface DialogueQuestSummary {
  status: QuestDialogueStatus;
  step: string;
}

export interface DialogueContext {
  phase: TimePhase;
  ember: DialogueQuestSummary;
  highland: DialogueQuestSummary;
  night: DialogueQuestSummary;
  hasLampOil: boolean;
  lanternActive: boolean;
  campCleared: boolean;
  patrolVisited: number;
  /** Phase 04-C optional story state; omitted fields preserve pre-04-C trees verbatim. */
  wetlandVisited?: boolean;
  daily?: SaveDaily;
  npcChoices?: NpcChoices;
  currentDay?: number;
  levels?: { exploration: number; combat: number; life: number };
  wetlandProgress?: { campCleared: boolean; captainDefeated: boolean };
  materials?: { lampOil: number; sunkenSand: number; starlightGrass: number };
  craftedEquipment?: boolean;
  claimedEvents?: readonly string[];
  /** Phase 07-A 闻砚 side story, gift and daily commission state. */
  artisan?: SaveArtisan;
  artisanItems?: Record<string, number>;
  /** Phase 13 mainline/decorative offer context; omitted for all legacy tests. */
  mainline?: {
    offerTaskId: string | null;
    offerLabel: string | null;
    offerLines: string[];
    ackLines: string[];
    endingSeen: boolean;
    endingLine?: string | null;
    sideOfferLabel?: string | null;
    sideOfferLines?: string[];
    sideAckLines?: string[];
    sideStatusLine?: string | null;
    /** Phase 14-B progress hint for the currently active mainline task. */
    progressHint?: string | null;
  };
}

export type DialogueAction =
  | 'accept-quest-ember'
  | 'accept-quest-highland'
  | 'accept-quest-night'
  | 'turnin-quest-ember'
  | 'turnin-quest-highland'
  | 'turnin-quest-night'
  | 'accept-daily-ferry-lamp'
  | 'turnin-daily-ferry-lamp'
  | 'accept-daily-shallow-sample'
  | 'turnin-daily-shallow-sample'
  | 'npc-milestone:keeper'
  | 'npc-milestone:artisan'
  | 'npc-milestone:ranger'
  | 'accept-artisan-side'
  | 'turnin-artisan-side'
  | 'accept-artisan-commission'
  | 'turnin-artisan-commission'
  | `gift-artisan:${string}`
  | `npc-choice:${NpcChoiceKey}:${NpcChoiceValue}`
  | 'mainline-talk'
  | 'side-keeper'
  | 'side-ranger';

export interface DialogueChoice {
  label: string;
  next?: string;
  action?: DialogueAction;
}

export interface DialogueNode {
  id: string;
  speaker?: string;
  lines: string[];
  next?: string;
  action?: DialogueAction;
  choices?: DialogueChoice[];
}

export interface DialogueTree {
  id: string;
  npcId: NpcId;
  start: string;
  nodes: Record<string, DialogueNode>;
}

export interface DialogueState {
  treeId: string;
  nodeId: string;
  lineIndex: number;
}

export interface DialogueStepResult {
  state: DialogueState;
  action: DialogueAction | null;
  done: boolean;
}

function makeTree(npcId: NpcId, start: string, nodes: DialogueNode[]): DialogueTree {
  const map: Record<string, DialogueNode> = {};
  for (const node of nodes) map[node.id] = node;
  return { id: `${npcId}:${start}`, npcId, start, nodes: map };
}

function buildKeeperTree(ctx: DialogueContext): DialogueTree {
  const bye: DialogueNode = { id: 'bye', lines: ['愿星火照亮你的路。'] };
  const nodes: DialogueNode[] = [bye];

  if (ctx.ember.status === 'not-started') {
    nodes.push(
      {
        id: 'start',
        lines: [
          '你是新来的旅人吧。星岚驿的驿火快到换焰的时候了。',
          '火盆缺一缕灯油。若你愿意，去采两株星辉草和一段沉霜木，在星岚工坊熬一瓶灯油回来。',
        ],
        choices: [
          { label: '接下委托 · 驿火重燃', action: 'accept-quest-ember', next: 'ember-accepted' },
          { label: '我先四处看看', next: 'bye' },
        ],
      },
      {
        id: 'ember-accepted',
        lines: ['工坊就在广场西侧。星辉草长在东径与南坡，沉霜木在南侧林缘。', '材料备齐后，到工坊前按 E 就能开炉。'],
      },
    );
    return makeTree('keeper', 'start', nodes);
  }

  if (ctx.ember.status === 'active') {
    if (ctx.ember.step === 'collect') {
      nodes.push({
        id: 'start',
        lines: ['驿火还等着灯油。去采集两株星辉草和一段沉霜木——东径、南坡和林缘都能找到。'],
        choices: [{ label: '我这就去采集', next: 'bye' }],
      });
    } else if (ctx.ember.step === 'craft') {
      nodes.push({
        id: 'start',
        lines: ['材料齐了？把星辉草和沉霜木带到星岚工坊，按旧方熬成灯油。'],
        choices: [{ label: '去工坊熬油', next: 'bye' }],
      });
    } else if (ctx.ember.step === 'deliver' && ctx.hasLampOil) {
      nodes.push(
        {
          id: 'start',
          lines: ['灯油已经熬好了？驿火就在广场东南侧。交给我吧，我来续上这缕灯芯。'],
          choices: [
            { label: '交付灯油 · 完成驿火重燃', action: 'turnin-quest-ember', next: 'ember-thanks' },
            { label: '我再留一会儿', next: 'bye' },
          ],
        },
        {
          id: 'ember-thanks',
          lines: ['火盆认了这缕灯油，暖意重新漫开。这两瓶药剂是驿站的心意，收好。'],
        },
      );
    } else {
      nodes.push({
        id: 'start',
        lines: ['灯油还差一步。星岚工坊就在广场西侧，按 E 开炉熬一瓶灯油。'],
        choices: [{ label: '去工坊', next: 'bye' }],
      });
    }
    return makeTree('keeper', 'start', nodes);
  }

  // Ember quest completed -> offer / track highland clearing.
  if (ctx.highland.status === 'not-started') {
    nodes.push(
      {
        id: 'start',
        lines: [
          '驿火重新亮起来了，多谢你。',
          ctx.campCleared
            ? '西南星风营地的游荡者似乎已经被清掉了？正好，替我去看一趟，把这事记进驿簿。'
            : '还有一件事：西南高地的星风营地最近有星蚀游荡者盘踞。去营地肃清它们，再回来告诉我。',
        ],
        choices: [
          { label: '接下委托 · 高地驱扰', action: 'accept-quest-highland', next: 'highland-accepted' },
          { label: '稍后再说', next: 'bye' },
        ],
      },
      {
        id: 'highland-accepted',
        lines: [
          ctx.campCleared
            ? '营地已经安静了？那就回去核对一下，再向我复命。'
            : '营地在地图西南方。它们会在靠近时先发现你，别被围住。',
        ],
      },
    );
    return makeTree('keeper', 'start', nodes);
  }

  if (ctx.highland.status === 'active') {
    if (ctx.highland.step === 'return' || ctx.campCleared) {
      nodes.push({
        id: 'start',
        lines: ['你回来了。星风营地那边，情形如何？'],
        choices: [
          { label: '复命 · 星风营地已肃清', action: 'turnin-quest-highland', next: 'highland-thanks' },
          { label: '稍后再说', next: 'bye' },
        ],
      });
      nodes.push({
        id: 'highland-thanks',
        lines: ['营地的风安静了。这瓶灯油和一瓶药剂你收好，路上用得着。'],
      });
    } else {
      nodes.push({
        id: 'start',
        lines: ['星风营地在西南高地，沿着旧路向火光外走。小心那些游荡者，也别让它们围住你。'],
        choices: [{ label: '我记住了', next: 'bye' }],
      });
    }
    return makeTree('keeper', 'start', nodes);
  }

  nodes.push({
    id: 'start',
    lines: ['驿火与星岚驿都记着你的名字，旅人。愿星火常明。', '入夜后星道会有雾，提灯要早些点亮。'],
    choices: [{ label: '告辞', next: 'bye' }],
  });
  return makeTree('keeper', 'start', nodes);
}

function buildArtisanTree(ctx: DialogueContext): DialogueTree {
  const nodes: DialogueNode[] = [];
  const bye: DialogueNode = { id: 'bye', lines: ['炉火还温着，随时来用。'] };
  nodes.push(bye);
  let intro = ['工坊的炉火不熄。只要材料够，药剂、灯油和护符都能做。', '需要方子的话，问我一声。'];
  if (ctx.ember.status === 'active' && ctx.ember.step === 'collect') {
    intro = ['要熬灯油？星辉草两株、沉霜木一段。东径的草最亮，南林边缘的木最沉。'];
  } else if (ctx.ember.status === 'active' && ctx.ember.step === 'craft' && !ctx.hasLampOil) {
    intro = ['材料带齐了就来工作台前按 E。星辉草先下，沉霜木最后压香。'];
  } else if (ctx.hasLampOil) {
    intro = ['灯油熬出来了？闻着有星辉草的味道。快送去驿火吧，别让火盆等凉了。'];
  }
  nodes.push(
    {
      id: 'start',
      lines: intro,
      choices: [
        { label: '询问配方', next: 'recipes' },
        { label: '只是看看', next: 'bye' },
      ],
    },
    {
      id: 'recipes',
      lines: [
        '基础恢复药剂：星辉草 ×2、星铁矿 ×1。',
        '灯油：星辉草 ×2、沉霜木 ×1。',
        '基础护符：星铁矿 ×2、沉霜木 ×2、灯油 ×1。',
      ],
      next: 'bye',
    },
  );
  return decorateArtisanPhase07(makeTree('artisan', 'start', nodes), ctx);
}

function decorateArtisanPhase07(tree: DialogueTree, ctx: DialogueContext): DialogueTree {
  const day = ctx.currentDay ?? ctx.daily?.day ?? 1;
  const stage = ctx.artisan?.sideStage ?? 'not-started';
  const points = ctx.artisan?.giftPoints ?? 0;
  const giftUsed = Boolean(ctx.artisan && ctx.artisan.giftDay === day && ctx.artisan.giftCount >= 1);
  const nodes: Record<string, DialogueNode> = { ...tree.nodes };
  const start = { ...nodes[tree.start]! };
  start.lines = [...start.lines];
  start.choices = [...(start.choices ?? [])];
  const extra: DialogueChoice[] = [];

  if (stage === 'completed') {
    start.lines.unshift(`灯漆的旧模已经复成了。今日就照常看看炉子——${artisanAffectionLabel(points)}。`);
  } else {
    extra.push({ label: '支线 · 旧模的余温', next: 'p07-side' });
    nodes['p07-side'] = stage === 'not-started'
      ? {
          id: 'p07-side',
          lines: [
            '柜底压着一副旧灯模，是我师父那辈留下的。纹路里缺一味湿地的砂，我一直没顾上试。',
            '你若有空，先在工坊试制一件器物替我看看火候，再去沉星渡湿地瞧瞧砂脉。回来告诉我结果。',
          ],
          choices: [
            { label: '接下支线 · 旧模的余温', action: 'accept-artisan-side', next: 'p07-side-accepted' },
            { label: '我先看看别的', next: 'bye' },
          ],
        }
      : stage === 'active' || stage === 'craft'
        ? {
            id: 'p07-side',
            lines: ['先在星岚工坊做一件东西吧——药、灯油、护符都行，让我看看这炉火听不听话。'],
            choices: [{ label: '这就去工坊', next: 'bye' }],
          }
        : stage === 'travel'
          ? {
              id: 'p07-side',
              lines: ['炉火试过了？那就去沉星渡湿地走一趟，浅滩的砂脉会告诉你还缺哪一味。'],
              choices: [{ label: '去湿地看看', next: 'bye' }],
            }
          : {
              id: 'p07-side',
              lines: ['你从湿地回来了？砂脉的成色如何？', '让我看看……嗯，正好能补旧模的纹路。'],
              choices: [
                { label: '交付 · 旧模的余温', action: 'turnin-artisan-side', next: 'p07-side-thanks' },
                { label: '稍后再说', next: 'bye' },
              ],
            };
    nodes['p07-side-accepted'] = {
      id: 'p07-side-accepted',
      lines: ['先在工坊试制一件器物，再去沉星渡湿地看看砂脉，回来告诉我。'],
    };
    nodes['p07-side-thanks'] = {
      id: 'p07-side-thanks',
      lines: ['旧模的纹路对上了，灯漆也调成了。这瓶灯油和两瓶药剂是工坊的谢礼。'],
    };
  }

  const commission = getDailyCommission(day);
  if (ctx.artisan?.commissionCompleted) {
    extra.push({ label: `今日委托已结 · ${commission.title}`, next: 'p07-commission-done' });
  } else if (ctx.artisan?.commissionAccepted) {
    extra.push({ label: `交付 · ${commission.title}（${commission.need.name} ×${commission.need.count}）`, action: 'turnin-artisan-commission', next: 'p07-commission-thanks' });
  } else {
    extra.push({ label: `委托 · ${commission.title}`, next: 'p07-commission' });
  }
  nodes['p07-commission'] = {
    id: 'p07-commission',
    lines: [commission.brief],
    choices: [
      { label: `接下委托 · ${commission.title}`, action: 'accept-artisan-commission', next: 'p07-commission-accepted' },
      { label: '我先看看别的', next: 'bye' },
    ],
  };
  nodes['p07-commission-accepted'] = {
    id: 'p07-commission-accepted',
    lines: [`需要${commission.need.name} ×${commission.need.count}。备齐了再来找我，谢礼是${commission.reward.name} ×${commission.reward.count}。`],
  };
  nodes['p07-commission-thanks'] = {
    id: 'p07-commission-thanks',
    lines: [commission.thanks],
  };
  nodes['p07-commission-done'] = {
    id: 'p07-commission-done',
    lines: [`今天${commission.title}的活已经结了。明日换一件新活，你再来看看。`],
  };

  nodes['p07-gift'] = {
    id: 'p07-gift',
    lines: [`（${artisanAffectionLabel(points)}）手头有闲的草、木、矿、砂或灯油/药剂，可以匀我一点。一天一回就够。`],
    choices: [
      ...ARTISAN_GIFTS.filter((gift) => (ctx.artisanItems?.[gift.itemId] ?? 0) > 0).map((gift) => ({
        label: `赠礼 · ${gift.name}（持有 ${ctx.artisanItems?.[gift.itemId] ?? 0}）`,
        action: `gift-artisan:${gift.itemId}` as DialogueAction,
        next: 'p07-gift-reply',
      })),
      { label: '改天再带', next: 'bye' },
    ],
  };
  nodes['p07-gift-reply'] = { id: 'p07-gift-reply', lines: ['……'] };
  nodes['p07-gift-used'] = { id: 'p07-gift-used', lines: ['今天已经收过你的东西了，明天再来吧。'] };
  if (points >= ARTISAN_MAX_GIFT_POINTS) {
    extra.push({ label: '送礼 · 已到挚友', next: 'p07-gift-used' });
  } else if (giftUsed) {
    extra.push({ label: '送礼 · 今日已赠', next: 'p07-gift-used' });
  } else {
    extra.push({ label: '送礼 · 给闻砚带点东西', next: 'p07-gift' });
  }

  start.choices = [...start.choices, ...extra];
  nodes[tree.start] = start;
  return { ...tree, nodes };
}

function buildRangerTree(ctx: DialogueContext): DialogueTree {
  const nodes: DialogueNode[] = [];
  const bye: DialogueNode = { id: 'bye', lines: ['夜路当心。'] };
  nodes.push(bye);
  const phaseLabel = TIME_PHASE_LABELS[ctx.phase];

  if (ctx.night.status === 'not-started') {
    if (ctx.highland.status !== 'completed') {
      nodes.push({
        id: 'start',
        lines: [
          `现在是${phaseLabel}。入夜之后，星道上会有雾里的游魂，我一个人巡不过来。`,
          '不过你先把驿火和高地的事处理完再来找我——星岚驿的夜巡不欠人情。',
        ],
        choices: [{ label: '我先去忙驿里的事', next: 'bye' }],
      });
      return makeTree('ranger', 'start', nodes);
    }
    nodes.push(
      {
        id: 'start',
        lines: [
          `现在是${phaseLabel}。入夜之后，星道上会有雾里的游魂，我一个人巡不过来。`,
          '若你愿意，点亮提灯，入夜后走完东林口、星道中段、镜池岔口三处。',
        ],
        choices: [
          { label: '接下委托 · 夜巡星岚', action: 'accept-quest-night', next: 'night-accepted' },
          { label: '我还没准备好', next: 'bye' },
        ],
      },
      {
        id: 'night-accepted',
        lines: [
          '驿站东南的休憩处可以歇到入夜，也能恢复体力。灯油在工坊里熬。',
          '入夜后带着亮着的提灯来找我，我会告诉你巡查的路线。',
        ],
      },
    );
    return makeTree('ranger', 'start', nodes);
  }

  if (ctx.night.status === 'active') {
    if (ctx.night.step === 'return') {
      nodes.push(
        {
          id: 'start',
          lines: ['三处灯火都还亮着吧？辛苦了，夜里的星道会记得你。'],
          choices: [
            { label: '复命 · 夜巡完成', action: 'turnin-quest-night', next: 'night-thanks' },
            { label: '稍后再说', next: 'bye' },
          ],
        },
        {
          id: 'night-thanks',
          lines: ['这是备用的灯油和一瓶药剂。夜还长，路上小心。'],
        },
      );
    } else if (ctx.night.step === 'patrol') {
      const remaining = Math.max(0, 3 - ctx.patrolVisited);
      nodes.push({
        id: 'start',
        lines: [
          ctx.phase === 'night'
            ? ctx.lanternActive
              ? `提灯还亮着。${remaining > 0 ? `还有 ${remaining} 处没巡完，顺着星道走。` : '三处都巡过了，回来交差吧。'}`
              : '入夜了，可你的提灯没亮。喝一瓶灯油再来。'
            : '天亮了，雾里的东西都散了。等入夜再接着巡吧。',
        ],
        choices: [{ label: '继续夜巡', next: 'bye' }],
      });
    } else {
      nodes.push({
        id: 'start',
        lines: [
          ctx.phase === 'night'
            ? ctx.lanternActive
              ? '灯亮着，正好。东林口、星道中段、镜池岔口，走完三处再回来。'
              : '还差一步：喝一瓶灯油点亮提灯，巡夜色才作数。'
            : `现在是${phaseLabel}。先去驿火休憩处歇到入夜，再把提灯点亮。`,
        ],
        choices: [{ label: '我明白了', next: 'bye' }],
      });
    }
    return makeTree('ranger', 'start', nodes);
  }

  nodes.push({
    id: 'start',
    lines: ['三处夜巡都记在星图上了。改日要再走夜路，尽管来寻我。'],
    choices: [{ label: '告辞', next: 'bye' }],
  });
  return makeTree('ranger', 'start', nodes);
}

function decorateWithPhase04C(npcId: NpcId, base: DialogueTree, ctx: DialogueContext): DialogueTree {
  const visited = ctx.wetlandVisited === true;
  const currentDay = ctx.currentDay ?? ctx.daily?.day ?? 1;
  const daily = normalizeDaily(ctx.daily ?? createInitialDaily(currentDay), currentDay);
  const npcChoices = ctx.npcChoices ?? {};
  const claimedEvents = ctx.claimedEvents ?? [];
  const startNode = base.nodes[base.start]!;
  const startCopy: DialogueNode = {
    ...startNode,
    lines: [...startNode.lines],
    choices: startNode.choices ? [...startNode.choices] : undefined,
  };
  const nodes: Record<string, DialogueNode> = { ...base.nodes, [base.start]: startCopy };

  // State-based greeting priority: branch -> both dailies done -> wetland progress -> original.
  const greeting = getNpcGreeting(npcId, {
    wetlandVisited: visited,
    daily,
    npcChoices,
    wetland: ctx.wetlandProgress ?? { campCleared: false, captainDefeated: false },
    currentDay,
  });
  if (greeting.text && !startCopy.lines.includes(greeting.text)) {
    startCopy.lines.unshift(greeting.text);
  }

  const extraChoices: DialogueChoice[] = [];
  const meta = NPC_BRANCH_META[npcId];
  const hasBranchChoice = Boolean(npcChoices[meta.choiceKey]);
  const branchUnlocked =
    npcId === 'keeper'
      ? ctx.ember.status === 'completed'
      : npcId === 'artisan'
        ? ctx.craftedEquipment === true
        : ctx.night.status === 'completed';
  if (branchUnlocked && !hasBranchChoice) {
    const branchId = `p04c-branch-${npcId}`;
    nodes[branchId] = {
      id: branchId,
      lines: [...meta.question],
      choices: meta.options.map((option) => ({
        label: option.label,
        action: `npc-choice:${meta.choiceKey}:${option.value}` as DialogueAction,
        next: `p04c-branch-${npcId}-${option.value}`,
      })),
    };
    for (const option of meta.options) {
      const ackId = `p04c-branch-${npcId}-${option.value}`;
      nodes[ackId] = { id: ackId, lines: [...option.ack] };
    }
    extraChoices.push({ label: `话题 · ${meta.topicLabel}`, next: branchId });
  }

  // Lv.7 milestone topic: one-time reward event; hidden once claimed.
  const milestone = NPC_MILESTONE_META[npcId];
  const milestoneTrack = npcId === 'keeper' ? 'exploration' : npcId === 'artisan' ? 'life' : 'combat';
  const level = ctx.levels?.[milestoneTrack] ?? 1;
  if (level >= 7 && !claimedEvents.includes(milestone.eventId)) {
    const milestoneNodeId = `p04c-milestone-${npcId}`;
    nodes[milestoneNodeId] = { id: milestoneNodeId, lines: [milestone.reply] };
    extraChoices.push({
      label: milestone.label,
      action: `npc-milestone:${npcId}` as DialogueAction,
      next: milestoneNodeId,
    });
  }

  if (visited && npcId === 'keeper') {
    const status = getFerryLampStatus(daily, currentDay, visited);
    if (status === 'available') {
      nodes['p04c-daily-ferry-accepted'] = {
        id: 'p04c-daily-ferry-accepted',
        lines: ['灯柱在古渡口西侧。带上灯油，替我把灯添上，再回来告诉我。'],
      };
      extraChoices.push({
        label: '委托 · 渡口换灯',
        action: 'accept-daily-ferry-lamp',
        next: 'p04c-daily-ferry-accepted',
      });
    } else if (status === 'accepted') {
      nodes['p04c-daily-ferry-reminder'] = {
        id: 'p04c-daily-ferry-reminder',
        lines: ['灯柱在古渡口西侧，记得带上一瓶灯油。'],
      };
      extraChoices.push({ label: '渡口换灯 · 我去添灯', next: 'p04c-daily-ferry-reminder' });
    } else if (status === 'ready') {
      nodes['p04c-daily-ferry-thanks'] = {
        id: 'p04c-daily-ferry-thanks',
        lines: ['灯亮过了？古渡口夜里总算有点暖色。这瓶药剂你收着。'],
      };
      extraChoices.push({
        label: '交付 · 渡口换灯',
        action: 'turnin-daily-ferry-lamp',
        next: 'p04c-daily-ferry-thanks',
      });
    }
  }

  if (visited && npcId === 'artisan') {
    const status = getShallowSampleStatus(daily, currentDay, visited);
    if (status === 'available') {
      nodes['p04c-daily-shallow-accepted'] = {
        id: 'p04c-daily-shallow-accepted',
        lines: ['沉星砂生在浅滩，星辉草在芦苇荡。取一份砂、三株草回来，我给你换灯油。'],
      };
      extraChoices.push({
        label: '委托 · 浅滩取样',
        action: 'accept-daily-shallow-sample',
        next: 'p04c-daily-shallow-accepted',
      });
    } else if (status === 'ready') {
      nodes['p04c-daily-shallow-thanks'] = {
        id: 'p04c-daily-shallow-thanks',
        lines: ['砂够细，草也新鲜。灯油给你，路上别省着用。'],
      };
      extraChoices.push({
        label: '交付 · 浅滩取样（沉星砂 ×1 · 星辉草 ×3）',
        action: 'turnin-daily-shallow-sample',
        next: 'p04c-daily-shallow-thanks',
      });
    }
  }

  if (extraChoices.length > 0) {
    startCopy.choices = [...(startCopy.choices ?? []), ...extraChoices];
  }
  return { ...base, nodes };
}

export function buildDialogueTree(npcId: NpcId, ctx: DialogueContext): DialogueTree {
  const base = npcId === 'keeper' ? buildKeeperTree(ctx) : npcId === 'artisan' ? buildArtisanTree(ctx) : buildRangerTree(ctx);
  return decorateWithMainline(npcId, decorateWithPhase04C(npcId, base, ctx), ctx);
}

function decorateWithMainline(npcId: NpcId, base: DialogueTree, ctx: DialogueContext): DialogueTree {
  const info = ctx.mainline;
  if (!info) return base;
  const startNode = base.nodes[base.start]!;
  const startCopy: DialogueNode = {
    ...startNode,
    lines: [...startNode.lines],
    choices: startNode.choices ? [...startNode.choices] : undefined,
  };
  const nodes: Record<string, DialogueNode> = { ...base.nodes, [base.start]: startCopy };
  if (info.endingSeen && info.endingLine && !startCopy.lines.includes(info.endingLine)) {
    startCopy.lines.unshift(info.endingLine);
  }
  if (info.sideStatusLine && !startCopy.lines.includes(info.sideStatusLine)) {
    const insertAt = info.endingSeen && info.endingLine ? 1 : 0;
    startCopy.lines.splice(insertAt, 0, info.sideStatusLine);
  }
  if (!info.offerTaskId && info.progressHint && !startCopy.lines.includes(info.progressHint)) {
    startCopy.lines.push(info.progressHint);
  }
  const extraChoices: DialogueChoice[] = [];
  if (info.offerTaskId && info.offerLabel && info.offerLines.length > 0) {
    nodes['p13-mainline-offer'] = {
      id: 'p13-mainline-offer',
      lines: [...info.offerLines],
      choices: [{ label: info.offerLabel, action: 'mainline-talk', next: 'p13-mainline-ack' }],
    };
    nodes['p13-mainline-ack'] = {
      id: 'p13-mainline-ack',
      lines: info.ackLines.length > 0 ? [...info.ackLines] : ['愿星火照亮你的路。'],
    };
    extraChoices.push({ label: info.offerLabel, next: 'p13-mainline-offer' });
  }
  if (info.sideOfferLabel && info.sideOfferLines && info.sideOfferLines.length > 0) {
    const sideAction: DialogueAction = npcId === 'keeper' ? 'side-keeper' : 'side-ranger';
    nodes['p13-side-offer'] = {
      id: 'p13-side-offer',
      lines: [...info.sideOfferLines],
      choices: [{ label: '接下支线', action: sideAction, next: 'p13-side-ack' }],
    };
    nodes['p13-side-ack'] = {
      id: 'p13-side-ack',
      lines: info.sideAckLines && info.sideAckLines.length > 0 ? [...info.sideAckLines] : ['路上小心。'],
    };
    extraChoices.push({ label: info.sideOfferLabel, next: 'p13-side-offer' });
  }
  if (extraChoices.length > 0) {
    startCopy.choices = [...(startCopy.choices ?? []), ...extraChoices];
  }
  return { ...base, nodes };
}
// Re-export for artisan dialogue tests without widening the public context shape elsewhere.

export function createDialogueSession(tree: DialogueTree, startNodeId?: string): DialogueState {
  const nodeId = startNodeId && tree.nodes[startNodeId] ? startNodeId : tree.start;
  return { treeId: tree.id, nodeId, lineIndex: 0 };
}

export function getDialogueNode(tree: DialogueTree, state: DialogueState): DialogueNode {
  return tree.nodes[state.nodeId] ?? tree.nodes[tree.start]!;
}

export function getCurrentDialogueLine(tree: DialogueTree, state: DialogueState): string {
  const node = getDialogueNode(tree, state);
  return node.lines[Math.min(node.lines.length - 1, Math.max(0, state.lineIndex))] ?? '';
}

export function isAtLastDialogueLine(tree: DialogueTree, state: DialogueState): boolean {
  const node = getDialogueNode(tree, state);
  return state.lineIndex >= node.lines.length - 1;
}

export function getVisibleDialogueChoices(tree: DialogueTree, state: DialogueState): DialogueChoice[] {
  const node = getDialogueNode(tree, state);
  return isAtLastDialogueLine(tree, state) ? node.choices ?? [] : [];
}

/**
 * Advance one line. At the end of a node: node.action fires once; if `next`
 * exists the session moves on, otherwise `done` closes the dialogue. Nodes with
 * choices wait for chooseDialogueOption instead of auto-finishing.
 */
export function advanceDialogue(tree: DialogueTree, state: DialogueState): DialogueStepResult {
  const node = getDialogueNode(tree, state);
  if (state.lineIndex < node.lines.length - 1) {
    return { state: { ...state, lineIndex: state.lineIndex + 1 }, action: null, done: false };
  }
  if (node.choices && node.choices.length > 0) {
    return { state, action: null, done: false };
  }
  const action = node.action ?? null;
  if (node.next && tree.nodes[node.next]) {
    return { state: { ...state, nodeId: node.next, lineIndex: 0 }, action, done: false };
  }
  return { state, action, done: true };
}

export function chooseDialogueOption(
  tree: DialogueTree,
  state: DialogueState,
  choiceIndex: number,
): DialogueStepResult {
  const node = getDialogueNode(tree, state);
  if (!isAtLastDialogueLine(tree, state)) return { state, action: null, done: false };
  const choice = node.choices?.[choiceIndex];
  if (!choice) return { state, action: null, done: false };
  const action = choice.action ?? null;
  if (choice.next && tree.nodes[choice.next]) {
    return { state: { ...state, nodeId: choice.next, lineIndex: 0 }, action, done: false };
  }
  return { state, action, done: true };
}