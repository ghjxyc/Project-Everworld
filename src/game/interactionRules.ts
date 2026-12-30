/**
 * Phase 05-A: combat-aware interaction rules (fixes KI-33).
 *
 * Phase 04-C resolved a single nearest interaction target and gated ALL E-key
 * interactions behind `playerCombat.phase === 'idle'`. That meant an active
 * enemy anywhere nearby (or the player's own swing/recoil) silently swallowed
 * the key press while the HUD still showed the prompt.
 *
 * The rules below keep the Phase 04-C priority/distance/id ordering untouched
 * and add an explicit policy per interaction kind:
 *
 * - `instant` (beacon / gate): world-state actions with no channel, menu, heal
 *   or reward shortcut. Allowed while an enemy is threatening, blocked only
 *   while the player is dead or mid action (attack / dodge / hurt).
 * - `read` (lore): opens a frozen-simulation text panel. Reading does not
 *   grant combat advantage (no heal, no loot, no escape), so it stays allowed
 *   under threat when the player is not mid action.
 * - `service` (npc / workbench / rest / resource / chest / ferry-lamp):
 *   timed channels, menus, healing or loot. Blocked while an enemy is actively
 *   threatening so the player cannot pause combat, heal to full, open a chest
 *   or walk away from AI rules through an interaction.
 *
 * The HUD prompt and the E-key executor both consume the same evaluation, so
 * what the HUD says is exactly what E does.
 */

import type { InteractionKind } from './interactables';

export type InteractionPolicy = 'instant' | 'read' | 'service';

export const INTERACTION_POLICY: Record<InteractionKind, InteractionPolicy> = {
  beacon: 'instant',
  gate: 'instant',
  lore: 'read',
  npc: 'service',
  workbench: 'service',
  rest: 'service',
  resource: 'service',
  chest: 'service',
  'ferry-lamp': 'service',
  tide: 'service',
  frostveil: 'service',
};

/** Player phases in which the player cannot start any interaction. */
export type InteractionPlayerPhase = 'idle' | 'attack' | 'dodge' | 'hurt' | 'dead';

export type InteractionBlockReason = 'dead' | 'busy' | 'combat' | null;

export interface InteractionCombatContext {
  playerPhase: InteractionPlayerPhase;
  /** Distance to the nearest hostile enemy that is aggro/alert/attacking, or null. */
  threatDistance: number | null;
  /** Enemies within this distance count as active combat threat. */
  threatRadius?: number;
}

export interface InteractionRuleResult {
  allowed: boolean;
  reason: InteractionBlockReason;
  /** True when an enemy is actively threatening within the threat radius. */
  inCombatThreat: boolean;
  policy: InteractionPolicy;
}

export const INTERACTION_THREAT_RADIUS = 8.5;

/** Suffix appended to the HUD prompt when the interaction is currently blocked. */
export const INTERACTION_BLOCK_SUFFIX: Record<Exclude<InteractionBlockReason, null>, string> = {
  dead: '（倒地无法行动）',
  busy: '（动作中）',
  combat: '（战斗中不可用）',
};

export function evaluateInteractionCombat(
  kind: InteractionKind,
  context: InteractionCombatContext,
): InteractionRuleResult {
  const policy = INTERACTION_POLICY[kind];
  const radius = context.threatRadius ?? INTERACTION_THREAT_RADIUS;
  const inCombatThreat =
    context.threatDistance !== null &&
    Number.isFinite(context.threatDistance) &&
    context.threatDistance <= radius;

  if (context.playerPhase === 'dead') {
    return { allowed: false, reason: 'dead', inCombatThreat, policy };
  }
  if (context.playerPhase !== 'idle') {
    return { allowed: false, reason: 'busy', inCombatThreat, policy };
  }
  if (policy === 'service' && inCombatThreat) {
    return { allowed: false, reason: 'combat', inCombatThreat, policy };
  }
  return { allowed: true, reason: null, inCombatThreat, policy };
}

/** HUD prompt text for an evaluated interaction (same text the HUD displays). */
export function formatInteractionPrompt(baseText: string, result: InteractionRuleResult): string {
  if (result.allowed || result.reason === null) return baseText;
  return `${baseText}${INTERACTION_BLOCK_SUFFIX[result.reason]}`;
}

/** Short user-facing explanation used when a blocked E press is rejected. */
export function describeInteractionBlock(reason: Exclude<InteractionBlockReason, null>): string {
  if (reason === 'combat') return '敌人正在逼近，战斗中无法使用这个交互。';
  if (reason === 'busy') return '当前动作尚未完成。';
  return '倒地状态下无法交互。';
}

/**
 * Phase 15-A: timed-channel movement cancellation. Movement keys held at the
 * moment the channel starts must not cancel it (walking up to a node and
 * pressing E used to abort on the very next frame); only movement pressed
 * after the keys were released does.
 */
export function updateGatherArming(armed: boolean, hasMovementAxes: boolean): boolean {
  return armed || !hasMovementAxes;
}

export function shouldCancelGatherForMove(armed: boolean, hasMovementAxes: boolean): boolean {
  return armed && hasMovementAxes;
}