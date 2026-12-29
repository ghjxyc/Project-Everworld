import { describe, expect, it } from 'vitest';
import {
  NPC_BY_ID,
  NPC_DEFINITIONS,
  NPC_PHASE_DURATION,
  NPC_PHASE_START,
  getNpcPose,
  getNpcScheduleLabel,
  getPhaseProgress,
} from '../src/game/npcData';
import { getTimePhase } from '../src/game/worldTime';
import { clamp } from '../src/core/math';

const phases = ['dawn', 'day', 'dusk', 'night'] as const;

describe('NPC schedules and deterministic poses (Phase 03-C)', () => {
  it('defines three named NPCs, each with complete schedules for all four phases', () => {
    expect(NPC_DEFINITIONS).toHaveLength(3);
    expect(NPC_DEFINITIONS.map((npc) => npc.id)).toEqual(['keeper', 'artisan', 'ranger']);
    for (const npc of NPC_DEFINITIONS) {
      expect(npc.name.length).toBeGreaterThan(0);
      expect(npc.role.length).toBeGreaterThan(0);
      for (const phase of phases) {
        const slot = npc.schedules[phase];
        expect(slot).toBeDefined();
        expect(Number.isFinite(slot.anchor.x)).toBe(true);
        expect(Number.isFinite(slot.anchor.z)).toBe(true);
        expect(slot.label.length).toBeGreaterThan(0);
        if (slot.path) expect(slot.path.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('keeps every scheduled point inside the playable radius and away from the exact origin spawn ring', () => {
    for (const npc of NPC_DEFINITIONS) {
      for (const phase of phases) {
        const slot = npc.schedules[phase];
        const points = [slot.anchor, ...(slot.path ?? [])];
        for (const point of points) {
          expect(Math.hypot(point.x, point.z)).toBeLessThan(60);
          expect(Math.hypot(point.x - 0, point.z - 35)).toBeGreaterThan(0.5);
        }
      }
    }
  });

  it('keeper patrols the plaza by day and returns near the rest fire at dusk and pavilion at night', () => {
    const keeper = NPC_BY_ID.keeper;
    const day = getNpcPose(keeper, 12 * 60);
    expect(day.activity).toBe('patrol');
    expect(day.phase).toBe('day');
    expect(getNpcScheduleLabel(keeper, 12 * 60)).toContain('广场');
    const dusk = getNpcPose(keeper, 17 * 60 + 40);
    expect(dusk.activity).toBe('rest');
    expect(dusk.label).toContain('驿火');
    expect(Math.hypot(dusk.x - 4.35, dusk.z - 31.85)).toBeLessThan(0.1);
    const night = getNpcPose(keeper, 22 * 60);
    expect(night.activity).toBe('rest');
    expect(night.phase).toBe('night');
    expect(night.z).toBeLessThan(32.5);
  });

  it('artisan hauls water at dawn, works at the bench by day, carries tools east at dusk and rests at night', () => {
    const artisan = NPC_BY_ID.artisan;
    expect(getNpcPose(artisan, 6 * 60).activity).toBe('patrol');
    const day = getNpcPose(artisan, 10 * 60);
    expect(day.activity).toBe('work');
    expect(Math.hypot(day.x - -2.6, day.z - 34.35)).toBeLessThan(0.05);
    expect(Math.hypot(day.x - -5.2, day.z - 33.4)).toBeLessThan(4);
    expect(getNpcPose(artisan, 17 * 60 + 45).activity).toBe('patrol');
    const night = getNpcPose(artisan, 23 * 60);
    expect(night.activity).toBe('rest');
    expect(Math.hypot(night.x - 8.6, night.z - 28.6)).toBeLessThan(0.05);
  });

  it('ranger sleeps by the pavilion in daytime and patrols the star road at night', () => {
    const ranger = NPC_BY_ID.ranger;
    const day = getNpcPose(ranger, 12 * 60);
    expect(day.activity).toBe('rest');
    expect(day.x).toBeGreaterThan(15);
    const night = getNpcPose(ranger, 22 * 60);
    expect(night.activity).toBe('patrolNight');
    expect(Math.hypot(night.x, night.z - 22)).toBeLessThan(6);
    const different = getNpcPose(ranger, 23 * 60 + 30);
    expect(Number.isFinite(different.x)).toBe(true);
  });

  it('produces exactly reproducible poses for the same world minute', () => {
    for (const npc of NPC_DEFINITIONS) {
      for (const minute of [0, 320, 600, 1050, 1180, 1400]) {
        expect(getNpcPose(npc, minute)).toEqual(getNpcPose(npc, minute));
      }
    }
  });

  it('phase progress spans 0..1 with phase-specific durations that sum to one day', () => {
    const total = phases.reduce((sum, phase) => sum + NPC_PHASE_DURATION[phase], 0);
    expect(total).toBe(1440);
    expect(getPhaseProgress('dawn', NPC_PHASE_START.dawn)).toBe(0);
    expect(getPhaseProgress('day', NPC_PHASE_START.day + NPC_PHASE_DURATION.day / 2)).toBeCloseTo(0.5, 6);
    expect(getPhaseProgress('dusk', NPC_PHASE_START.dusk + NPC_PHASE_DURATION.dusk - 0.01)).toBeGreaterThan(0.99);
    expect(getPhaseProgress('night', 5 * 60 - 0.01)).toBeGreaterThan(0.99);
  });

  it('moves patrol poses continuously inside the path bounds as time progresses', () => {
    const ranger = NPC_BY_ID.ranger;
    const xs: number[] = [];
    const nightMinutes: number[] = [];
    for (let minute = 1170; minute < 1440; minute += 5) nightMinutes.push(minute);
    for (let minute = 0; minute < 300; minute += 5) nightMinutes.push(minute);
    for (const minute of nightMinutes) {
      const pose = getNpcPose(ranger, minute);
      expect(getTimePhase(minute)).toBe('night');
      expect(Number.isFinite(pose.x)).toBe(true);
      const anchor = NPC_BY_ID.ranger.schedules.night.anchor;
      expect(Math.hypot(pose.x - anchor.x, pose.z - anchor.z)).toBeLessThan(7);
      xs.push(pose.x);
    }
    expect(new Set(xs.map((value) => value.toFixed(2))).size).toBeGreaterThan(3);
  });

  it('sanitizes out-of-range minutes and clamps progress safely', () => {
    const keeper = NPC_BY_ID.keeper;
    expect(clamp(getPhaseProgress('day', NaN), 0, 1)).toBe(0);
    const pose = getNpcPose(keeper, 1440 + 12 * 60);
    expect(pose).toEqual(getNpcPose(keeper, 12 * 60));
  });
});