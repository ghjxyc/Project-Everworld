import { describe, expect, it } from 'vitest';
import {
  PLAYER_BASE_ATTRIBUTES,
  PLAYER_LIGHT_COMBO,
  deriveAttributes,
  mitigateDamage,
  type AttributeKey,
} from '../src/core/combat';
import { getEnemyDefinition } from '../src/game/enemySystem';
import {
  EQUIPMENT_UPGRADE_RULES,
  ITEM_DEFINITIONS,
  getEquipmentTotalModifiers,
  getEquipmentTypeId,
  getEquipmentUpgradeRule,
} from '../src/game/items';
import { getProficiencyModifiers, type ProficiencyState, type ProficiencyTrack } from '../src/game/proficiency';

/**
 * Phase 13-D deterministic balance model (NOT human playtest):
 * - Zero-variance, zero-crit solo rotation of the 3-hit light combo.
 * - Idle stamina regen is 12.5/s (src/game/player.ts), so a 30-stamina combo
 *   needs 2.4s of regen; animation time is 1.89s. We add 1.0s reposition/dodge
 *   gap per combo cycle => 3.4s cycle. Real play is slower; this is an optimistic
 *   upper bound on DPS and a lower bound on fight duration.
 * - Incoming hits use the enemies' strongest telegraphed special multiplier
 *   against player defense; potions assume 3 healing potions at full value.
 */

function proficiencyAt(levels: Partial<Record<ProficiencyTrack, number>>): ProficiencyState {
  const threshold = (level: number): number => [0, 50, 120, 210, 320, 450, 600, 770, 960, 1170][Math.max(1, Math.min(10, level)) - 1]!;
  const track = (level: number | undefined) => ({ xp: threshold(level ?? 1), level: Math.max(1, Math.min(10, Math.floor(level ?? 1))) });
  return {
    exploration: track(levels.exploration),
    combat: track(levels.combat),
    life: track(levels.life),
    claimedEvents: [],
    daily: { day: 1, exploration: 0, combat: 0, life: 0 },
  };
}

interface Loadout {
  label: string;
  weapon: string;
  charm: string;
  upgrades: Record<string, number>;
  levels: Partial<Record<ProficiencyTrack, number>>;
}

function attrsFor(loadout: Loadout) {
  const upgrades: Record<string, number> = {};
  for (const [itemId, level] of Object.entries(loadout.upgrades)) {
    const typeId = getEquipmentTypeId(itemId);
    if (typeId) upgrades[typeId] = level;
  }
  return deriveAttributes(PLAYER_BASE_ATTRIBUTES, [
    ...getEquipmentTotalModifiers(loadout.weapon, loadout.upgrades[loadout.weapon] ?? 0),
    ...getEquipmentTotalModifiers(loadout.charm, loadout.upgrades[loadout.charm] ?? 0),
    ...getProficiencyModifiers(proficiencyAt(loadout.levels)),
  ]);
}

function simulate(loadout: Loadout, enemyId: 'elite-grove' | 'elite-reed' | 'boss-mire' | 'elite-frost' | 'boss-frost' | 'boss-gate') {
  const def = getEnemyDefinition(enemyId);
  const attrs = attrsFor(loadout);
  let comboDamage = 0;
  let comboStamina = 0;
  let comboAnim = 0;
  for (const spec of PLAYER_LIGHT_COMBO) {
    const raw = attrs.attack * spec.damageMultiplier;
    comboDamage += Math.max(1, Math.round(mitigateDamage(raw, def.defense)));
    comboStamina += spec.staminaCost;
    comboAnim += spec.windup + spec.active + spec.recovery;
  }
  const staminaTime = comboStamina / 12.5;
  const cycle = Math.max(staminaTime, comboAnim) + 1.0;
  const sustainedDps = comboDamage / cycle;
  const ttkSeconds = def.maxHp / sustainedDps;

  const specialMultiplier: Record<string, number> = {
    'elite-grove': 1.15,
    'elite-reed': 1.15,
    'boss-mire': 1.25,
    'elite-frost': 0.85,
    'boss-frost': 1.15,
    'boss-gate': 1.2,
  };
  const specialRaw = Math.round(def.damage * (specialMultiplier[enemyId] ?? 1));
  const incomingSpecial = Math.max(1, Math.round(mitigateDamage(specialRaw, attrs.defense)));
  const hp = attrs.maxHp;
  const hitsToKill = Math.ceil(hp / incomingSpecial);
  const hitsToKillWithPotions = Math.ceil((hp + 3 * 45) / incomingSpecial);
  const effectiveHp = hp * (1 + attrs.defense / 25);
  const staminaComboShare = comboStamina / attrs.maxStamina;
  return {
    label: loadout.label,
    enemyId,
    enemyHp: def.maxHp,
    enemyDefense: def.defense,
    attack: attrs.attack,
    defense: attrs.defense,
    maxHp: attrs.maxHp,
    maxStamina: attrs.maxStamina,
    comboDamage,
    cycle,
    sustainedDps,
    ttkSeconds,
    incomingSpecial,
    hitsToKill,
    hitsToKillWithPotions,
    effectiveHp,
    staminaComboShare,
  };
}

const LOADOUTS = {
  act1: {
    label: '第一幕（基础护符+星辉短剑，熟练度 2/3/2）',
    weapon: 'starlight-blade',
    charm: 'ward-charm',
    upgrades: {},
    levels: { exploration: 2, combat: 3, life: 2 },
  },
  act2: {
    label: '第二幕 Boss（星辉短剑+1、基础护符，熟练度 3/4/3）',
    weapon: 'starlight-blade',
    charm: 'ward-charm',
    upgrades: { 'starlight-blade': 1 },
    levels: { exploration: 3, combat: 4, life: 3 },
  },
  act3: {
    label: '第三幕 Boss（潮纹短刃+1、听风残甲，熟练度 5/5/4）',
    weapon: 'tide-cutlass',
    charm: 'frost-ward-charm',
    upgrades: { 'tide-cutlass': 1 },
    levels: { exploration: 5, combat: 5, life: 4 },
  },
  final: {
    label: '终局 Boss（霜镜长剑+2、听风残甲+1，熟练度 6/6/5）',
    weapon: 'froststeel-blade',
    charm: 'frost-ward-charm',
    upgrades: { 'froststeel-blade': 2, 'frost-ward-charm': 1 },
    levels: { exploration: 6, combat: 6, life: 5 },
  },
} as const satisfies Record<string, Loadout>;

describe('Phase 13-D growth & equipment balance model (deterministic simulation, not human playtest)', () => {
  it('each region boss can be beaten in a plausible time window with region-appropriate gear', () => {
    const eliteGrove = simulate(LOADOUTS.act1, 'elite-grove');
    const bossMire = simulate(LOADOUTS.act2, 'boss-mire');
    const bossFrost = simulate(LOADOUTS.act3, 'boss-frost');
    const bossGate = simulate(LOADOUTS.final, 'boss-gate');
    const results = [eliteGrove, bossMire, bossFrost, bossGate];

    for (const r of results) {
      // No damage wall: under optimistic perfect uptime every fight resolves < 40s;
      // even allowing 50% uptime it stays below ~80s, and no boss needs grinding.
      expect(r.ttkSeconds).toBeGreaterThan(4.5);
      expect(r.ttkSeconds).toBeLessThan(40);
      expect(Number.isFinite(r.sustainedDps)).toBe(true);
      expect(r.sustainedDps).toBeGreaterThan(10);
      // A full light combo fits in stamina with modest margin after proficiency.
      expect(r.staminaComboShare).toBeLessThanOrEqual(0.4);
    }
    // Early elite is a short duel; formal bosses take meaningfully longer.
    expect(eliteGrove.ttkSeconds).toBeLessThan(bossMire.ttkSeconds);
    expect(bossMire.ttkSeconds).toBeGreaterThanOrEqual(10);
    // Optimistic time-to-kill rises slightly across the three formal bosses,
    // so later regions are not trivialized by reward weapons.
    expect(bossFrost.ttkSeconds).toBeGreaterThan(bossMire.ttkSeconds);
    expect(bossGate.ttkSeconds).toBeGreaterThan(bossFrost.ttkSeconds);
    // Attack grows with act rewards to offset rising boss defense.
    expect(eliteGrove.attack).toBeLessThan(bossMire.attack);
    expect(bossMire.attack).toBeLessThan(bossFrost.attack);
    expect(bossFrost.attack).toBeLessThanOrEqual(bossGate.attack);
  });

  it('player survivability and enemy pressure escalate across regions without one-shot kills', () => {
    const eliteGrove = simulate(LOADOUTS.act1, 'elite-grove');
    const bossMire = simulate(LOADOUTS.act2, 'boss-mire');
    const bossFrost = simulate(LOADOUTS.act3, 'boss-frost');
    const bossGate = simulate(LOADOUTS.final, 'boss-gate');
    const order = [eliteGrove, bossMire, bossFrost, bossGate];
    for (const r of order) {
      // Even the strongest telegraphed hit never one-shots; player survives 7+ hits.
      expect(r.incomingSpecial).toBeLessThan(r.maxHp * 0.2);
      expect(r.hitsToKill).toBeGreaterThanOrEqual(8);
      expect(r.hitsToKillWithPotions).toBeGreaterThanOrEqual(12);
      expect(r.hitsToKillWithPotions).toBeLessThanOrEqual(40);
    }
    expect(bossMire.effectiveHp).toBeGreaterThan(eliteGrove.effectiveHp);
    expect(bossFrost.effectiveHp).toBeGreaterThan(bossMire.effectiveHp);
    expect(bossGate.effectiveHp).toBeGreaterThan(bossFrost.effectiveHp);
    expect(bossGate.incomingSpecial).toBeGreaterThanOrEqual(bossFrost.incomingSpecial);
    expect(bossMire.incomingSpecial).toBeGreaterThan(eliteGrove.incomingSpecial);
    // Consumables help but do not replace dodging: one potion < 40% of boss HP pool.
    for (const r of order) {
      expect(45 / r.maxHp).toBeLessThan(0.4);
      expect(r.hitsToKillWithPotions).toBeLessThan(r.hitsToKill * 3);
    }
  });

  it('equipment upgrades give measurable but non-explosive returns and cost manageable materials', () => {
    const baseAttrs = attrsFor({ ...LOADOUTS.act3, upgrades: {} });
    const plus3 = attrsFor({ ...LOADOUTS.act3, upgrades: { 'tide-cutlass': 3, 'frost-ward-charm': 3 } });
    // Upgrade bonuses are cumulative at the target level: weapon +3 = attack +3;
    // charm +3 = defense +3 / maxHp +4 / maxStamina +6.
    expect(plus3.attack - baseAttrs.attack).toBe(3);
    expect(plus3.defense - baseAttrs.defense).toBe(3);
    expect(plus3.maxHp - baseAttrs.maxHp).toBe(4);
    expect(plus3.maxStamina - baseAttrs.maxStamina).toBe(6);
    // Percent gain from full +3 stays bounded (< 35% attack) so upgrades matter without trivializing.
    expect((plus3.attack - baseAttrs.attack) / baseAttrs.attack).toBeLessThan(0.35);

    const totalCost = { 'star-ore': 0, 'sunken-sand': 0, 'lamp-oil': 0 } as Record<string, number>;
    for (const rule of EQUIPMENT_UPGRADE_RULES) {
      for (const ingredient of rule.ingredients) {
        totalCost[ingredient.itemId] = (totalCost[ingredient.itemId] ?? 0) + ingredient.count;
      }
    }
    expect(totalCost['star-ore']).toBe(6);
    expect(totalCost['sunken-sand']).toBe(6);
    expect(totalCost['lamp-oil']).toBe(1);
    expect(getEquipmentUpgradeRule(3)).toBeNull();
    expect(getEquipmentUpgradeRule(0)?.level).toBe(1);

    const ttkBefore = simulate({ ...LOADOUTS.act3, upgrades: {} }, 'boss-frost').ttkSeconds;
    const ttkAfter = simulate({ ...LOADOUTS.act3, upgrades: { 'tide-cutlass': 3, 'frost-ward-charm': 3 } }, 'boss-frost').ttkSeconds;
    expect(ttkAfter).toBeLessThan(ttkBefore);
    expect(ttkAfter).toBeGreaterThan(ttkBefore * 0.65);
  });

  it('reward gear provides real upgrades and role trade-offs, not pure attack inflation', () => {
    const sumByStat = (itemId: string) => {
      const totals: Partial<Record<AttributeKey, number>> = {};
      for (const mod of getEquipmentTotalModifiers(itemId, 0)) {
        totals[mod.stat] = (totals[mod.stat] ?? 0) + (mod.mode === 'flat' ? mod.value : 0);
      }
      return totals;
    };
    const blade = sumByStat('starlight-blade');
    const tide = sumByStat('tide-cutlass');
    const froststeel = sumByStat('froststeel-blade');
    expect(tide.attack!).toBeGreaterThan(blade.attack!);
    expect(froststeel.attack!).toBeGreaterThan(tide.attack!);
    expect(froststeel.moveSpeed!).toBeGreaterThan(0);

    // Exploration/defense/balanced charms are distinct archetypes.
    const grove = sumByStat('grove-pin');
    const mireBraid = sumByStat('mire-braid-charm');
    const frostWard = sumByStat('frost-ward-charm');
    const dawnbreak = sumByStat('dawnbreak-charm');
    expect(grove.moveSpeed!).toBeGreaterThan(0);
    expect(grove.defense).toBeUndefined();
    expect(mireBraid.defense!).toBeGreaterThan(0);
    expect(mireBraid.maxHp!).toBeGreaterThan(0);
    expect(frostWard.defense!).toBeGreaterThan(mireBraid.defense!);
    expect(frostWard.maxStamina!).toBeGreaterThan(0);
    expect(dawnbreak.attack!).toBeGreaterThan(0);
    expect(dawnbreak.defense!).toBeGreaterThan(0);
    expect(dawnbreak.maxHp!).toBeGreaterThan(0);
    expect(dawnbreak.maxStamina!).toBeGreaterThan(0);

    // All six unique reward items exist once and are not craftable duplicates.
    const rewardIds = ['grove-pin', 'mire-braid-charm', 'frost-ward-charm', 'tide-cutlass', 'froststeel-blade', 'dawnbreak-charm'];
    for (const id of rewardIds) {
      const def = ITEM_DEFINITIONS.find((item) => item.id === id);
      expect(def).toBeTruthy();
      expect(def!.unique).toBe(true);
      expect(def!.craftable).toBe(false);
      expect(def!.equippable).toBe(true);
    }
    // Reward weapons keep prior options meaningful: old starlight-blade is still craftable early.
    const starlight = ITEM_DEFINITIONS.find((item) => item.id === 'starlight-blade');
    expect(starlight?.craftable).toBe(true);
  });

  it('side-story rewards and mainline progression costs stay modest', () => {
    // Side rewards: keeper gives 1 healing potion for 2 starlight grass (craftable equivalent needs 2 grass + 1 ore).
    const potion = ITEM_DEFINITIONS.find((item) => item.id === 'healing-potion');
    expect(potion?.useEffect).toEqual({ kind: 'heal', amount: 45 });
    const tonic = ITEM_DEFINITIONS.find((item) => item.id === 'frost-salt-tonic');
    expect(tonic?.useEffect).toEqual({ kind: 'tonic', amount: 14, stamina: 32 });
    // Tonic is not a full heal and is stack-limited, so it cannot replace combat.
    expect((tonic?.useEffect as { amount: number }).amount).toBeLessThan(45);
    expect(potion?.stackLimit).toBeLessThanOrEqual(5);
  });
});