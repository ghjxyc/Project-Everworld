/**
 * Phase 07-B lightweight wetland event rotation.
 *
 * One deterministic event per world day (`(day - 1) % 3`). It never moves,
 * removes or respawns enemies, never touches quest flags and never changes
 * combat rewards. The only player-facing affordance is an optional "tide
 * trace" interaction point that can be claimed once per world day for a small
 * resource bundle; the claim day is persisted in the existing save v6 wetland
 * slice so reloading or re-entering the wetland cannot double-claim.
 */
import type { SaveWetland } from './save';

export type WetlandEventKind = 'still-mist' | 'lantern-tide' | 'reed-bloom';

export interface WetlandEventDefinition {
  kind: WetlandEventKind;
  name: string;
  summary: string;
  site: { x: number; z: number };
  color: string;
  reward: { itemId: string; qty: number };
}

export const WETLAND_EVENT_ORDER: readonly WetlandEventKind[] = ['still-mist', 'lantern-tide', 'reed-bloom'];

const WETLAND_EVENTS: Record<WetlandEventKind, Omit<WetlandEventDefinition, 'kind'>> = {
  'still-mist': {
    name: '静雾低潮',
    summary: '湿地的雾贴着浅滩不散，水里浮着细碎的星屑。',
    site: { x: 4, z: 88 },
    color: '#9fe8ff',
    reward: { itemId: 'starlight-grass', qty: 2 },
  },
  'lantern-tide': {
    name: '灯潮',
    summary: '渡口方向的旧灯影顺着水线漂来，灯油气息比平日更重。',
    site: { x: -19.5, z: 88.6 },
    color: '#ffd08a',
    reward: { itemId: 'lamp-oil', qty: 1 },
  },
  'reed-bloom': {
    name: '芦花返青',
    summary: '东侧芦苇丛一夜返青，断折的苇叶间夹着冷木清香。',
    site: { x: 9, z: 86 },
    color: '#a6efcf',
    reward: { itemId: 'frostwood', qty: 2 },
  },
};

export function wetlandEventForDay(day: number): WetlandEventDefinition {
  const safeDay = Number.isFinite(day) && day >= 1 ? Math.floor(day) : 1;
  const kind = WETLAND_EVENT_ORDER[(safeDay - 1) % WETLAND_EVENT_ORDER.length]!;
  return { kind, ...WETLAND_EVENTS[kind] };
}

export function isWetlandEventClaimed(wetland: SaveWetland, day: number): boolean {
  return wetland.eventDay === day;
}

export interface WetlandEventClaimResult {
  ok: boolean;
  wetland: SaveWetland;
  reward?: { itemId: string; qty: number };
  reason?: 'already-claimed' | 'invalid-day';
}

/**
 * Pure claim bookkeeping. Inventory mutation is performed by the caller with
 * `addItem` first (atomic: addItem returns the original inventory on failure),
 * then this result is committed together with the new inventory in one state
 * update. Re-claiming on the same day is rejected with the original object.
 */
export function claimWetlandEvent(wetland: SaveWetland, day: number): WetlandEventClaimResult {
  if (!Number.isFinite(day) || day < 1) return { ok: false, wetland, reason: 'invalid-day' };
  const safeDay = Math.floor(day);
  if (wetland.eventDay === safeDay) return { ok: false, wetland, reason: 'already-claimed' };
  const event = wetlandEventForDay(safeDay);
  return {
    ok: true,
    wetland: {
      ...wetland,
      eventDay: safeDay,
      eventClaims: Math.max(0, wetland.eventClaims ?? 0) + 1,
    },
    reward: { ...event.reward },
  };
}

/** Normalises legacy v6 wetland slices that predate Phase 07-B. */
export function normalizeWetlandEvent(wetland: SaveWetland): SaveWetland {
  const rawDay = wetland.eventDay;
  const rawClaims = wetland.eventClaims;
  const day = typeof rawDay === 'number' && Number.isFinite(rawDay) && rawDay >= 0 ? Math.floor(rawDay) : 0;
  const claims = typeof rawClaims === 'number' && Number.isFinite(rawClaims) && rawClaims >= 0 ? Math.floor(rawClaims) : 0;
  if (day === rawDay && claims === rawClaims) return wetland;
  return { ...wetland, eventDay: day, eventClaims: claims };
}