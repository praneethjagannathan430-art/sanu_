import * as THREE from 'three';
import type {
  AABBCollider,
  CircleCollider,
  InteractableInfo,
  WorldBounds,
} from '../../types/world';

export interface BuiltWorld {
  group: THREE.Group;
  background: THREE.Color;
  fog: THREE.Fog | THREE.FogExp2;
  bounds: WorldBounds;
  boxes: AABBCollider[];
  circles: CircleCollider[];
  interactables: InteractableInfo[];
  clickTargets: THREE.Object3D[];
  walkableMeshes?: THREE.Object3D[];
  cherryTargets: { x: number; z: number }[];
  bedTarget?: { x: number; y: number; z: number };
  update: (dt: number, elapsed: number) => void;
  onAction?: (action: string, payload?: unknown) => void;
  dispose: () => void;
}

export function disposeGroupResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => materials.add(m));
      } else {
        materials.add(mesh.material);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
