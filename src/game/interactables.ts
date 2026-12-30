/**
 * Phase 04-C unified interaction target resolver.
 *
 * Every E-key interactable in the world (beacons, gate, resource nodes,
 * stations, NPCs, wetland chests, lore props, ferry lamp post) is projected
 * into a candidate and resolved by this single pure function. The HUD prompt
 * and the E-key handler both use the returned target, so what is displayed is
 * exactly what is executed.
 */

export type InteractionKind =
  | 'beacon'
  | 'gate'
  | 'resource'
  | 'workbench'
  | 'rest'
  | 'npc'
  | 'chest'
  | 'lore'
  | 'ferry-lamp'
  | 'tide'
  | 'frostveil';

export interface InteractionCandidate {
  kind: InteractionKind;
  id: string;
  x: number;
  z: number;
  radius: number;
  /** Effective distance from the player; non-finite or negative values are ignored. */
  distance: number;
  /** HUD prompt text for this candidate. */
  text: string;
  /** Lower number wins when distances are within TIE_EPSILON. */
  priority?: number;
  /** Disabled candidates are ignored (e.g. already-opened chest). */
  enabled?: boolean;
}

export interface InteractionTarget {
  kind: InteractionKind;
  id: string;
  x: number;
  z: number;
  radius: number;
  distance: number;
  text: string;
  priority: number;
  /** True when the target was selected from a near-distance tie bucket. */
  tied: boolean;
}

/** Distances within 5 cm are treated as equal and resolved by priority + id. */
export const INTERACTION_TIE_EPSILON = 0.05;

export const INTERACTION_PRIORITY: Record<InteractionKind, number> = {
  beacon: 10,
  gate: 10,
  npc: 20,
  workbench: 20,
  rest: 20,
  lore: 30,
  'ferry-lamp': 30,
  tide: 35,
  frostveil: 28,
  chest: 40,
  resource: 50,
};

function compareCodePoint(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Selects exactly one interaction target, or null.
 *
 * 1. Drop disabled / out-of-range / non-finite candidates.
 * 2. Find the minimum distance.
 * 3. Keep candidates within `minDistance + TIE_EPSILON`.
 * 4. Pick the smallest priority, then the lexicographically smallest id.
 */
export function resolveInteractionTarget(
  candidates: readonly InteractionCandidate[],
): InteractionTarget | null {
  const eligible: Array<InteractionCandidate & { priority: number }> = [];
  for (const candidate of candidates) {
    if (candidate.enabled === false) continue;
    if (!Number.isFinite(candidate.distance) || !Number.isFinite(candidate.radius)) continue;
    if (candidate.distance < 0 || candidate.distance > candidate.radius) continue;
    const priority = candidate.priority ?? INTERACTION_PRIORITY[candidate.kind];
    eligible.push({ ...candidate, priority });
  }
  if (eligible.length === 0) return null;

  let minDistance = Number.POSITIVE_INFINITY;
  for (const candidate of eligible) {
    if (candidate.distance < minDistance) minDistance = candidate.distance;
  }

  const tiedBucket = eligible.filter(
    (candidate) => candidate.distance <= minDistance + INTERACTION_TIE_EPSILON + 1e-9,
  );
  tiedBucket.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const byId = compareCodePoint(a.id, b.id);
    if (byId !== 0) return byId;
    return a.distance - b.distance;
  });
  const chosen = tiedBucket[0]!;
  return {
    kind: chosen.kind,
    id: chosen.id,
    x: chosen.x,
    z: chosen.z,
    radius: chosen.radius,
    distance: chosen.distance,
    text: chosen.text,
    priority: chosen.priority,
    tied: tiedBucket.length > 1 && minDistance > 0,
  };
}

export function createInteractionCandidate(input: Omit<InteractionCandidate, 'priority'>): InteractionCandidate {
  return { ...input, priority: INTERACTION_PRIORITY[input.kind] };
}