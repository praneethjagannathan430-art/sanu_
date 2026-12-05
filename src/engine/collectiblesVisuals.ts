import * as THREE from 'three';
import type { CollectibleItem, WorldId } from '../types/world';
import { WORLD_COLLECTIBLES } from './gameplay';
import { disposeGroupResources } from './worlds/types';

interface CollectibleVisual {
  item: CollectibleItem;
  root: THREE.Group;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  ring?: THREE.Mesh;
  collected: boolean;
  popTimer: number;
}

export class CollectiblesVisualManager {
  public readonly group = new THREE.Group();
  private visuals: CollectibleVisual[] = [];

  public rebuildForWorld(worldId: WorldId, alreadyCollected: ReadonlySet<string>): void {
    disposeGroupResources(this.group);
    this.group.clear();
    this.visuals = [];

    const items = WORLD_COLLECTIBLES.filter((c) => c.worldId === worldId);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isDone = alreadyCollected.has(item.id);
      const root = new THREE.Group();
      root.position.set(item.x, item.y, item.z);
      root.visible = !isDone;

      if (item.kind === 'butterfly') {
        const wingGeo = new THREE.PlaneGeometry(0.16, 0.2);
        const wingMat = new THREE.MeshStandardMaterial({
          color: 0xffd268,
          emissive: 0xffb340,
          emissiveIntensity: 0.45,
          roughness: 0.3,
          side: THREE.DoubleSide,
        });
        const wingL = new THREE.Mesh(wingGeo, wingMat);
        wingL.position.x = -0.08;
        const wingR = new THREE.Mesh(wingGeo, wingMat);
        wingR.position.x = 0.08;

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.26, 0.014, 8, 22),
          new THREE.MeshBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0.65 }),
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = -0.18;

        root.add(wingL, wingR, halo);
        this.group.add(root);
        this.visuals.push({
          item,
          root,
          wingL,
          wingR,
          ring: halo,
          collected: isDone,
          popTimer: 0,
        });
      } else {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.16, 0),
          new THREE.MeshStandardMaterial({
            color: 0xffe49e,
            emissive: 0xffb85c,
            emissiveIntensity: 0.72,
            roughness: 0.22,
            metalness: 0.2,
          }),
        );
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.26, 0.018, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xffefc2, transparent: true, opacity: 0.8 }),
        );
        ring.rotation.x = Math.PI / 2.6;
        root.add(star, ring);
        this.group.add(root);
        this.visuals.push({
          item,
          root,
          ring,
          collected: isDone,
          popTimer: 0,
        });
      }
    }
  }

  public markCollected(ids: string[]): void {
    const idSet = new Set(ids);
    for (const v of this.visuals) {
      if (idSet.has(v.item.id) && !v.collected) {
        v.collected = true;
        v.popTimer = 0.45;
      }
    }
  }

  public update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.visuals.length; i++) {
      const v = this.visuals[i];
      if (!v.root.visible) continue;

      if (v.collected) {
        v.popTimer -= dt;
        if (v.popTimer <= 0) {
          v.root.visible = false;
          continue;
        }
        const t = 1 - v.popTimer / 0.45;
        v.root.position.y = v.item.y + t * 0.9;
        v.root.scale.setScalar(1 + t * 0.55);
        v.root.rotation.y += dt * 8;
        continue;
      }

      if (v.item.kind === 'butterfly') {
        const phase = elapsed * 2.1 + i * 1.4;
        v.root.position.set(
          v.item.x + Math.sin(phase) * 0.28,
          v.item.y + Math.sin(phase * 1.7) * 0.16,
          v.item.z + Math.cos(phase * 0.9) * 0.28,
        );
        v.root.rotation.y = Math.cos(phase) * 0.9;
        const flap = Math.sin(elapsed * 18 + i) * 0.85;
        if (v.wingL && v.wingR) {
          v.wingL.rotation.y = flap;
          v.wingR.rotation.y = -flap;
        }
      } else {
        v.root.position.y = v.item.y + Math.sin(elapsed * 2.4 + i) * 0.1;
        v.root.rotation.y = elapsed * 1.6 + i;
        if (v.ring) {
          v.ring.rotation.z = elapsed * 1.4;
        }
      }
    }
  }

  public dispose(): void {
    disposeGroupResources(this.group);
    this.group.clear();
    this.visuals = [];
  }
}
