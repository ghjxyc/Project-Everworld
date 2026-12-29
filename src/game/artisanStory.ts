import { addItem, countItem, removeItem, type InventoryState } from './inventory';

/** Phase 07-A 闻砚 side story, gift and rotating commissions (save v6 compatible slice). */
export type ArtisanSideStage = 'not-started' | 'active' | 'craft' | 'travel' | 'return' | 'completed';

export interface SaveArtisan {
  sideStage: ArtisanSideStage;
  giftPoints: number;
  giftDay: number;
  giftCount: number;
  giftLastItem: string;
  commissionDay: number;
  commissionAccepted: boolean;
  commissionCompleted: boolean;
}

export const ARTISAN_SIDE_STAGES: readonly ArtisanSideStage[] = [
  'not-started', 'active', 'craft', 'travel', 'return', 'completed',
];
export const ARTISAN_MAX_GIFT_POINTS = 6;
export const ARTISAN_DAILY_GIFT_LIMIT = 1;

export interface GiftDefinition {
  itemId: string;
  name: string;
  points: number;
  reply: string;
}

/**
 * Only the six everyday crafting/gathering goods below may be gifted. Equipment,
 * charms, unique quest items and unknown ids are explicitly rejected before any
 * inventory mutation. A gift always consumes exactly one item.
 */
export const ARTISAN_GIFTS: readonly GiftDefinition[] = [
  { itemId: 'starlight-grass', name: '星辉草', points: 1, reply: '草叶还带着露气。我拿它试新灯芯，正好。' },
  { itemId: 'frostwood', name: '沉霜木', points: 1, reply: '木纹紧，压香不散。你采的时候挑了沉的吧？' },
  { itemId: 'star-ore', name: '星铁矿', points: 2, reply: '这块矿星子足，打小件最听话。' },
  { itemId: 'sunken-sand', name: '沉星砂', points: 2, reply: '湿地的砂细，磨镜片刚好。有心了。' },
  { itemId: 'lamp-oil', name: '灯油', points: 2, reply: '灯油清亮，闻着就知道火候够。路上你也别省着用。' },
  { itemId: 'healing-potion', name: '基础恢复药剂', points: 1, reply: '药剂收下了。跑湿地容易磕碰，我留着应急。' },
];

const GIFT_MAP: Record<string, GiftDefinition> = Object.fromEntries(
  ARTISAN_GIFTS.map((gift) => [gift.itemId, gift]),
);

export function createInitialArtisan(day = 1): SaveArtisan {
  return {
    sideStage: 'not-started',
    giftPoints: 0,
    giftDay: 0,
    giftCount: 0,
    giftLastItem: '',
    commissionDay: day,
    commissionAccepted: false,
    commissionCompleted: false,
  };
}

export function cloneArtisan(artisan: SaveArtisan): SaveArtisan {
  return { ...artisan };
}

/** Daily commission window rolls over on world day change; side quest and affection persist. */
export function normalizeArtisan(artisan: SaveArtisan | null | undefined, currentDay: number): SaveArtisan {
  const base = sanitizeArtisan(artisan, currentDay);
  if (base.commissionDay !== currentDay) {
    return { ...base, commissionDay: currentDay, commissionAccepted: false, commissionCompleted: false };
  }
  return base;
}

export function sanitizeArtisan(raw: unknown, currentDay: number): SaveArtisan {
  const day = Number.isFinite(currentDay) ? Math.max(1, Math.floor(currentDay)) : 1;
  const result = createInitialArtisan(day);
  if (!raw || typeof raw !== 'object') return result;
  const data = raw as Record<string, unknown>;
  if (typeof data.sideStage === 'string' && (ARTISAN_SIDE_STAGES as readonly string[]).includes(data.sideStage)) {
    result.sideStage = data.sideStage as ArtisanSideStage;
  }
  if (typeof data.giftPoints === 'number' && Number.isFinite(data.giftPoints)) {
    result.giftPoints = Math.max(0, Math.min(ARTISAN_MAX_GIFT_POINTS, Math.floor(data.giftPoints)));
  }
  if (typeof data.giftDay === 'number' && Number.isFinite(data.giftDay)) {
    result.giftDay = Math.max(0, Math.floor(data.giftDay));
  }
  if (typeof data.giftCount === 'number' && Number.isFinite(data.giftCount)) {
    result.giftCount = Math.max(0, Math.min(99, Math.floor(data.giftCount)));
  }
  if (typeof data.giftLastItem === 'string' && GIFT_MAP[data.giftLastItem]) {
    result.giftLastItem = data.giftLastItem;
  }
  if (typeof data.commissionDay === 'number' && Number.isFinite(data.commissionDay)) {
    result.commissionDay = Math.max(0, Math.floor(data.commissionDay));
  }
  result.commissionAccepted = result.commissionDay === day && data.commissionAccepted === true;
  result.commissionCompleted = result.commissionDay === day && data.commissionCompleted === true;
  if (result.commissionCompleted) result.commissionAccepted = true;
  return result;
}

export function artisanAffectionLabel(points: number): string {
  if (points >= 6) return '挚友';
  if (points >= 4) return '信赖';
  if (points >= 2) return '熟识';
  return '初识';
}

export function canGiftToday(artisan: SaveArtisan, day: number): boolean {
  return !(artisan.giftDay === day && artisan.giftCount >= ARTISAN_DAILY_GIFT_LIMIT);
}

export interface GiftResult {
  ok: boolean;
  reason?: 'not-giftable' | 'daily-limit' | 'max-affection' | 'missing-item' | 'inventory-full';
  reply: string;
  pointsGained: number;
  nextArtisan: SaveArtisan;
  nextInventory: InventoryState;
}

/**
 * Atomic gift transaction: validate -> clone -> remove one item -> update
 * affection. On any failure the original inventory/artisan are returned intact.
 */
export function applyGift(
  rawArtisan: SaveArtisan,
  inventory: InventoryState,
  itemId: string,
  day: number,
): GiftResult {
  const artisan = normalizeArtisan(rawArtisan, day);
  const fail = (
    reason: NonNullable<GiftResult['reason']>,
    reply: string,
  ): GiftResult => ({
    ok: false, reason, reply, pointsGained: 0,
    nextArtisan: cloneArtisan(rawArtisan), nextInventory: inventory,
  });
  const gift = GIFT_MAP[itemId];
  if (!gift) return fail('not-giftable', '这个我可不敢收——工坊只收常用的草、木、矿、砂、灯油和药剂。');
  if (artisan.giftPoints >= ARTISAN_MAX_GIFT_POINTS) {
    return fail('max-affection', '你的心意我都记在工坊簿上了，别再破费啦。');
  }
  if (!canGiftToday(artisan, day)) {
    return fail('daily-limit', '今天已经收过你的东西了，明天再来吧，别把行囊掏空。');
  }
  if (countItem(inventory, itemId) < 1) {
    return fail('missing-item', `行囊里没有${gift.name}。`);
  }
  const removed = removeItem(inventory, itemId, 1);
  if (!removed.ok) return fail('missing-item', '这东西没能取出来，稍后再试。');
  const nextPoints = Math.min(ARTISAN_MAX_GIFT_POINTS, artisan.giftPoints + gift.points);
  const first = artisan.giftPoints === 0;
  const nextArtisan: SaveArtisan = {
    ...artisan,
    giftPoints: nextPoints,
    giftDay: day,
    giftCount: artisan.giftDay === day ? artisan.giftCount + 1 : 1,
    giftLastItem: itemId,
  };
  return {
    ok: true,
    reply: `${gift.reply}${first ? '（这是你头一回给我带东西吧？我记下了。）' : ''}`,
    pointsGained: nextPoints - artisan.giftPoints,
    nextArtisan,
    nextInventory: removed.inventory,
  };
}

export interface ArtisanCommission {
  id: 'flue-ore' | 'herb-bundle' | 'sand-polish';
  title: string;
  need: { itemId: string; count: number; name: string };
  reward: { itemId: string; count: number; name: string };
  brief: string;
  thanks: string;
}

export const ARTISAN_COMMISSIONS: readonly ArtisanCommission[] = [
  {
    id: 'flue-ore', title: '炉膛补铁', need: { itemId: 'star-ore', count: 2, name: '星铁矿' },
    reward: { itemId: 'lamp-oil', count: 1, name: '灯油' },
    brief: '工坊炉膛裂了道细缝，帮我带两块星铁矿回来，我补上再给你一小瓶灯油。',
    thanks: '矿好，火就稳。灯油你拿着，夜里用得着。',
  },
  {
    id: 'herb-bundle', title: '晾一束星辉', need: { itemId: 'starlight-grass', count: 3, name: '星辉草' },
    reward: { itemId: 'healing-potion', count: 1, name: '基础恢复药剂' },
    brief: '今日要晾新草束，帮我采三株星辉草。我拿一瓶刚调好的药剂换。',
    thanks: '草叶没蔫，正合适。药剂给你，路上别硬撑。',
  },
  {
    id: 'sand-polish', title: '磨一罐湿砂', need: { itemId: 'sunken-sand', count: 1, name: '沉星砂' },
    reward: { itemId: 'lamp-oil', count: 1, name: '灯油' },
    brief: '想磨一副新灯镜，缺一份沉星砂。沉星渡浅滩能取到，我用灯油跟你换。',
    thanks: '砂细得很。灯镜磨出来，夜里看星道会清楚些。灯油拿好。',
  },
];

export function getDailyCommission(day: number): ArtisanCommission {
  const index = ((Math.max(1, Math.floor(day)) - 1) % ARTISAN_COMMISSIONS.length + ARTISAN_COMMISSIONS.length) % ARTISAN_COMMISSIONS.length;
  return ARTISAN_COMMISSIONS[index]!;
}

export function commissionHasItems(inventory: InventoryState, day: number): boolean {
  const def = getDailyCommission(day);
  return countItem(inventory, def.need.itemId) >= def.need.count;
}

export function acceptCommission(rawArtisan: SaveArtisan, day: number): SaveArtisan {
  const artisan = normalizeArtisan(rawArtisan, day);
  if (artisan.commissionAccepted || artisan.commissionCompleted) return artisan;
  return { ...artisan, commissionAccepted: true, commissionCompleted: false };
}

export interface CommissionTurnInResult {
  ok: boolean;
  reason?: 'not-accepted' | 'already-completed' | 'missing-items' | 'inventory-full';
  reply: string;
  nextArtisan: SaveArtisan;
  nextInventory: InventoryState;
}

/** Atomic commission turn-in: materials removed only together with reward granted. */
export function turnInCommission(
  rawArtisan: SaveArtisan,
  inventory: InventoryState,
  day: number,
): CommissionTurnInResult {
  const artisan = normalizeArtisan(rawArtisan, day);
  const def = getDailyCommission(day);
  const fail = (reason: NonNullable<CommissionTurnInResult['reason']>, reply: string): CommissionTurnInResult => ({
    ok: false, reason, reply, nextArtisan: cloneArtisan(rawArtisan), nextInventory: inventory,
  });
  if (artisan.commissionCompleted) return fail('already-completed', '今天的活已经结了，明天再来看看。');
  if (!artisan.commissionAccepted) return fail('not-accepted', '先接下今天的活，我再收材料。');
  if (countItem(inventory, def.need.itemId) < def.need.count) {
    return fail('missing-items', `材料不够：${def.need.name} ×${def.need.count}。`);
  }
  const removed = removeItem(inventory, def.need.itemId, def.need.count);
  if (!removed.ok) return fail('missing-items', '材料没能取出来，稍后再试。');
  const added = addItem(removed.inventory, def.reward.itemId, def.reward.count);
  if (!added.ok) return fail('inventory-full', '行囊已满，腾出一个空位再交材料吧。');
  return {
    ok: true,
    reply: def.thanks,
    nextArtisan: { ...artisan, commissionAccepted: true, commissionCompleted: true },
    nextInventory: added.inventory,
  };
}

export function onArtisanCrafted(rawArtisan: SaveArtisan): SaveArtisan {
  return rawArtisan.sideStage === 'craft' ? { ...rawArtisan, sideStage: 'travel' } : rawArtisan;
}

export function syncArtisanTravel(rawArtisan: SaveArtisan, wetlandVisited: boolean): SaveArtisan {
  return wetlandVisited && rawArtisan.sideStage === 'travel'
    ? { ...rawArtisan, sideStage: 'return' }
    : rawArtisan;
}

export function acceptArtisanSide(rawArtisan: SaveArtisan): SaveArtisan {
  if (rawArtisan.sideStage !== 'not-started') return rawArtisan;
  return { ...rawArtisan, sideStage: 'craft' };
}

export interface SideTurnInResult {
  ok: boolean;
  reason?: 'not-ready' | 'already-completed' | 'inventory-full';
  reply: string;
  nextArtisan: SaveArtisan;
  nextInventory: InventoryState;
}

/** One-time side quest reward; repeated calls cannot grant rewards again. */
export function turnInArtisanSide(rawArtisan: SaveArtisan, inventory: InventoryState): SideTurnInResult {
  const fail = (reason: NonNullable<SideTurnInResult['reason']>, reply: string): SideTurnInResult => ({
    ok: false, reason, reply, nextArtisan: cloneArtisan(rawArtisan), nextInventory: inventory,
  });
  if (rawArtisan.sideStage === 'completed') return fail('already-completed', '那副旧模已经收进柜里了，谢谢你。');
  if (rawArtisan.sideStage !== 'return') return fail('not-ready', '先把我的话听完、把手上的事做完。');
  const first = addItem(inventory, 'lamp-oil', 1);
  if (!first.ok) return fail('inventory-full', '行囊已满，腾出一个空位再来领工坊的谢礼。');
  const second = addItem(first.inventory, 'healing-potion', 2);
  if (!second.ok) return fail('inventory-full', '行囊已满，腾出空位再来领工坊的谢礼。');
  return {
    ok: true,
    reply: '旧模的纹路对上了，灯漆也调成了。这瓶灯油和两瓶药剂是工坊的谢礼——往后这台子也算有你一半。',
    nextArtisan: { ...rawArtisan, sideStage: 'completed' },
    nextInventory: second.inventory,
  };
}