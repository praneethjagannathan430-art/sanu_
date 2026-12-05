import type { CollectibleItem, Vec2, WorldId } from '../types/world';

export const WORLD_COLLECTIBLES: CollectibleItem[] = [
  // World 1: Rainy Bedroom (3 Starlight Keepsakes)
  { id: 'bed_k1', worldId: 'bedroom', kind: 'keepsake', x: -3.2, y: 0.75, z: -2.8, radius: 1.15, label: 'Rainy Memory' },
  { id: 'bed_k2', worldId: 'bedroom', kind: 'keepsake', x: -3.4, y: 0.75, z: 2.2, radius: 1.15, label: 'Warm Cocoa Charm' },
  { id: 'bed_k3', worldId: 'bedroom', kind: 'keepsake', x: 3.3, y: 0.75, z: 2.4, radius: 1.15, label: 'Sleepy Cat Ribbon' },

  // World 2: Little Garden (5 Golden Butterflies to catch)
  { id: 'gar_b1', worldId: 'garden', kind: 'butterfly', x: -2.8, y: 1.0, z: 3.4, radius: 1.35, label: 'Sunbeam Butterfly' },
  { id: 'gar_b2', worldId: 'garden', kind: 'butterfly', x: 2.8, y: 1.0, z: 2.6, radius: 1.35, label: 'Daisy Butterfly' },
  { id: 'gar_b3', worldId: 'garden', kind: 'butterfly', x: -3.6, y: 1.0, z: -2.8, radius: 1.35, label: 'Breeze Butterfly' },
  { id: 'gar_b4', worldId: 'garden', kind: 'butterfly', x: 3.4, y: 1.0, z: -2.4, radius: 1.35, label: 'Clover Butterfly' },
  { id: 'gar_b5', worldId: 'garden', kind: 'butterfly', x: 0.2, y: 1.0, z: -4.4, radius: 1.35, label: 'Meadow Monarch' },

  // World 3: Little Cottage (3 Hearth Keepsakes)
  { id: 'cot_k1', worldId: 'cottage', kind: 'keepsake', x: -3.5, y: 0.75, z: 2.3, radius: 1.15, label: 'Timber Bell' },
  { id: 'cot_k2', worldId: 'cottage', kind: 'keepsake', x: 3.3, y: 0.75, z: 2.2, radius: 1.15, label: 'Cinnamon Jar' },
  { id: 'cot_k3', worldId: 'cottage', kind: 'keepsake', x: 3.1, y: 0.75, z: -2.6, radius: 1.15, label: 'Misty Hill Leaf' },

  // World 4: Birthday Garden (3 Sunset Wishes)
  { id: 'bir_k1', worldId: 'birthday', kind: 'keepsake', x: -3.6, y: 0.85, z: 1.2, radius: 1.25, label: 'Lantern Spark' },
  { id: 'bir_k2', worldId: 'birthday', kind: 'keepsake', x: 3.6, y: 0.85, z: 1.2, radius: 1.25, label: 'Fairy Light Star' },
  { id: 'bir_k3', worldId: 'birthday', kind: 'keepsake', x: 0.0, y: 0.85, z: -3.2, radius: 1.25, label: 'Sunset Ribbon' },
];

export function checkCollectiblePickups(
  playerPos: Vec2,
  worldId: WorldId,
  alreadyCollected: ReadonlySet<string>,
  items: readonly CollectibleItem[] = WORLD_COLLECTIBLES,
): CollectibleItem[] {
  const newlyCollected: CollectibleItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.worldId !== worldId || alreadyCollected.has(item.id)) continue;
    const dx = playerPos.x - item.x;
    const dz = playerPos.z - item.z;
    if (dx * dx + dz * dz <= item.radius * item.radius) {
      newlyCollected.push(item);
    }
  }
  return newlyCollected;
}

export function getWorldCollectionProgress(
  worldId: WorldId,
  collectedIds: readonly string[],
  items: readonly CollectibleItem[] = WORLD_COLLECTIBLES,
): { collected: number; total: number } {
  const set = new Set(collectedIds);
  let total = 0;
  let collected = 0;
  for (let i = 0; i < items.length; i++) {
    if (items[i].worldId === worldId) {
      total++;
      if (set.has(items[i].id)) collected++;
    }
  }
  return { collected, total };
}

export function getTotalCollectionProgress(
  collectedIds: readonly string[],
  items: readonly CollectibleItem[] = WORLD_COLLECTIBLES,
): { collected: number; total: number } {
  const set = new Set(collectedIds);
  let collected = 0;
  for (let i = 0; i < items.length; i++) {
    if (set.has(items[i].id)) collected++;
  }
  return { collected, total: items.length };
}

export function computeParabolicArc(
  t: number,
  startY: number,
  endY: number,
  peakBoost: number,
): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return startY;
  if (clamped >= 1) return endY;
  const linear = startY + (endY - startY) * clamped;
  const arc = Math.sin(clamped * Math.PI) * peakBoost;
  return linear + arc;
}

export function easeOutBack(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return 0;
  if (clamped >= 1) return 1;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

export function computeMagneticPull(
  itemPos: Vec2,
  playerPos: Vec2,
  magnetRadius: number,
  dt: number,
  pullSpeed = 4.2,
): Vec2 {
  const dx = playerPos.x - itemPos.x;
  const dz = playerPos.z - itemPos.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= 1e-5 || dist > magnetRadius) {
    return itemPos;
  }
  const step = Math.min(dist, pullSpeed * Math.max(0, dt));
  return {
    x: itemPos.x + (dx / dist) * step,
    z: itemPos.z + (dz / dist) * step,
  };
}

export function applyMobileJoystickDeadzone(
  nx: number,
  ny: number,
  deadzone = 0.14,
): { x: number; y: number } {
  const mag = Math.hypot(nx, ny);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const clampedMag = Math.min(1, mag);
  const scaled = (clampedMag - deadzone) / (1 - deadzone);
  const smooth = scaled * (0.45 + 0.55 * scaled);
  return {
    x: (nx / mag) * smooth,
    y: (ny / mag) * smooth,
  };
}
