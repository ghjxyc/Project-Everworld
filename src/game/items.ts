import type { AttributeKey, AttributeModifier } from '../core/combat';

export type ItemCategory = 'material' | 'consumable' | 'equipment';
export type ItemIconId = 'herb' | 'wood' | 'ore' | 'potion' | 'oil' | 'charm' | 'blade';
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
  kind: 'heal' | 'lantern-oil';
  amount?: number;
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
): AttributeModifier[] {
  const result: AttributeModifier[] = [];
  for (const slot of EQUIPMENT_SLOTS) {
    const itemId = equipment[slot];
    if (!itemId) continue;
    const def = ITEM_INDEX.get(itemId);
    if (def?.equippable && def.equipSlot === slot) {
      result.push(...getItemModifiers(def));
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