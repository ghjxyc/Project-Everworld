import type { AttributeKey, AttributeModifier } from '../core/combat';

export type ItemCategory = 'material' | 'consumable' | 'equipment';
export type ItemIconId = 'herb' | 'wood' | 'ore' | 'potion' | 'oil' | 'charm' | 'blade' | 'crystal';
export type EquipmentSlot = 'weapon' | 'charm';

export const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = ['weapon', 'charm'];

export const EQUIPMENT_SLOT_LABELS: Record<EquipmentSlot, { name: string; english: string; emptyHint: string }> = {
  weapon: { name: '武器栏', english: 'WEAPON', emptyHint: '从行囊中选择武器并装备' },
  charm: { name: '护符栏', english: 'CHARM', emptyHint: '从行囊中选择护符并装备' },
};

/**
 * Deterministic affix table (Phase 03-D). Every affix is a fixed, testable
 * stat bonus attached to an item definition — no random rolling or reforge.
 */
export interface AffixDefinition {
  id: string;
  name: string;
  stat: AttributeKey;
  value: number;
}

export const AFFIX_DEFINITIONS = {
  keen: { id: 'keen', name: '锋锐', stat: 'attack', value: 2 },
  vital: { id: 'vital', name: '生息', stat: 'maxHp', value: 6 },
  warding: { id: 'warding', name: '守御', stat: 'defense', value: 1 },
  steadfast: { id: 'steadfast', name: '沉稳', stat: 'maxStamina', value: 6 },
  swift: { id: 'swift', name: '轻灵', stat: 'moveSpeed', value: 0.08 },
} as const satisfies Record<string, AffixDefinition>;

export type AffixId = keyof typeof AFFIX_DEFINITIONS;

export const STAT_LABELS: Record<AttributeKey, { name: string; percent?: boolean }> = {
  maxHp: { name: '生命上限' },
  maxStamina: { name: '体力上限' },
  attack: { name: '攻击' },
  defense: { name: '防御' },
  critChance: { name: '暴击率', percent: true },
  critMultiplier: { name: '暴击伤害' },
  moveSpeed: { name: '移动速度' },
  attackSpeed: { name: '攻击速度' },
};

export function formatModifierValue(stat: AttributeKey, value: number): string {
  const sign = value >= 0 ? '+' : '';
  if (STAT_LABELS[stat].percent) return `${sign}${Math.round(value * 100)}%`;
  const rounded = Math.round(value * 100) / 100;
  return `${sign}${rounded}`;
}

export function describeModifiers(modifiers: readonly AttributeModifier[]): string {
  const totals = new Map<AttributeKey, number>();
  for (const modifier of modifiers) {
    if (modifier.mode !== 'flat') continue;
    totals.set(modifier.stat, (totals.get(modifier.stat) ?? 0) + modifier.value);
  }
  return [...totals.entries()]
    .filter(([, value]) => Math.round(value * 100) !== 0)
    .map(([stat, value]) => `${STAT_LABELS[stat].name} ${formatModifierValue(stat, value)}`)
    .join(' · ');
}

export interface ItemUseEffect {
  kind: 'heal' | 'lantern-oil' | 'tonic';
  amount?: number;
  /** Optional stamina restored by `tonic` items. */
  stamina?: number;
  durationMs?: number;
}

export interface ItemDefinition {
  id: string;
  name: string;
  description: string;
  icon: ItemIconId;
  category: ItemCategory;
  /** Maximum count per inventory slot. */
  stackLimit: number;
  usable: boolean;
  equippable: boolean;
  craftable: boolean;
  /** Default quantity shown as the base yield when gathered or crafted. */
  baseQuantity: number;
  useEffect?: ItemUseEffect;
  equipSlot?: EquipmentSlot;
  /** Innate item modifiers; total equipment modifiers = baseModifiers + affix modifiers. */
  baseModifiers?: AttributeModifier[];
  /** Deterministic affix IDs from AFFIX_DEFINITIONS. */
  affixIds?: AffixId[];
  /** Global unique equipment: at most one copy across backpack + equipment slots. */
  unique?: boolean;
  /** Human-readable summary of total stats; verified against modifiers in unit tests. */
  statsLabel?: string;
}

export interface RecipeIngredient {
  itemId: string;
  count: number;
}

export interface RecipeDefinition {
  id: string;
  name: string;
  description: string;
  ingredients: RecipeIngredient[];
  output: { itemId: string; count: number };
  /** Short feedback line shown while the craft completes. */
  craftTimeMs: number;
  /** Recipe unlock condition. All recipes are available at the waystation workbench. */
  requiresStation: 'workbench';
  /** Optional proficiency requirement; omitted means unlocked from the start. */
  unlock?: { track: 'life'; level: number };
}

export const MAX_EQUIPMENT_UPGRADE_LEVEL = 3;

export interface EquipmentUpgradeRule {
  /** Target level reached by this transaction (1..3). */
  level: number;
  ingredients: RecipeIngredient[];
  durationMs: number;
}

/** Per-level cumulative attribute bonuses (index = level - 1); never changes affixes. */
export const EQUIPMENT_UPGRADE_BONUSES: Record<EquipmentSlot, readonly Partial<Record<AttributeKey, number>>[]> = {
  weapon: [
    { attack: 1 },
    { attack: 2 },
    { attack: 3 },
  ],
  charm: [
    { defense: 1 },
    { defense: 1, maxHp: 4 },
    { defense: 3, maxHp: 4, maxStamina: 6 },
  ],
};

export const EQUIPMENT_UPGRADE_RULES: readonly EquipmentUpgradeRule[] = [
  {
    level: 1,
    ingredients: [
      { itemId: 'star-ore', count: 1 },
      { itemId: 'sunken-sand', count: 1 },
    ],
    durationMs: 620,
  },
  {
    level: 2,
    ingredients: [
      { itemId: 'star-ore', count: 2 },
      { itemId: 'sunken-sand', count: 2 },
    ],
    durationMs: 820,
  },
  {
    level: 3,
    ingredients: [
      { itemId: 'star-ore', count: 3 },
      { itemId: 'sunken-sand', count: 3 },
      { itemId: 'lamp-oil', count: 1 },
    ],
    durationMs: 1100,
  },
];

export type EquipmentUpgradeMap = Readonly<Record<string, number>>;

/** Stable equipment-type key for upgrade records; independent of any per-copy instance ID. */
export function getEquipmentTypeId(itemId: string): string | null {
  const def = ITEM_INDEX.get(itemId);
  if (!def || !def.equippable || !def.equipSlot) return null;
  return `type:${def.id}`;
}

export function clampEquipmentUpgradeLevel(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_EQUIPMENT_UPGRADE_LEVEL, Math.floor(value)));
}

export function getEquipmentUpgradeLevel(upgrades: EquipmentUpgradeMap | undefined, itemId: string): number {
  const typeId = getEquipmentTypeId(itemId);
  if (!typeId || !upgrades) return 0;
  return clampEquipmentUpgradeLevel(upgrades[typeId]);
}

export function getEquipmentUpgradeRule(currentLevel: number): EquipmentUpgradeRule | null {
  if (currentLevel < 0 || currentLevel >= MAX_EQUIPMENT_UPGRADE_LEVEL) return null;
  return EQUIPMENT_UPGRADE_RULES.find((rule) => rule.level === Math.floor(currentLevel) + 1) ?? null;
}

export function getEquipmentUpgradeModifiers(itemId: string, level: number): AttributeModifier[] {
  const def = ITEM_INDEX.get(itemId);
  const safeLevel = clampEquipmentUpgradeLevel(level);
  if (!def || !def.equipSlot || safeLevel <= 0) return [];
  const bonuses = EQUIPMENT_UPGRADE_BONUSES[def.equipSlot][safeLevel - 1];
  if (!bonuses) return [];
  return (Object.entries(bonuses) as Array<[AttributeKey, number | undefined]>)
    .filter((entry): entry is [AttributeKey, number] => entry[1] !== undefined && entry[1] !== 0)
    .map(([stat, value]) => ({
      id: `${def.id}-upgrade-${stat}`,
      stat,
      mode: 'flat' as const,
      value,
    }));
}

/** Base + affix + upgrade modifiers for one equipment type at `level`. */
export function getEquipmentTotalModifiers(itemId: string, level: number): AttributeModifier[] {
  const def = ITEM_INDEX.get(itemId);
  if (!def || !def.equippable) return [];
  return [...getItemModifiers(def), ...getEquipmentUpgradeModifiers(itemId, level)];
}

export function describeEquipmentStats(itemId: string, level: number): string {
  const modifiers = getEquipmentTotalModifiers(itemId, level);
  const text = describeModifiers(modifiers);
  return text ? `装备：${text}` : '无属性变化';
}

export function isRecipeUnlocked(recipe: RecipeDefinition, lifeLevel: number): boolean {
  if (!recipe.unlock) return true;
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(lifeLevel) ? lifeLevel : 1));
  return safeLevel >= recipe.unlock.level;
}

export const ITEM_DEFINITIONS: readonly ItemDefinition[] = [
  {
    id: 'starlight-grass',
    name: '星辉草',
    description: '暮色里泛着微光的药草，叶脉像细小的星图。是药剂与灯油的基础材料。',
    icon: 'herb',
    category: 'material',
    stackLimit: 20,
    usable: false,
    equippable: false,
    craftable: false,
    baseQuantity: 2,
  },
  {
    id: 'frostwood',
    name: '沉霜木',
    description: '质地致密、带着冷香的木料，断面有银白色年轮。常用于制作护符、武器柄与灯油。',
    icon: 'wood',
    category: 'material',
    stackLimit: 20,
    usable: false,
    equippable: false,
    craftable: false,
    baseQuantity: 2,
  },
  {
    id: 'star-ore',
    name: '星铁矿石',
    description: '嵌有星辉晶脉的深色矿石，敲开后会露出淡青色的微光。',
    icon: 'ore',
    category: 'material',
    stackLimit: 20,
    usable: false,
    equippable: false,
    craftable: false,
    baseQuantity: 2,
  },
  {
    id: 'sunken-sand',
    name: '沉星砂',
    description: '沉星渡浅滩特有的细砂，暗处泛着极淡的青光。用于工坊强化与后续的特殊配方。',
    icon: 'ore',
    category: 'material',
    stackLimit: 20,
    usable: false,
    equippable: false,
    craftable: false,
    baseQuantity: 1,
  },
  {
    id: 'healing-potion',
    name: '基础恢复药剂',
    description: '星辉草与星铁催化的清苦药剂。饮用后立刻恢复 45 点生命。',
    icon: 'potion',
    category: 'consumable',
    stackLimit: 5,
    usable: true,
    equippable: false,
    craftable: true,
    baseQuantity: 1,
    useEffect: { kind: 'heal', amount: 45 },
    statsLabel: '使用：恢复 45 点生命',
  },
  {
    id: 'lamp-oil',
    name: '灯油',
    description: '星辉草与沉霜木提炼的澄澈灯油。添入腰间提灯后，照明范围与亮度显著增强。',
    icon: 'oil',
    category: 'consumable',
    stackLimit: 5,
    usable: true,
    equippable: false,
    craftable: true,
    baseQuantity: 1,
    useEffect: { kind: 'lantern-oil', durationMs: 90_000 },
    statsLabel: '使用：提灯强化 90 秒',
  },
  {
    id: 'ward-charm',
    name: '基础护符',
    description: '以沉霜木为骨、星铁为环的手制护符，刻着最朴素的守御星纹。佩戴后防御 +3，生命上限 +10。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: true,
    baseQuantity: 1,
    equipSlot: 'charm',
    baseModifiers: [
      { id: 'ward-charm-defense', stat: 'defense', mode: 'flat', value: 2 },
      { id: 'ward-charm-hp', stat: 'maxHp', mode: 'flat', value: 4 },
    ],
    affixIds: ['warding', 'vital'],
    statsLabel: '装备：防御 +3 · 生命上限 +10',
  },
  {
    id: 'frost-charm',
    name: '霜纹护符',
    description: '以沉霜木芯与星铁双层箍成，纹路像初霜沿叶脉铺开。防御 +3，生命上限 +14，体力上限 +6。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: true,
    baseQuantity: 1,
    equipSlot: 'charm',
    baseModifiers: [
      { id: 'frost-charm-defense', stat: 'defense', mode: 'flat', value: 2 },
      { id: 'frost-charm-hp', stat: 'maxHp', mode: 'flat', value: 8 },
    ],
    affixIds: ['warding', 'vital', 'steadfast'],
    statsLabel: '装备：防御 +3 · 生命上限 +14 · 体力上限 +6',
  },
  {
    id: 'ferry-charm',
    name: '渡灯坠',
    description: '古渡口守灯人的铜坠，灯芯早熄，铜面仍温。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: true,
    baseQuantity: 1,
    equipSlot: 'charm',
    unique: true,
    baseModifiers: [
      { id: 'ferry-charm-defense', stat: 'defense', mode: 'flat', value: 1 },
      { id: 'ferry-charm-stamina', stat: 'maxStamina', mode: 'flat', value: 8 },
    ],
    affixIds: ['steadfast', 'swift'],
    statsLabel: '装备：防御 +1 · 体力上限 +14 · 移动速度 +0.08',
  },
  {
    id: 'starlight-blade',
    name: '星辉短剑',
    description: '工坊里打出的第一把趁手短剑，星铁刃口在暮色中泛着淡青微光。攻击 +5。',
    icon: 'blade',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: true,
    baseQuantity: 1,
    equipSlot: 'weapon',
    baseModifiers: [{ id: 'starlight-blade-attack', stat: 'attack', mode: 'flat', value: 3 }],
    affixIds: ['keen'],
    statsLabel: '装备：攻击 +5',
  },
  {
    id: 'gale-blade',
    name: '逐风长剑',
    description: '剑身更轻薄，刃脊留有灯油回火后的细纹，挥动时几乎没有滞涩感。攻击 +7，移动速度 +0.08。',
    icon: 'blade',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: true,
    baseQuantity: 1,
    equipSlot: 'weapon',
    baseModifiers: [{ id: 'gale-blade-attack', stat: 'attack', mode: 'flat', value: 5 }],
    affixIds: ['keen', 'swift'],
    statsLabel: '装备：攻击 +7 · 移动速度 +0.08',
  },
  {
    id: 'grove-pin',
    name: '林径风针',
    description: '击败星岚精英「林径狩影」后拾得的旧校准针，针身仍带着林间风声。轻巧，适合长途探索。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'charm',
    unique: true,
    baseModifiers: [
      { id: 'grove-pin-stamina', stat: 'maxStamina', mode: 'flat', value: 2 },
      { id: 'grove-pin-speed', stat: 'moveSpeed', mode: 'flat', value: 0.04 },
    ],
    affixIds: ['steadfast', 'swift'],
    statsLabel: '装备：体力上限 +8 · 移动速度 +0.12',
  },
  {
    id: 'mire-braid-charm',
    name: '苇影织护',
    description: '以湿地芦苇筋与旧舟钉编成的护符，浸过潮气也不腐。佩戴后更能承受正面冲击。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'charm',
    unique: true,
    baseModifiers: [
      { id: 'mire-braid-defense', stat: 'defense', mode: 'flat', value: 2 },
      { id: 'mire-braid-hp', stat: 'maxHp', mode: 'flat', value: 2 },
    ],
    affixIds: ['warding', 'vital', 'steadfast'],
    statsLabel: '装备：防御 +3 · 生命上限 +8 · 体力上限 +6',
  },
  {
    id: 'frost-ward-charm',
    name: '听风残甲',
    description: '听风残卫留下的甲片，边缘仍刻着旧观星台的风蚀刻度。沉稳厚重，适合防守反击。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'charm',
    unique: true,
    baseModifiers: [
      { id: 'frost-ward-defense', stat: 'defense', mode: 'flat', value: 3 },
      { id: 'frost-ward-stamina', stat: 'maxStamina', mode: 'flat', value: 4 },
    ],
    affixIds: ['warding', 'steadfast'],
    statsLabel: '装备：防御 +4 · 体力上限 +10',
  },
  {
    id: 'tide-cutlass',
    name: '潮纹短刃',
    description: '以潮门残铁与芦筋缠柄铸成的短刃，刃脊有细密潮纹。攻击力高于星辉短剑，余力更耐久战。',
    icon: 'blade',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'weapon',
    unique: true,
    baseModifiers: [{ id: 'tide-cutlass-attack', stat: 'attack', mode: 'flat', value: 6 }],
    affixIds: ['keen', 'steadfast'],
    statsLabel: '装备：攻击 +8 · 体力上限 +6',
  },
  {
    id: 'froststeel-blade',
    name: '霜镜长剑',
    description: '霜镜司辰碎落后的镜钢重锻而成，剑身映出盐原晨光。攻击更高，也更轻捷，适合游走与追打。',
    icon: 'blade',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'weapon',
    unique: true,
    baseModifiers: [{ id: 'froststeel-blade-attack', stat: 'attack', mode: 'flat', value: 7 }],
    affixIds: ['keen', 'swift'],
    statsLabel: '装备：攻击 +9 · 移动速度 +0.08',
  },
  {
    id: 'dawnbreak-charm',
    name: '破晓星坠',
    description: '守夜试炼通过后星门环心落下的光屑，凝成温暖而不灼手的星坠。攻防、生命与体力均有提升，是三域同灯的见证。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'charm',
    unique: true,
    baseModifiers: [
      { id: 'dawnbreak-defense', stat: 'defense', mode: 'flat', value: 2 },
      { id: 'dawnbreak-hp', stat: 'maxHp', mode: 'flat', value: 4 },
      { id: 'dawnbreak-stamina', stat: 'maxStamina', mode: 'flat', value: 4 },
      { id: 'dawnbreak-attack', stat: 'attack', mode: 'flat', value: 1 },
    ],
    affixIds: ['warding', 'vital', 'steadfast', 'keen'],
    statsLabel: '装备：防御 +3 · 生命上限 +10 · 体力上限 +10 · 攻击 +3',
  },
  {
    id: 'frost-salt',
    name: '霜垣盐晶',
    description: '霜垣盐原盐镜盆地与听风脊下析出的晶盐，棱面带着冷白微光。可用于工坊强化与后续配方。',
    icon: 'crystal',
    category: 'material',
    stackLimit: 20,
    usable: false,
    equippable: false,
    craftable: false,
    baseQuantity: 1,
  },
  {
    id: 'stargazer-lens',
    name: '观星残镜',
    description: '旧观星台星晷校准后落下的星纹镜片，边缘刻着未竟的观测刻度。佩戴后防御 +3，体力上限 +14。',
    icon: 'crystal',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: false,
    baseQuantity: 1,
    equipSlot: 'charm',
    unique: true,
    baseModifiers: [
      { id: 'stargazer-lens-defense', stat: 'defense', mode: 'flat', value: 2 },
      { id: 'stargazer-lens-stamina', stat: 'maxStamina', mode: 'flat', value: 8 },
    ],
    affixIds: ['warding', 'steadfast'],
    statsLabel: '装备：防御 +3 · 体力上限 +14',
  },
  {
    id: 'frost-salt-tonic',
    name: '霜盐醒神饮',
    description: '将一小撮霜垣盐晶化入星辉草煎液，入口先凉后辛，能迅速提神。使用后恢复生命 +14、体力 +32。',
    icon: 'potion',
    category: 'consumable',
    stackLimit: 5,
    usable: true,
    equippable: false,
    craftable: true,
    baseQuantity: 1,
    useEffect: { kind: 'tonic', amount: 14, stamina: 32 },
    statsLabel: '使用：生命 +14 · 体力 +32',
  },
  {
    id: 'frost-salt-charm',
    name: '霜晶护符',
    description: '以霜垣盐晶包裹星铁环，再用灯油封住棱面。盐晶在寒风中保持清亮，让佩戴者更能稳住呼吸。',
    icon: 'charm',
    category: 'equipment',
    stackLimit: 1,
    usable: false,
    equippable: true,
    craftable: true,
    baseQuantity: 1,
    equipSlot: 'charm',
    baseModifiers: [
      { id: 'frost-salt-charm-defense', stat: 'defense', mode: 'flat', value: 2 },
      { id: 'frost-salt-charm-stamina', stat: 'maxStamina', mode: 'flat', value: 6 },
    ],
    affixIds: ['warding', 'steadfast'],
    statsLabel: '装备：防御 +3 · 体力上限 +12',
  },
] as const;

export const RECIPE_DEFINITIONS: readonly RecipeDefinition[] = [
  {
    id: 'recipe-healing-potion',
    name: '基础恢复药剂',
    description: '把星辉草与星铁矿石研磨、熬煮成一小瓶清苦药液。',
    ingredients: [
      { itemId: 'starlight-grass', count: 2 },
      { itemId: 'star-ore', count: 1 },
    ],
    output: { itemId: 'healing-potion', count: 1 },
    craftTimeMs: 520,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-lamp-oil',
    name: '灯油',
    description: '将星辉草与沉霜木压榨提炼，得到能长久燃烧的灯油。',
    ingredients: [
      { itemId: 'starlight-grass', count: 2 },
      { itemId: 'frostwood', count: 1 },
    ],
    output: { itemId: 'lamp-oil', count: 1 },
    craftTimeMs: 480,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-ward-charm',
    name: '基础护符',
    description: '需要灯油浸润星铁环、以沉霜木作骨，是当前工坊最精细的手艺。',
    ingredients: [
      { itemId: 'star-ore', count: 2 },
      { itemId: 'frostwood', count: 2 },
      { itemId: 'lamp-oil', count: 1 },
    ],
    output: { itemId: 'ward-charm', count: 1 },
    craftTimeMs: 700,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-frost-charm',
    name: '霜纹护符',
    description: '在基础护符的工艺上多缠一圈霜纹木芯，更耐久也更沉静。',
    ingredients: [
      { itemId: 'frostwood', count: 3 },
      { itemId: 'star-ore', count: 1 },
    ],
    output: { itemId: 'frost-charm', count: 1 },
    craftTimeMs: 640,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-ferry-charm',
    name: '渡灯坠',
    description: '以沉星砂温养旧铜、灯油续过残芯，再嵌一圈星铁。生活熟练度 Lv.10 解锁。',
    ingredients: [
      { itemId: 'sunken-sand', count: 3 },
      { itemId: 'lamp-oil', count: 1 },
      { itemId: 'star-ore', count: 2 },
    ],
    output: { itemId: 'ferry-charm', count: 1 },
    craftTimeMs: 780,
    requiresStation: 'workbench',
    unlock: { track: 'life', level: 10 },
  },
  {
    id: 'recipe-starlight-blade',
    name: '星辉短剑',
    description: '把星铁矿石在炭炉上反复折叠锻打，配上一截沉霜木柄。',
    ingredients: [
      { itemId: 'star-ore', count: 2 },
      { itemId: 'frostwood', count: 1 },
    ],
    output: { itemId: 'starlight-blade', count: 1 },
    craftTimeMs: 760,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-gale-blade',
    name: '逐风长剑',
    description: '在短剑的锻法上延展剑身，再用灯油回火收刃，是工坊目前最费工的兵器。',
    ingredients: [
      { itemId: 'star-ore', count: 3 },
      { itemId: 'frostwood', count: 2 },
      { itemId: 'lamp-oil', count: 1 },
    ],
    output: { itemId: 'gale-blade', count: 1 },
    craftTimeMs: 920,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-frost-salt-tonic',
    name: '霜盐醒神饮',
    description: '霜垣盐晶在星辉草煎液里化开，冷冽的咸味压住草药的苦，是盐原上恢复体力的常备饮剂。',
    ingredients: [
      { itemId: 'frost-salt', count: 1 },
      { itemId: 'starlight-grass', count: 2 },
    ],
    output: { itemId: 'frost-salt-tonic', count: 1 },
    craftTimeMs: 680,
    requiresStation: 'workbench',
  },
  {
    id: 'recipe-frost-salt-charm',
    name: '霜晶护符',
    description: '把霜垣盐晶嵌进星铁护符的环槽，以灯油浸润封边，是盐原观测者教给工坊的新手艺。',
    ingredients: [
      { itemId: 'frost-salt', count: 2 },
      { itemId: 'star-ore', count: 1 },
      { itemId: 'lamp-oil', count: 1 },
    ],
    output: { itemId: 'frost-salt-charm', count: 1 },
    craftTimeMs: 860,
    requiresStation: 'workbench',
  },
] as const;

const ITEM_INDEX = new Map<string, ItemDefinition>(ITEM_DEFINITIONS.map((definition) => [definition.id, definition]));
const RECIPE_INDEX = new Map<string, RecipeDefinition>(RECIPE_DEFINITIONS.map((definition) => [definition.id, definition]));

export function getItemDefinition(itemId: string): ItemDefinition | undefined {
  return ITEM_INDEX.get(itemId);
}

export function getRecipeDefinition(recipeId: string): RecipeDefinition | undefined {
  return RECIPE_INDEX.get(recipeId);
}

export function getItemStackLimit(itemId: string): number {
  return ITEM_INDEX.get(itemId)?.stackLimit ?? 0;
}

export function getItemName(itemId: string): string {
  return ITEM_INDEX.get(itemId)?.name ?? itemId;
}

export function getItemAffixes(def: ItemDefinition): AffixDefinition[] {
  if (!def.affixIds) return [];
  const result: AffixDefinition[] = [];
  for (const affixId of def.affixIds) {
    const affix: AffixDefinition | undefined = AFFIX_DEFINITIONS[affixId];
    if (affix) result.push(affix);
  }
  return result;
}

/** Total flat modifiers of an item: base modifiers plus deterministic affixes. */
export function getItemModifiers(def: ItemDefinition): AttributeModifier[] {
  const result: AttributeModifier[] = [];
  if (def.baseModifiers) result.push(...def.baseModifiers.map((modifier) => ({ ...modifier })));
  for (const affix of getItemAffixes(def)) {
    result.push({
      id: `${def.id}-affix-${affix.id}`,
      stat: affix.stat,
      mode: 'flat',
      value: affix.value,
    });
  }
  return result;
}

export function getItemModifiersById(itemId: string): AttributeModifier[] {
  const def = ITEM_INDEX.get(itemId);
  return def ? getItemModifiers(def) : [];
}

export function isEquippableItem(itemId: string, slot: EquipmentSlot): boolean {
  const def = ITEM_INDEX.get(itemId);
  return Boolean(def && def.equippable && def.equipSlot === slot);
}

/**
 * Aggregates modifiers of every equipped slot. Accepts partial equipment
 * records so callers/tests that only track a single slot stay valid.
 */
export function getEquipmentModifiers(
  equipment: Readonly<Partial<Record<EquipmentSlot, string | null>>>,
  upgrades?: EquipmentUpgradeMap,
): AttributeModifier[] {
  const result: AttributeModifier[] = [];
  for (const slot of EQUIPMENT_SLOTS) {
    const itemId = equipment[slot];
    if (!itemId) continue;
    const def = ITEM_INDEX.get(itemId);
    if (def?.equippable && def.equipSlot === slot) {
      result.push(...getItemModifiers(def));
      if (upgrades) {
        result.push(...getEquipmentUpgradeModifiers(def.id, getEquipmentUpgradeLevel(upgrades, def.id)));
      }
    }
  }
  return result;
}

export interface EquipmentComparison {
  /** equipped: selecting the item already worn; swap: replaces another item; new: fills an empty slot. */
  status: 'equipped' | 'swap' | 'new';
  /** Stat deltas of candidate minus currently equipped item, sorted by table order. */
  deltas: Array<{ stat: AttributeKey; delta: number }>;
  text: string;
}

/** Compares a candidate item's total modifiers with whatever occupies its slot. */
export function describeEquipmentComparison(candidateId: string, equippedId: string | null): EquipmentComparison | null {
  const candidate = ITEM_INDEX.get(candidateId);
  if (!candidate || !candidate.equippable || !candidate.equipSlot) return null;
  if (equippedId === candidateId) {
    return { status: 'equipped', deltas: [], text: '当前已装备' };
  }
  const totals = new Map<AttributeKey, number>();
  const add = (modifiers: readonly AttributeModifier[], sign: number): void => {
    for (const modifier of modifiers) {
      if (modifier.mode !== 'flat') continue;
      totals.set(modifier.stat, (totals.get(modifier.stat) ?? 0) + modifier.value * sign);
    }
  };
  add(getItemModifiers(candidate), 1);
  const equipped = equippedId ? ITEM_INDEX.get(equippedId) : undefined;
  const replacing = equipped && equipped.equippable && equipped.equipSlot === candidate.equipSlot ? equipped : undefined;
  if (replacing) add(getItemModifiers(replacing), -1);
  const deltas = [...totals.entries()]
    .filter(([, delta]) => Math.round(delta * 100) !== 0)
    .map(([stat, delta]) => ({ stat, delta: Math.round(delta * 100) / 100 }));
  if (deltas.length === 0) {
    return { status: replacing ? 'swap' : 'new', deltas, text: replacing ? '与当前装备属性相同' : '无属性变化' };
  }
  const parts = deltas.map((entry) => `${STAT_LABELS[entry.stat].name} ${formatModifierValue(entry.stat, entry.delta)}`);
  const prefix = replacing ? '替换当前装备' : '装备后';
  return { status: replacing ? 'swap' : 'new', deltas, text: `${prefix}：${parts.join(' · ')}` };
}