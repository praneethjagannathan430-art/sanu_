export type WorldId = 'bedroom' | 'garden' | 'cottage' | 'birthday';

export type AppMode = 'title' | 'playing' | 'paused';

export type CherryBehavior =
  | 'sleeping'
  | 'waking'
  | 'stretching'
  | 'idle'
  | 'sitting'
  | 'walking'
  | 'following'
  | 'petted'
  | 'chasing'
  | 'pouncing'
  | 'grooming';

export type SaniaExpression = 'calm' | 'happy' | 'shocked' | 'impressed';

export type SaniaAction =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'pet'
  | 'gasp'
  | 'cheer'
  | 'blow_wish'
  | 'scoop'
  | 'pour'
  | 'call'
  | 'toss'
  | 'dance';

export type BirthdayCakeStage = 'unlit' | 'lit' | 'wished';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractableInfo {
  id: string;
  label: string;
  actionHint: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface CollectibleItem {
  id: string;
  worldId: WorldId;
  kind: 'keepsake' | 'butterfly';
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
}

export interface StoryNote {
  id: string;
  title: string;
  body: string;
}

export interface WorldMeta {
  id: WorldId;
  order: number;
  title: string;
  subtitle: string;
  objectiveLabel: string;
  spawn: { x: number; z: number; yaw: number };
  cherrySpawn: { x: number; z: number; behavior: CherryBehavior };
}
