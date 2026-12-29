import { describe, expect, it } from 'vitest';
import { createPlayer } from '../src/game/player';

describe('PlayerController.setMaxStamina (Phase 03-D derived stamina ceiling)', () => {
  it('starts with a 100 stamina ceiling', () => {
    const player = createPlayer(0, 30, 0);
    expect(player.maxStamina).toBe(100);
    expect(player.stamina).toBe(100);
  });

  it('grants the positive delta when the ceiling grows and clamps on shrink', () => {
    const player = createPlayer(0, 30, 0);
    player.stamina = 40;
    player.setMaxStamina(108, true);
    expect(player.maxStamina).toBe(108);
    expect(player.stamina).toBe(48);
    player.stamina = 108;
    player.setMaxStamina(100, false);
    expect(player.maxStamina).toBe(100);
    expect(player.stamina).toBe(100);
    // A no-op ceiling change never grants stamina.
    player.stamina = 30;
    player.setMaxStamina(100, true);
    expect(player.stamina).toBe(30);
  });

  it('does not grant stamina on hydration (grantDelta = false) and clamps stale values', () => {
    const player = createPlayer(0, 30, 0);
    player.stamina = 100;
    player.setMaxStamina(106, false);
    expect(player.maxStamina).toBe(106);
    expect(player.stamina).toBe(100);
    player.setMaxStamina(90, false);
    expect(player.stamina).toBe(90);
  });

  it('sanitizes invalid ceilings to the base value', () => {
    const player = createPlayer(0, 30, 0);
    player.setMaxStamina(Number.NaN, false);
    expect(player.maxStamina).toBe(100);
    expect(player.stamina).toBeLessThanOrEqual(100);
  });
});