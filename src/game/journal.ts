import type { SaveFrostveil } from './frostveilData';

/**
 * Phase 11-C: 旅者见闻录 (Traveller's Journal).
 *
 * A lightweight collection of moments the player has actually lived through.
 * Unlock conditions are derived from persisted state (plus a few transient
 * runtime observations such as experiencing a weather event), and unlocks are
 * stored as a whitelisted, deduplicated string list inside the additive
 * `journal` slice of the v6 save. Nothing here changes combat, quests, economy
 * or world facts — it only records what already happened.
 */

export type JournalCategory = 'region' | 'landmark' | 'npc' | 'lore' | 'weather' | 'bond';

export const JOURNAL_CATEGORIES: readonly { id: JournalCategory; label: string; kicker: string }[] = [
  { id: 'region', label: '三域初印象', kicker: 'REALMS' },
  { id: 'landmark', label: '地标与路径', kicker: 'LANDMARKS' },
  { id: 'npc', label: '途中相逢', kicker: 'PEOPLE' },
  { id: 'lore', label: '旧迹与手记', kicker: 'TRACES' },
  { id: 'weather', label: '天候与生态', kicker: 'WEATHER' },
  { id: 'bond', label: '驿使与旅迹', kicker: 'BONDS' },
];

export interface JournalEntryDefinition {
  id: string;
  category: JournalCategory;
  region: '星岚驿' | '沉星渡湿地' | '霜垣盐原' | '三域';
  title: string;
  /** Short evocative traveller's note shown after discovery. */
  body: string;
  /** Non-spoiler hint shown while still undiscovered. */
  lockedHint: string;
}

export const JOURNAL_ENTRIES: readonly JournalEntryDefinition[] = [
  {
    id: 'region-xinglan',
    category: 'region',
    region: '星岚驿',
    title: '驿火未熄',
    body: '暮色把驿道的影子拉得很长。星岚驿的灯一盏一盏亮起来，像有人替晚归的旅人留着门。',
    lockedHint: '驿道上还亮着灯。',
  },
  {
    id: 'region-wetland',
    category: 'region',
    region: '沉星渡湿地',
    title: '水汽漫过石阶',
    body: '从星岚往南，脚下的土渐渐软了。芦苇把风分成许多细小的声音，浅滩里沉着半轮星影。',
    lockedHint: '南边的水声比风更近。',
  },
  {
    id: 'region-frostveil',
    category: 'region',
    region: '霜垣盐原',
    title: '北门之外的白',
    body: '盐壳在脚下发出细碎的响。这里的天比星岚更高、更空，连影子都显得薄了几分。',
    lockedHint: '北门外的风带着盐的味道。',
  },
  {
    id: 'landmark-grove',
    category: 'landmark',
    region: '星岚驿',
    title: '苔金林的光斑',
    body: '树影层层叠叠，金色只从缝隙里漏下来。风一过，整片林子像在低声翻页。',
    lockedHint: '东侧林径深处有一片会发亮的树影。',
  },
  {
    id: 'landmark-pool',
    category: 'landmark',
    region: '星岚驿',
    title: '镜池的倒影',
    body: '池水把天光收得很稳，连远处的残垣都照得清清楚楚。偶尔有涟漪，很快又归于平静。',
    lockedHint: '西侧的池水映着天空。',
  },
  {
    id: 'landmark-camp',
    category: 'landmark',
    region: '星岚驿',
    title: '星风营地的旧旗',
    body: '营火早熄了，破旗还挂在杆上。风从旗角穿过去，像替这里守夜的人叹了口气。',
    lockedHint: '营地里的旗子还在风里。',
  },
  {
    id: 'landmark-ferry',
    category: 'landmark',
    region: '沉星渡湿地',
    title: '古渡口的石阶',
    body: '石阶一直伸进水里，被岁月磨得发亮。可以想见从前这里人来人往，船桨拍着晨雾。',
    lockedHint: '湿地西侧有石阶通向水边。',
  },
  {
    id: 'landmark-tower',
    category: 'landmark',
    region: '沉星渡湿地',
    title: '落星台的残塔',
    body: '塔身缺了一角，却仍固执地立在水泽中央。站在塔下往上看，云走得比别处慢。',
    lockedHint: '湿地深处有一座半塌的塔。',
  },
  {
    id: 'npc-keeper',
    category: 'npc',
    region: '星岚驿',
    title: '守望者岑岚',
    body: '她说话不多，目光却总落在驿火和来往的人身上。星岚驿的安稳，有一半是她守出来的。',
    lockedHint: '驿火旁常有人守着。',
  },
  {
    id: 'npc-artisan',
    category: 'npc',
    region: '星岚驿',
    title: '匠人闻砚',
    body: '工坊里总有金属和松脂的气味。闻砚手边的工具摆得整整齐齐，像他说话一样不慌不忙。',
    lockedHint: '工坊里传来敲打声。',
  },
  {
    id: 'npc-ranger',
    category: 'npc',
    region: '星岚驿',
    title: '巡林人云朔',
    body: '他熟悉林间每一条岔路，也记得哪片浅滩夜里反光。提灯走在前面时，影子比人还稳。',
    lockedHint: '林径上常有人巡行。',
  },
  {
    id: 'lore-ferry-log',
    category: 'lore',
    region: '沉星渡湿地',
    title: '半截航簿',
    body: '纸页被水汽浸得发皱，字迹却还认得出。最后一页只写了半句：雾起时，勿信水面。',
    lockedHint: '古渡口留下了旧人的纸页。',
  },
  {
    id: 'lore-tower-page',
    category: 'lore',
    region: '沉星渡湿地',
    title: '观测塔日志',
    body: '日志里夹着一片干枯的苇叶。记录的人写得很慢，像是在等一个迟迟不来的晴天。',
    lockedHint: '残塔里还有没被水汽带走的记录。',
  },
  {
    id: 'lore-reed-post',
    category: 'lore',
    region: '沉星渡湿地',
    title: '旧灯柱刻字',
    body: '灯柱上的刻痕很浅，被风和水磨过许多年。添上一盏灯，字迹忽然就清楚了。',
    lockedHint: '苇道旁立着一根旧灯柱。',
  },
  {
    id: 'frostveil-basin',
    category: 'landmark',
    region: '霜垣盐原',
    title: '盐镜的刻度',
    body: '盐壳上留着一圈圈旧刻痕，像有人曾在这里丈量天空。低头看时，云影正好落在刻度中央。',
    lockedHint: '盐镜盆地边缘有旧刻度。',
  },
  {
    id: 'frostveil-ridge',
    category: 'landmark',
    region: '霜垣盐原',
    title: '听风石',
    body: '石头被风削出许多孔洞，风穿过时像有人在低低地吹哨。站在这里，能望见很远的白。',
    lockedHint: '盐原高处立着一块被风磨过的石头。',
  },
  {
    id: 'frostveil-observatory',
    category: 'landmark',
    region: '霜垣盐原',
    title: '旧观星台重新亮起',
    body: '星晷缓缓转过一个刻度，石环上的光沿着刻纹走了一圈。有些东西并没有被遗弃，只是在等人回来。',
    lockedHint: '旧观星台在等一次校准。',
  },
  {
    id: 'frostveil-archive',
    category: 'lore',
    region: '霜垣盐原',
    title: '盐封旧匣里的旧影',
    body: '匣中提到的都是些安静的小事：谁在盐镜前核对刻度，谁把半块干粮留在手记台下。旧观测的日子，原来也是人过的。',
    lockedHint: '盐盆地的旧匣还没有合上它的故事。',
  },
  {
    id: 'weather-coldwind',
    category: 'weather',
    region: '霜垣盐原',
    title: '风寒过境',
    body: '风忽然紧起来，细小的冰晶贴着地面跑。盐原一下子安静了，只剩风声和脚下盐壳的轻响。',
    lockedHint: '盐原的风并非总是同一种脾气。',
  },
  {
    id: 'weather-saltdust',
    category: 'weather',
    region: '霜垣盐原',
    title: '盐尘起时',
    body: '远处的白雾慢慢升起来，把地平线抹得更淡。盐尘不凶，只是让世界看起来远了一点。',
    lockedHint: '起风的日子里，盐原会换一种颜色。',
  },
  {
    id: 'weather-wetland-night',
    category: 'weather',
    region: '沉星渡湿地',
    title: '夜色里的萤火',
    body: '天黑以后，芦苇荡里浮起一点一点微光。它们不急着飞远，只在水汽间忽明忽暗。',
    lockedHint: '入夜后的湿地，芦苇间藏着光。',
  },
  {
    id: 'bond-twin-winds',
    category: 'bond',
    region: '三域',
    title: '风过两域',
    body: '云朔说，南边的苇风和北边的盐风，原本吹的是同一片天。走完这一趟，才觉得这话不假。',
    lockedHint: '巡林人挂心着南北两处的风。',
  },
  {
    id: 'bond-ferry-salt',
    category: 'bond',
    region: '三域',
    title: '渡口的盐与砂',
    body: '沉星砂带着水汽，霜盐晶带着冷意。两样东西在工坊台面上搁在一处，像把两片天摆进了同一间屋。',
    lockedHint: '工坊需要一样南边的材料与一样北边的材料。',
  },
  {
    id: 'bond-north-road-ledger',
    category: 'bond',
    region: '三域',
    title: '北行见闻已回驿',
    body: '岑岚听完旧观星台的事，只点了点头，把驿火拨旺了一些。“路没断就好。”',
    lockedHint: '守望者想知道北边的路是否还通着。',
  },
];

export const JOURNAL_IDS: readonly string[] = JOURNAL_ENTRIES.map((entry) => entry.id);
export const JOURNAL_ENTRY_MAP: ReadonlyMap<string, JournalEntryDefinition> = new Map(
  JOURNAL_ENTRIES.map((entry) => [entry.id, entry]),
);
export const JOURNAL_ID_SET: ReadonlySet<string> = new Set(JOURNAL_IDS);

export interface SaveJournal {
  /** Whitelisted, deduplicated journal entry ids that have been unlocked. */
  unlocked: string[];
  /** Newly unlocked entries the player has not yet opened in the journal. */
  unread: string[];
}

export function createInitialJournal(): SaveJournal {
  return { unlocked: [], unread: [] };
}

export function cloneJournal(journal: SaveJournal): SaveJournal {
  return { unlocked: [...journal.unlocked], unread: [...journal.unread] };
}

function sanitizeIdList(value: unknown, allowed: ReadonlySet<string>, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const raw of value) {
    if (typeof raw === 'string' && allowed.has(raw) && !result.includes(raw)) {
      result.push(raw);
      if (result.length >= limit) break;
    }
  }
  return result;
}

export function sanitizeJournal(value: unknown): SaveJournal {
  if (!value || typeof value !== 'object') return createInitialJournal();
  const raw = value as Record<string, unknown>;
  const unlocked = sanitizeIdList(raw.unlocked, JOURNAL_ID_SET, JOURNAL_IDS.length);
  const unlockedSet = new Set(unlocked);
  const unread = sanitizeIdList(raw.unread, unlockedSet, JOURNAL_IDS.length);
  return { unlocked, unread };
}

export interface JournalDeriveInput {
  wetland: { visited: boolean; loreRead: readonly string[] };
  frostveil: SaveFrostveil;
  npcsTalked: Readonly<Record<string, number>>;
  claimedEvents: readonly string[];
  crossRegionCompleted: readonly string[];
  runtime?: {
    wetlandNight?: boolean;
    frostveilWeatherSeen?: readonly string[];
    frostveilArrived?: boolean;
  };
}

/**
 * Pure derivation of which entries the current state has earned. Called on a
 * low-frequency budget and immediately after load; combined with
 * `updateJournal` this is idempotent and works for old saves without extra
 * bookkeeping.
 */
export function deriveJournalUnlocks(input: JournalDeriveInput): string[] {
  const ids = new Set<string>();
  const hasClaimed = (eventId: string): boolean => input.claimedEvents.includes(eventId);
  const lore = new Set(input.wetland.loreRead);
  const weatherSeen = new Set(input.runtime?.frostveilWeatherSeen ?? []);
  const bonds = new Set(input.crossRegionCompleted);

  ids.add('region-xinglan');
  if (input.wetland.visited) ids.add('region-wetland');
  if (input.frostveil.visited || input.runtime?.frostveilArrived) ids.add('region-frostveil');

  if (hasClaimed('landmark:grove')) ids.add('landmark-grove');
  if (hasClaimed('landmark:pool')) ids.add('landmark-pool');
  if (hasClaimed('landmark:camp')) ids.add('landmark-camp');
  if (hasClaimed('landmark:ancient-ferry')) ids.add('landmark-ferry');
  if (hasClaimed('landmark:lost-tower')) ids.add('landmark-tower');

  if ((input.npcsTalked.keeper ?? 0) > 0) ids.add('npc-keeper');
  if ((input.npcsTalked.artisan ?? 0) > 0) ids.add('npc-artisan');
  if ((input.npcsTalked.ranger ?? 0) > 0) ids.add('npc-ranger');

  if (lore.has('lore-ferry-log')) ids.add('lore-ferry-log');
  if (lore.has('lore-tower-page')) ids.add('lore-tower-page');
  if (lore.has('lore-reed-post')) ids.add('lore-reed-post');

  if (input.frostveil.basinClue) ids.add('frostveil-basin');
  if (input.frostveil.ridgeClue) ids.add('frostveil-ridge');
  if (
    input.frostveil.observatoryLit ||
    input.frostveil.rewardClaimed ||
    input.frostveil.mirrorSolved
  ) {
    ids.add('frostveil-observatory');
  }
  if (input.frostveil.saltArchiveStage >= 4) ids.add('frostveil-archive');

  if (weatherSeen.has('cold-wind')) ids.add('weather-coldwind');
  if (weatherSeen.has('salt-dust')) ids.add('weather-saltdust');
  if (input.runtime?.wetlandNight) ids.add('weather-wetland-night');

  if (bonds.has('twin-winds')) ids.add('bond-twin-winds');
  if (bonds.has('ferry-salt')) ids.add('bond-ferry-salt');
  if (bonds.has('north-road-ledger')) ids.add('bond-north-road-ledger');

  return JOURNAL_IDS.filter((id) => ids.has(id));
}

export interface JournalUpdateResult {
  journal: SaveJournal;
  unlockedNow: string[];
}

/** Idempotently merges derived ids into the persisted journal. */
export function updateJournal(journal: SaveJournal, derivedIds: readonly string[]): JournalUpdateResult {
  const current = sanitizeJournal(journal);
  const known = new Set(current.unlocked);
  const unlockedNow: string[] = [];
  for (const id of derivedIds) {
    if (!JOURNAL_ID_SET.has(id) || known.has(id)) continue;
    known.add(id);
    current.unlocked.push(id);
    if (!current.unread.includes(id)) current.unread.push(id);
    unlockedNow.push(id);
  }
  return { journal: current, unlockedNow };
}

export function markJournalUnread(journal: SaveJournal, unreadIds: readonly string[]): SaveJournal {
  const next = cloneJournal(sanitizeJournal(journal));
  const set = new Set(next.unlocked);
  if (unreadIds.length === 0) return { unlocked: next.unlocked, unread: [] };
  const unread = new Set(next.unread);
  for (const id of unreadIds) if (set.has(id)) unread.add(id);
  return { unlocked: next.unlocked, unread: [...unread] };
}

export function markJournalRead(journal: SaveJournal, id: string): SaveJournal {
  const next = cloneJournal(sanitizeJournal(journal));
  next.unread = next.unread.filter((entry) => entry !== id);
  return next;
}

export interface JournalEntryView {
  id: string;
  category: JournalCategory;
  region: string;
  title: string;
  body: string;
  lockedHint: string;
  unlocked: boolean;
  unread: boolean;
}

export interface JournalView {
  entries: JournalEntryView[];
  unlockedCount: number;
  totalCount: number;
  unreadCount: number;
}

/** Builds the read-only view model consumed by the journal UI. */
export function getJournalView(journal: SaveJournal): JournalView {
  const safe = sanitizeJournal(journal);
  const unlocked = new Set(safe.unlocked);
  const unread = new Set(safe.unread);
  return {
    entries: JOURNAL_ENTRIES.map((entry) => ({
      id: entry.id,
      category: entry.category,
      region: entry.region,
      title: unlocked.has(entry.id) ? entry.title : '尚未记录',
      body: unlocked.has(entry.id) ? entry.body : '',
      lockedHint: entry.lockedHint,
      unlocked: unlocked.has(entry.id),
      unread: unread.has(entry.id),
    })),
    unlockedCount: safe.unlocked.length,
    totalCount: JOURNAL_ENTRIES.length,
    unreadCount: safe.unread.length,
  };
}

/** Formats the toast title for a newly unlocked entry. */
export function journalToastTitle(id: string): string {
  return `见闻录 · ${JOURNAL_ENTRY_MAP.get(id)?.title ?? '新记录'}`;
}