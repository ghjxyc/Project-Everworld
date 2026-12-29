import { describe, expect, it } from 'vitest';
import { PLAYER_BASE_ATTRIBUTES, deriveAttributes } from '../src/core/combat';
import {
  DAILY_REPEAT_XP_CAP,
  LANDMARKS,
  PROFICIENCY_BONUS_RULES,
  PROFICIENCY_LEVEL_THRESHOLDS,
  PROFICIENCY_MAX_LEVEL,
  PROFICIENCY_MAX_XP,
  PROFICIENCY_ONCE_EVENTS,
  PROFICIENCY_REPEAT_EVENTS,
  PROFICIENCY_TRACKS,
  awardProficiency,
  createInitialProficiency,
  describeProficiencyBonuses,
  getGatherDurationMultiplier,
  getProficiencyLevelForXp,
  getProficiencyModifiers,
  getProficiencyTrackView,
  getProficiencyViews,
  resolveProficiencyEvent,
  sanitizeProficiency,
  type ProficiencyState,
} from '../src/game/proficiency';
import { BEACONS } from '../src/game/config';

function awardAll(state: ProficiencyState, eventId: string, times: number, day = 1): ProficiencyState {
  let current = state;
  for (let index = 0; index < times; index += 1) {
    current = awardProficiency(current, eventId, day).state;
  }
  return current;
}

describe('proficiency configuration', () => {
  it('defines three tracks with monotonic thresholds capped at level 10', () => {
    expect(PROFICIENCY_TRACKS).toEqual(['exploration', 'combat', 'life']);
    expect(PROFICIENCY_MAX_LEVEL).toBe(10);
    expect(PROFICIENCY_LEVEL_THRESHOLDS[0]).toBe(0);
    for (let index = 1; index < PROFICIENCY_LEVEL_THRESHOLDS.length; index += 1) {
      expect(PROFICIENCY_LEVEL_THRESHOLDS[index]!).toBeGreaterThan(PROFICIENCY_LEVEL_THRESHOLDS[index - 1]!);
    }
    expect(PROFICIENCY_MAX_XP).toBe(PROFICIENCY_LEVEL_THRESHOLDS[PROFICIENCY_MAX_LEVEL - 1]);
    expect(getProficiencyLevelForXp(0)).toBe(1);
    expect(getProficiencyLevelForXp(PROFICIENCY_LEVEL_THRESHOLDS[1]! - 1)).toBe(1);
    expect(getProficiencyLevelForXp(PROFICIENCY_LEVEL_THRESHOLDS[1]!)).toBe(2);
    expect(getProficiencyLevelForXp(999_999)).toBe(PROFICIENCY_MAX_LEVEL);
    expect(getProficiencyLevelForXp(-50)).toBe(1);
    expect(getProficiencyLevelForXp(Number.NaN)).toBe(1);
  });

  it('keeps growth restrained relative to base attributes', () => {
    const capped: ProficiencyState = {
      exploration: { xp: PROFICIENCY_MAX_XP, level: PROFICIENCY_MAX_LEVEL },
      combat: { xp: PROFICIENCY_MAX_XP, level: PROFICIENCY_MAX_LEVEL },
      life: { xp: PROFICIENCY_MAX_XP, level: PROFICIENCY_MAX_LEVEL },
      claimedEvents: [],
      daily: { day: 1, exploration: 0, combat: 0, life: 0 },
    };
    const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getProficiencyModifiers(capped));
    // Combat L10: attack +9+1(milestone L4)=+10, maxHp +18, crit +2%, defense +2(L10).
    // Exploration L10: maxStamina +18+6(L4)=+24, moveSpeed +0.18+0.10(L10)=+0.28.
    // Life L10: maxHp +18+10(L7)=+28, defense +3 (milestones at 4/7/10).
    expect(attrs.attack).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.attack + 10, 5);
    expect(attrs.maxHp).toBe(PLAYER_BASE_ATTRIBUTES.maxHp + 18 + 28);
    expect(attrs.maxStamina).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.maxStamina + 24, 5);
    expect(attrs.moveSpeed).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.moveSpeed + 0.28, 5);
    expect(attrs.critChance).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.critChance + 0.02, 5);
    expect(attrs.defense).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.defense + 3 + 2, 5);
    expect(attrs.attack).toBeLessThanOrEqual(PLAYER_BASE_ATTRIBUTES.attack * 1.6);
    expect(attrs.maxHp).toBeLessThanOrEqual(PLAYER_BASE_ATTRIBUTES.maxHp * 1.4);
    expect(PROFICIENCY_BONUS_RULES.life.milestones.map((entry) => entry.level)).toEqual([4, 7, 7, 10]);
  });
});

describe('proficiency awards and idempotency', () => {
  it('awards XP to each of the three tracks from distinct sources', () => {
    const initial = createInitialProficiency(1);
    const beacon = awardProficiency(initial, `beacon:${BEACONS[0]!.id}`, 1);
    expect(beacon.awarded).toBe(50);
    expect(beacon.state.exploration.xp).toBe(50);
    expect(beacon.levelUps).toEqual(['exploration']);

    const combat = awardProficiency(beacon.state, 'camp:cleared', 1);
    expect(combat.state.combat.xp).toBe(60);
    expect(combat.levelUps).toEqual(['combat']);

    const life = awardProficiency(combat.state, 'quest:ember', 1);
    expect(life.state.life.xp).toBe(50);
    expect(life.levelUps).toEqual(['life']);
    expect(initial.exploration.xp).toBe(0); // pure: original untouched
  });

  it('pays each one-time event once, including repeated quest turn-ins and beacon events', () => {
    const initial = createInitialProficiency(1);
    const first = awardProficiency(initial, 'quest:highland', 1);
    expect(first.awarded).toBe(80);
    const second = awardProficiency(first.state, 'quest:highland', 1);
    expect(second.awarded).toBe(0);
    expect(second.changed).toBe(false);
    expect(second.levelUps).toEqual([]);
    expect(second.state).toBe(first.state);

    const beacon = awardProficiency(initial, `beacon:${BEACONS[1]!.id}`, 1);
    const again = awardProficiency(beacon.state, `beacon:${BEACONS[1]!.id}`, 1);
    expect(again.awarded).toBe(0);
    const otherBeacon = awardProficiency(beacon.state, `beacon:${BEACONS[2]!.id}`, 1);
    expect(otherBeacon.awarded).toBe(50);
    expect(otherBeacon.state.exploration.xp).toBe(100);
  });

  it('pays first-time enemy defeats once per enemy id and caps repeat kills per day', () => {
    const initial = createInitialProficiency(1);
    const first = awardProficiency(initial, 'enemy:marauder-1', 1);
    expect(first.awarded).toBe(25);
    const duplicate = awardProficiency(first.state, 'enemy:marauder-1', 1);
    expect(duplicate.awarded).toBe(0);

    let state = first.state;
    let totalRepeat = 0;
    const perKill = PROFICIENCY_REPEAT_EVENTS['combat:repeat-kill']!.xp;
    for (let index = 0; index < 20; index += 1) {
      const result = awardProficiency(state, 'combat:repeat-kill', 1);
      state = result.state;
      totalRepeat += result.awarded;
      if (result.awarded === 0) expect(result.capped).toBe(true);
    }
    expect(totalRepeat).toBe(DAILY_REPEAT_XP_CAP.combat);
    expect(DAILY_REPEAT_XP_CAP.combat % perKill).toBe(0);
    expect(state.daily.combat).toBe(DAILY_REPEAT_XP_CAP.combat);
    expect(state.combat.xp).toBe(25 + DAILY_REPEAT_XP_CAP.combat);
  });

  it('caps repeatable gather/craft XP per in-game day and resets on a new day', () => {
    let state = createInitialProficiency(1);
    let gathered = 0;
    for (let index = 0; index < 40; index += 1) {
      const result = awardProficiency(state, 'gather', 1);
      state = result.state;
      gathered += result.awarded;
    }
    expect(gathered).toBe(DAILY_REPEAT_XP_CAP.life);
    // Craft on the same day is blocked too since the track-wide daily cap is shared.
    expect(awardProficiency(state, 'craft', 1).awarded).toBe(0);

    const nextDay = awardProficiency(state, 'craft', 2);
    expect(nextDay.awarded).toBe(PROFICIENCY_REPEAT_EVENTS.craft!.xp);
    expect(nextDay.state.daily.day).toBe(2);
    expect(nextDay.state.daily.life).toBe(PROFICIENCY_REPEAT_EVENTS.craft!.xp);
    expect(nextDay.state.life.xp).toBe(DAILY_REPEAT_XP_CAP.life + PROFICIENCY_REPEAT_EVENTS.craft!.xp);
  });

  it('rejects unknown or malformed event ids without minting XP', () => {
    const initial = createInitialProficiency(1);
    const illegal = [
      '',
      'beacon:fake',
      'landmark:nowhere',
      'enemy:',
      'enemy:BAD ID!',
      'quest:unknown',
      'hack',
      '__proto__',
      'constructor',
      'toString',
    ];
    for (const eventId of illegal) {
      expect(resolveProficiencyEvent(eventId)).toBeNull();
      const result = awardProficiency(initial, eventId, 1);
      expect(result.changed).toBe(false);
      expect(result.awarded).toBe(0);
      expect(result.state).toBe(initial);
    }
    // Non-string runtime input is also rejected.
    expect(resolveProficiencyEvent(123 as unknown as string)).toBeNull();
    expect(resolveProficiencyEvent(null as unknown as string)).toBeNull();
  });

  it('awards configured once events and landmark events through the table', () => {
    const initial = createInitialProficiency(3);
    for (const id of Object.keys(PROFICIENCY_ONCE_EVENTS)) {
      const resolved = resolveProficiencyEvent(id);
      expect(resolved).not.toBeNull();
      expect(resolved!.repeatable).toBe(false);
      const result = awardProficiency(initial, id, 3);
      expect(result.awarded).toBe(PROFICIENCY_ONCE_EVENTS[id]!.xp);
      expect(result.state.claimedEvents).toContain(id);
    }
    for (const landmark of LANDMARKS) {
      const result = awardProficiency(initial, `landmark:${landmark.id}`, 3);
      expect(result.awarded).toBe(25);
      expect(result.state.exploration.xp).toBe(25);
    }
  });

  it('clamps XP at the level cap and never exceeds max level', () => {
    const almost: ProficiencyState = {
      ...createInitialProficiency(1),
      combat: { xp: PROFICIENCY_MAX_XP - 5, level: getProficiencyLevelForXp(PROFICIENCY_MAX_XP - 5) },
    };
    const capped = awardProficiency(almost, 'quest:highland', 1);
    expect(capped.state.combat.xp).toBe(PROFICIENCY_MAX_XP);
    expect(capped.state.combat.level).toBe(PROFICIENCY_MAX_LEVEL);
    expect(capped.levelUps).toEqual(['combat']);
    expect(capped.awarded).toBe(5);
    const maxed = awardProficiency(capped.state, 'combat:repeat-kill', 1);
    expect(maxed.awarded).toBe(0);
    expect(maxed.state.combat.xp).toBe(PROFICIENCY_MAX_XP);
  });

  it('derives attribute modifiers and gather speed from levels', () => {
    const initial = createInitialProficiency(1);
    expect(getProficiencyModifiers(initial)).toEqual([]);
    expect(getGatherDurationMultiplier(initial)).toBe(1);

    const level2 = awardProficiency(initial, `beacon:${BEACONS[0]!.id}`, 1).state; // exploration 50 → L2
    const mods = getProficiencyModifiers(level2);
    expect(mods.map((modifier) => `${modifier.id}:${modifier.stat}:${modifier.value}`)).toEqual([
      'proficiency-exploration-maxStamina:maxStamina:2',
      'proficiency-exploration-moveSpeed:moveSpeed:0.02',
    ]);
    const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, mods);
    expect(attrs.maxStamina).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.maxStamina + 2, 5);
    expect(attrs.moveSpeed).toBeCloseTo(PLAYER_BASE_ATTRIBUTES.moveSpeed + 0.02, 5);

    const lifeLevel5: ProficiencyState = {
      ...initial,
      life: { xp: PROFICIENCY_LEVEL_THRESHOLDS[4]!, level: 5 },
    };
    expect(getGatherDurationMultiplier(lifeLevel5)).toBeCloseTo(0.92, 5);
    const lifeAttrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getProficiencyModifiers(lifeLevel5));
    expect(lifeAttrs.maxHp).toBe(PLAYER_BASE_ATTRIBUTES.maxHp + 8);
    expect(lifeAttrs.defense).toBe(PLAYER_BASE_ATTRIBUTES.defense + 1);
    expect(describeProficiencyBonuses('life', 5)).toContain('生命上限 +8');
    expect(describeProficiencyBonuses('life', 5)).toContain('防御 +1');
    expect(getGatherDurationMultiplier({ ...lifeLevel5, life: { xp: PROFICIENCY_MAX_XP, level: 10 } })).toBeCloseTo(0.7708, 5);
  });

  it('builds HUD views with bounded progress for every track', () => {
    const state = awardProficiency(createInitialProficiency(1), 'beacon:grove', 1).state;
    const views = getProficiencyViews(state);
    expect(views).toHaveLength(3);
    const exploration = views.find((view) => view.track === 'exploration')!;
    expect(exploration.level).toBe(2);
    expect(exploration.xpIntoLevel).toBe(0);
    expect(exploration.xpForNextLevel).toBe(PROFICIENCY_LEVEL_THRESHOLDS[2]! - PROFICIENCY_LEVEL_THRESHOLDS[1]!);
    const mid = getProficiencyTrackView(
      { ...state, life: { xp: 25, level: 1 } },
      'life',
    );
    expect(mid.levelProgress).toBeCloseTo(0.5, 5);
    const maxedView = getProficiencyTrackView(
      { ...state, combat: { xp: PROFICIENCY_MAX_XP, level: 10 } },
      'combat',
    );
    expect(maxedView.maxLevel).toBe(true);
    expect(maxedView.levelProgress).toBe(1);
    expect(maxedView.xpForNextLevel).toBeNull();
  });
});

describe('proficiency sanitization (save recovery)', () => {
  it('rebuilds valid state from a round-tripped snapshot', () => {
    const state = awardAll(createInitialProficiency(1), 'gather', 6, 2);
    const restored = sanitizeProficiency(JSON.parse(JSON.stringify(state)), 2);
    expect(restored).toEqual(state);
  });

  it('clamps illegal XP, recomputes out-of-range levels and drops bogus claimed events', () => {
    const sanitized = sanitizeProficiency(
      {
        exploration: { xp: 999_999, level: 999 },
        combat: { xp: -500, level: 8 },
        life: { xp: 100.9, level: 1 },
        claimedEvents: [
          'beacon:grove',
          'beacon:grove',
          'beacon:fake',
          'gather',
          'enemy:bad id!',
          42,
          null,
          'landmark:square',
        ],
        daily: { day: -3, exploration: 999, combat: -4, life: 18.7 },
      },
      7,
    );
    expect(sanitized.exploration).toEqual({ xp: PROFICIENCY_MAX_XP, level: PROFICIENCY_MAX_LEVEL });
    expect(sanitized.combat).toEqual({ xp: 0, level: 1 });
    expect(sanitized.life).toEqual({ xp: 100, level: 2 });
    expect(sanitized.claimedEvents).toEqual(['beacon:grove', 'landmark:square']);
    expect(sanitized.daily).toEqual({
      day: 1,
      exploration: DAILY_REPEAT_XP_CAP.exploration,
      combat: 0,
      life: 18,
    });
  });

  it('returns safe defaults when the slice is missing or corrupt', () => {
    for (const corrupt of [undefined, null, 'broken', 42, [1, 2, 3], { exploration: 'x' }]) {
      const sanitized = sanitizeProficiency(corrupt, 4);
      expect(sanitized).toEqual(createInitialProficiency(4));
    }
  });

  it('caps claimedEvents length and ignores non-finite numbers', () => {
    const many = Array.from({ length: 400 }, (_, index) => `enemy:enemy-${index}`);
    const sanitized = sanitizeProficiency({ claimedEvents: many }, 1);
    expect(sanitized.claimedEvents.length).toBeLessThanOrEqual(256);
    const invalid = sanitizeProficiency(
      {
        exploration: { xp: Number.POSITIVE_INFINITY, level: 5 },
        life: { xp: Number.NaN, level: 5 },
        daily: { day: Number.NaN, exploration: Number.POSITIVE_INFINITY },
      },
      3,
    );
    expect(invalid.exploration).toEqual({ xp: 0, level: 1 });
    expect(invalid.life).toEqual({ xp: 0, level: 1 });
    expect(invalid.daily).toEqual({ day: 3, exploration: 0, combat: 0, life: 0 });
  });
});