export type AttributeKey =
  | 'maxHp'
  | 'maxStamina'
  | 'attack'
  | 'defense'
  | 'critChance'
  | 'critMultiplier'
  | 'moveSpeed'
  | 'attackSpeed';

export type Attributes = Record<AttributeKey, number>;

export interface AttributeModifier {
  id: string;
  stat: AttributeKey;
  mode: 'flat' | 'percent';
  value: number;
}

export interface AttackSpec {
  id: string;
  name: string;
  damageMultiplier: number;
  staminaCost: number;
  windup: number;
  active: number;
  recovery: number;
  range: number;
  arc: number;
  stagger: number;
  knockback: number;
  lunge: number;
}

export interface DamageInput {
  attack: number;
  defense: number;
  power: number;
  critChance: number;
  critMultiplier: number;
  rng?: () => number;
  variance?: number;
}

export interface DamageResult {
  amount: number;
  critical: boolean;
  raw: number;
  mitigated: number;
}

export const MIN_DAMAGE = 1;

export function deriveAttributes(base: Attributes, modifiers: readonly AttributeModifier[]): Attributes {
  const result: Attributes = { ...base };
  const percentTotals: Attributes = {
    maxHp: 0,
    maxStamina: 0,
    attack: 0,
    defense: 0,
    critChance: 0,
    critMultiplier: 0,
    moveSpeed: 0,
    attackSpeed: 0,
  };
  for (const modifier of modifiers) {
    if (modifier.mode === 'flat') {
      result[modifier.stat] += modifier.value;
    } else {
      percentTotals[modifier.stat] += modifier.value;
    }
  }
  for (const key of Object.keys(result) as AttributeKey[]) {
    result[key] = Math.max(0, result[key] * (1 + percentTotals[key]));
  }
  result.critChance = Math.min(1, result.critChance);
  result.maxHp = Math.max(1, Math.round(result.maxHp));
  result.maxStamina = Math.max(1, result.maxStamina);
  result.critMultiplier = Math.max(1, result.critMultiplier);
  return result;
}

/**
 * Deterministic mitigation curve: defense reduces damage with diminishing
 * returns instead of hard immunity, keeping low-level enemies relevant.
 */
export function mitigateDamage(raw: number, defense: number): number {
  const safeRaw = Math.max(0, raw);
  const safeDefense = Math.max(0, defense);
  const factor = 100 / (100 + safeDefense * 4);
  return Math.max(MIN_DAMAGE, safeRaw * factor);
}

export function calculateDamage(input: DamageInput): DamageResult {
  const rng = input.rng ?? Math.random;
  const variance = input.variance ?? 0.08;
  const base = Math.max(0, input.attack) * Math.max(0, input.power);
  if (base <= 0) {
    return { amount: 0, critical: false, raw: 0, mitigated: 0 };
  }
  const rolled = base * (1 + (rng() * 2 - 1) * variance);
  const critical = rng() < Math.min(1, Math.max(0, input.critChance));
  const raw = rolled * (critical ? Math.max(1, input.critMultiplier) : 1);
  const mitigated = mitigateDamage(raw, input.defense);
  return {
    amount: Math.max(MIN_DAMAGE, Math.round(mitigated)),
    critical,
    raw,
    mitigated,
  };
}

// Player combat kit. Timings are in seconds; arc/range are in radians/metres.
export const PLAYER_LIGHT_COMBO: readonly AttackSpec[] = [
  {
    id: 'light-1',
    name: '横斩',
    damageMultiplier: 1.0,
    staminaCost: 8,
    windup: 0.11,
    active: 0.12,
    recovery: 0.3,
    range: 2.75,
    arc: 1.65,
    stagger: 0.22,
    knockback: 0.55,
    lunge: 0.45,
  },
  {
    id: 'light-2',
    name: '回锋',
    damageMultiplier: 1.12,
    staminaCost: 9,
    windup: 0.1,
    active: 0.12,
    recovery: 0.32,
    range: 2.85,
    arc: 1.8,
    stagger: 0.26,
    knockback: 0.65,
    lunge: 0.5,
  },
  {
    id: 'light-3',
    name: '星坠',
    damageMultiplier: 1.55,
    staminaCost: 13,
    windup: 0.2,
    active: 0.16,
    recovery: 0.46,
    range: 3.05,
    arc: 1.35,
    stagger: 0.5,
    knockback: 1.6,
    lunge: 0.8,
  },
] as const;

export const PLAYER_HEAVY_ATTACK: AttackSpec = {
  id: 'heavy',
  name: '断星重斩',
  damageMultiplier: 2.15,
  staminaCost: 24,
  windup: 0.38,
  active: 0.17,
  recovery: 0.6,
  range: 3.2,
  arc: 1.15,
  stagger: 0.75,
  knockback: 2.2,
  lunge: 0.75,
};

export const DODGE_SPEC = {
  duration: 0.42,
  invulnerableStart: 0.04,
  invulnerableEnd: 0.3,
  speed: 9.2,
  staminaCost: 18,
  cooldown: 0.12,
} as const;

export interface PlayerBaseAttributes extends Attributes {
  maxHp: number;
  maxStamina: number;
}

export const PLAYER_BASE_ATTRIBUTES: PlayerBaseAttributes = {
  maxHp: 120,
  maxStamina: 100,
  attack: 18,
  defense: 6,
  critChance: 0.14,
  critMultiplier: 1.65,
  moveSpeed: 4.3,
  attackSpeed: 1,
};

/** Returns true when a target at (tx,tz) is inside a melee cone. */
export function isInsideAttackArc(
  originX: number,
  originZ: number,
  facingYaw: number,
  targetX: number,
  targetZ: number,
  range: number,
  arc: number,
  targetRadius = 0.45,
): boolean {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const distance = Math.hypot(dx, dz);
  if (distance > range + targetRadius) return false;
  if (distance < 0.001) return true;
  // Local forward is -Z: yaw 0 looks toward (0, -1).
  const forwardX = -Math.sin(facingYaw);
  const forwardZ = -Math.cos(facingYaw);
  const dot = (dx * forwardX + dz * forwardZ) / distance;
  return Math.acos(Math.max(-1, Math.min(1, dot))) <= arc * 0.5 + Math.atan2(targetRadius, Math.max(distance, 0.001));
}