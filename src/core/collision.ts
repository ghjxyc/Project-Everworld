import { clamp } from './math';

export interface CircleCollider {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  kind: 'box';
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
}

export type Collider = CircleCollider | BoxCollider;

export interface CollisionResult {
  x: number;
  z: number;
  collided: boolean;
}

const resolveOnce = (
  x: number,
  z: number,
  radius: number,
  colliders: readonly Collider[],
): CollisionResult => {
  let resolvedX = x;
  let resolvedZ = z;
  let collided = false;

  for (const collider of colliders) {
    if (collider.kind === 'circle') {
      let dx = resolvedX - collider.x;
      let dz = resolvedZ - collider.z;
      let distance = Math.hypot(dx, dz);
      const minimum = radius + collider.radius;

      if (distance < minimum) {
        if (distance < 1e-6) {
          dx = 1;
          dz = 0;
          distance = 1;
        }
        const push = minimum - distance;
        resolvedX += (dx / distance) * push;
        resolvedZ += (dz / distance) * push;
        collided = true;
      }
      continue;
    }

    const closestX = clamp(resolvedX, collider.x - collider.halfX, collider.x + collider.halfX);
    const closestZ = clamp(resolvedZ, collider.z - collider.halfZ, collider.z + collider.halfZ);
    const inside = Math.abs(resolvedX - collider.x) <= collider.halfX && Math.abs(resolvedZ - collider.z) <= collider.halfZ;

    if (inside) {
      const left = resolvedX - (collider.x - collider.halfX);
      const right = collider.x + collider.halfX - resolvedX;
      const top = resolvedZ - (collider.z - collider.halfZ);
      const bottom = collider.z + collider.halfZ - resolvedZ;
      const minimumPenalty = Math.min(left, right, top, bottom);

      if (minimumPenalty === left) {
        resolvedX = collider.x - collider.halfX - radius;
      } else if (minimumPenalty === right) {
        resolvedX = collider.x + collider.halfX + radius;
      } else if (minimumPenalty === top) {
        resolvedZ = collider.z - collider.halfZ - radius;
      } else {
        resolvedZ = collider.z + collider.halfZ + radius;
      }
      collided = true;
      continue;
    }

    let dx = resolvedX - closestX;
    let dz = resolvedZ - closestZ;
    let distance = Math.hypot(dx, dz);

    if (distance < radius) {
      if (distance < 1e-6) {
        dx = 1;
        dz = 0;
        distance = 1;
      }
      const push = radius - distance;
      resolvedX += (dx / distance) * push;
      resolvedZ += (dz / distance) * push;
      collided = true;
    }
  }

  return { x: resolvedX, z: resolvedZ, collided };
};

export type BoundsProjector = (x: number, z: number, radius: number) => CollisionResult;

/**
 * Circle-vs-collider movement resolver with an injectable walkable-boundary
 * projector. The projector keeps the actor inside any custom region (circle,
 * union of shapes, etc.) after each collision pass.
 */
export function resolveCircleMovementInBounds(
  startX: number,
  startZ: number,
  deltaX: number,
  deltaZ: number,
  radius: number,
  colliders: readonly Collider[],
  projectBounds: BoundsProjector,
): CollisionResult {
  let x = startX + deltaX;
  let z = startZ + deltaZ;
  let collided = false;

  const initialProjection = projectBounds(x, z, radius);
  if (initialProjection.collided) {
    x = initialProjection.x;
    z = initialProjection.z;
    collided = true;
  }

  for (let pass = 0; pass < 2; pass += 1) {
    const result = resolveOnce(x, z, radius, colliders);
    x = result.x;
    z = result.z;
    collided = collided || result.collided;
  }

  // Keep the boundary constraint authoritative after obstacle push-out.
  const finalProjection = projectBounds(x, z, radius);
  if (finalProjection.collided) {
    x = finalProjection.x;
    z = finalProjection.z;
    collided = true;
  }

  return { x, z, collided };
}

export function resolveCircleMovement(
  startX: number,
  startZ: number,
  deltaX: number,
  deltaZ: number,
  radius: number,
  colliders: readonly Collider[],
  boundsRadius: number,
): CollisionResult {
  return resolveCircleMovementInBounds(
    startX,
    startZ,
    deltaX,
    deltaZ,
    radius,
    colliders,
    (x, z, bodyRadius) => {
      const radialDistance = Math.hypot(x, z);
      const maximum = boundsRadius - bodyRadius;
      if (radialDistance > maximum && radialDistance > 1e-6) {
        const scale = maximum / radialDistance;
        return { x: x * scale, z: z * scale, collided: true };
      }
      return { x, z, collided: false };
    },
  );
}