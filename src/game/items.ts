import type { AttributeModifier } from '../core/combat';

export type ItemCategory = 'material' | 'consumable' | 'equipment';
export type ItemIconId = 'herb' | 'wood' | 'ore' | 'potion' | 'oil' | 'charm';
export type EquipmentSlot = 'charm';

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
  modifiers?: AttributeModifier[];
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
  /** Recipe unlock condition. All Phase 03-B recipes are available at the waystation workbench. */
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
    description: '质地致密、带着冷香的木料，断面有银白色年轮。常用于制作护符与灯油。',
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
    modifiers: [
      { id: 'ward-charm-defense', stat: 'defense', mode: 'flat', value: 3 },
      { id: 'ward-charm-hp', stat: 'maxHp', mode: 'flat', value: 10 },
    ],
    statsLabel: '装备：防御 +3 · 生命上限 +10',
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

export function getEquipmentModifiers(equipment: Readonly<Record<EquipmentSlot, string | null>>): AttributeModifier[] {
  const result: AttributeModifier[] = [];
  const charmId = equipment.charm;
  if (charmId) {
    const charm = ITEM_INDEX.get(charmId);
    if (charm?.equippable && charm.equipSlot === 'charm' && charm.modifiers) {
      result.push(...charm.modifiers);
    }
  }
  return result;
}