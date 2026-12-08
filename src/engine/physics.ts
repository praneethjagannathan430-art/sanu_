import type {
  AABBCollider,
  CherryBehavior,
  CircleCollider,
  InteractableInfo,
  Vec2,
  WorldBounds,
  WorldId,
  WorldMeta,
} from '../types/world';

export const WORLD_ORDER: WorldId[] = ['bedroom', 'garden', 'cottage', 'birthday'];

export const WORLD_META: Record<WorldId, WorldMeta> = {
  bedroom: {
    id: 'bedroom',
    order: 1,
    title: 'The Rainy Bedroom',
    subtitle: 'Soft rain on the glass, warm lamp light',
    objectiveLabel: 'Starlight Keepsakes',
    spawn: { x: -0.35, z: 0.95, yaw: Math.PI - 0.2 },
    cherrySpawn: { x: -1.45, z: -2.55, behavior: 'sleeping' },
  },
  garden: {
    id: 'garden',
    order: 2,
    title: 'The Little Garden',
    subtitle: 'Dappled sunlight, gentle breeze, and wildflowers',
    objectiveLabel: 'Golden Butterflies',
    spawn: { x: 0, z: 6.2, yaw: Math.PI },
    cherrySpawn: { x: 1.1, z: 4.8, behavior: 'idle' },
  },
  cottage: {
    id: 'cottage',
    order: 3,
    title: 'The Little Cottage',
    subtitle: 'Crackling hearth, timber warmth, quiet rest',
    objectiveLabel: 'Hearth Keepsakes',
    spawn: { x: 1.25, z: 1.45, yaw: Math.PI + 0.25 },
    cherrySpawn: { x: -1.05, z: -1.75, behavior: 'sitting' },
  },
  birthday: {
    id: 'birthday',
    order: 4,
    title: 'The Birthday Garden',
    subtitle: 'January 16, 2027 — Golden sunset & lanterns',
    objectiveLabel: 'Sunset Wishes',
    spawn: { x: 0, z: 2.8, yaw: Math.PI },
    cherrySpawn: { x: 1.5, z: 0.9, behavior: 'sitting' },
  },
};

export const BIRTHDAY_MESSAGE = `Happy Birthday, Sania! ❤️

I hope this little world brings you a few moments of happiness, peace, and a smile.

May you always find beautiful things in the simplest moments — rainy afternoons, peaceful walks, unexpected little adventures, and the company of your favourite little companion.

And of course, Cherry deserves a special mention for being the sweetest little troublemaker.

Keep dreaming, keep smiling, and never lose that beautiful appreciation for the little things.

Have the loveliest birthday!`;

export function clampToBounds(pos: Vec2, bounds: WorldBounds, radius = 0.42): Vec2 {
  return {
    x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, pos.x)),
    z: Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, pos.z)),
  };
}

export function resolveAABBCollisions(
  pos: Vec2,
  radius: number,
  boxes: readonly AABBCollider[],
): Vec2 {
  let x = pos.x;
  let z = pos.z;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const closestX = Math.max(b.minX, Math.min(x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        x += (dx / dist) * overlap;
        z += (dz / dist) * overlap;
      } else {
        // Inside AABB: push out along nearest edge
        const leftPen = Math.abs(x - b.minX);
        const rightPen = Math.abs(b.maxX - x);
        const topPen = Math.abs(z - b.minZ);
        const bottomPen = Math.abs(b.maxZ - z);
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) x = b.minX - radius;
        else if (minPen === rightPen) x = b.maxX + radius;
        else if (minPen === topPen) z = b.minZ - radius;
        else z = b.maxZ + radius;
      }
    }
  }

  return { x, z };
}

export function resolveCircleCollisions(
  pos: Vec2,
  radius: number,
  circles: readonly CircleCollider[],
): Vec2 {
  let x = pos.x;
  let z = pos.z;

  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const minDist = radius + c.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        x += minDist;
      }
    }
  }

  return { x, z };
}

export function resolvePlayerMovement(
  current: Vec2,
  desiredDelta: Vec2,
  radius: number,
  bounds: WorldBounds,
  boxes: readonly AABBCollider[],
  circles: readonly CircleCollider[],
): Vec2 {
  const next = {
    x: current.x + desiredDelta.x,
    z: current.z + desiredDelta.z,
  };
  const afterBoxes = resolveAABBCollisions(next, radius, boxes);
  const afterCircles = resolveCircleCollisions(afterBoxes, radius, circles);
  return clampToBounds(afterCircles, bounds, radius);
}

export function resolveGroundTapTarget(
  tapPoint: Vec2,
  bounds: WorldBounds,
  radius: number,
  boxes: readonly AABBCollider[],
  circles: readonly CircleCollider[],
): Vec2 {
  const afterBoxes = resolveAABBCollisions(tapPoint, radius, boxes);
  const afterCircles = resolveCircleCollisions(afterBoxes, radius, circles);
  return clampToBounds(afterCircles, bounds, radius);
}

export function findNearestInteractable(
  playerPos: Vec2,
  interactables: readonly InteractableInfo[],
): InteractableInfo | null {
  let best: InteractableInfo | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < interactables.length; i++) {
    const item = interactables[i];
    const dx = playerPos.x - item.x;
    const dz = playerPos.z - item.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= item.radius * item.radius && distSq < bestDistSq) {
      best = item;
      bestDistSq = distSq;
    }
  }

  return best;
}

export function computeMovementVector(
  inputForward: number,
  inputRight: number,
  cameraYaw: number,
): Vec2 {
  const len = Math.hypot(inputForward, inputRight);
  if (len < 1e-4) {
    return { x: 0, z: 0 };
  }
  const nf = inputForward / Math.max(1, len);
  const nr = inputRight / Math.max(1, len);

  // Camera looks toward (-sin(yaw), -cos(yaw))
  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  return {
    x: forwardX * nf + rightX * nr,
    z: forwardZ * nf + rightZ * nr,
  };
}

export interface CherryAIInput {
  worldId: WorldId;
  currentBehavior: CherryBehavior;
  cherryPos: Vec2;
  playerPos: Vec2;
  distToPlayer: number;
  timerRemaining: number;
  rngValue: number;
}

export interface CherryAIDecision {
  nextBehavior: CherryBehavior;
  duration: number;
}

export function decideNextCherryBehavior(input: CherryAIInput): CherryAIDecision {
  const { worldId, currentBehavior, distToPlayer, rngValue } = input;

  if (currentBehavior === 'waking') {
    return { nextBehavior: 'stretching', duration: 1.6 };
  }
  if (currentBehavior === 'stretching') {
    return { nextBehavior: 'idle', duration: 2.5 };
  }
  if (currentBehavior === 'petted' || currentBehavior === 'pouncing') {
    return { nextBehavior: 'sitting', duration: 3.5 };
  }
  if (currentBehavior === 'chasing') {
    return { nextBehavior: 'sitting', duration: 3.0 };
  }
  if (currentBehavior === 'grooming') {
    return { nextBehavior: 'idle', duration: 3.2 };
  }

  // In the birthday garden, Cherry stays happily near the cake/player
  if (worldId === 'birthday') {
    if (distToPlayer > 4.2) {
      return { nextBehavior: 'following', duration: 3.5 };
    }
    if (rngValue < 0.25) {
      return { nextBehavior: 'grooming', duration: 3.0 };
    }
    return rngValue < 0.62
      ? { nextBehavior: 'sitting', duration: 4.5 }
      : { nextBehavior: 'idle', duration: 3.5 };
  }

  // In the garden, Cherry likes to follow Sania or explore
  if (worldId === 'garden') {
    if (distToPlayer > 3.6) {
      return { nextBehavior: 'following', duration: 4.0 };
    }
    if (rngValue < 0.25) {
      return { nextBehavior: 'chasing', duration: 4.5 };
    }
    if (rngValue < 0.55) {
      return { nextBehavior: 'walking', duration: 3.8 };
    }
    if (rngValue < 0.72) {
      return { nextBehavior: 'grooming', duration: 3.0 };
    }
    if (rngValue < 0.9) {
      return { nextBehavior: 'sitting', duration: 4.0 };
    }
    return { nextBehavior: 'idle', duration: 3.0 };
  }

  // Indoor scenes (bedroom, cottage): calm, cozy pace
  if (currentBehavior === 'sleeping') {
    // Stay sleeping until Sania interacts or occasionally stir softly
    return { nextBehavior: 'sleeping', duration: 8.0 };
  }

  if (distToPlayer > 3.2 && rngValue < 0.5) {
    return { nextBehavior: 'following', duration: 3.5 };
  }
  if (rngValue < 0.32) {
    return { nextBehavior: 'walking', duration: 3.6 };
  }
  if (rngValue < 0.52) {
    return { nextBehavior: 'grooming', duration: 3.2 };
  }
  if (rngValue < 0.76) {
    return { nextBehavior: 'sitting', duration: 5.0 };
  }
  if (rngValue < 0.9) {
    return { nextBehavior: 'idle', duration: 3.5 };
  }
  return { nextBehavior: 'sleeping', duration: 7.0 };
}

export function getNextWorldId(current: WorldId): WorldId {
  const idx = WORLD_ORDER.indexOf(current);
  return WORLD_ORDER[(idx + 1) % WORLD_ORDER.length];
}

export function getPrevWorldId(current: WorldId): WorldId {
  const idx = WORLD_ORDER.indexOf(current);
  return WORLD_ORDER[(idx - 1 + WORLD_ORDER.length) % WORLD_ORDER.length];
}

export function computeResponsiveFov(aspect: number, baseFov = 50): number {
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 0.9) return baseFov;
  const widened = baseFov + (0.9 - aspect) * 26;
  return Math.min(64, Math.max(baseFov, widened));
}

