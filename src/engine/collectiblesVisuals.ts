import * as THREE from 'three';
import type { CollectibleItem, Vec2, WorldId } from '../types/world';
import { computeMagneticPull, WORLD_COLLECTIBLES } from './gameplay';
import { disposeGroupResources } from './worlds/types';

interface CollectibleVisual {
  item: CollectibleItem;
  root: THREE.Group;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  ring?: THREE.Mesh;
  glowSprite?: THREE.Sprite;
  pos: Vec2;
  collected: boolean;
  popTimer: number;
}

export class CollectiblesVisualManager {
  public readonly group = new THREE.Group();
  private visuals: CollectibleVisual[] = [];

  public rebuildForWorld(
    worldId: WorldId,
    alreadyCollected: ReadonlySet<string>,
    glowOrb?: THREE.Texture,
  ): void {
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

      let glowSprite: THREE.Sprite | undefined;
      if (glowOrb) {
        const sMat = new THREE.SpriteMaterial({
          map: glowOrb,
          color: item.kind === 'butterfly' ? 0xffe49e : 0xffd18c,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        glowSprite = new THREE.Sprite(sMat);
        glowSprite.scale.set(0.75, 0.75, 1);
        root.add(glowSprite);
      }

      if (item.kind === 'butterfly') {
        const wingGeo = new THREE.PlaneGeometry(0.17, 0.21);
        const wingMat = new THREE.MeshStandardMaterial({
          color: 0xffd268,
          emissive: 0xffb340,
          emissiveIntensity: 0.55,
          roughness: 0.28,
          side: THREE.DoubleSide,
        });
        const wingL = new THREE.Mesh(wingGeo, wingMat);
        wingL.position.x = -0.085;
        const wingR = new THREE.Mesh(wingGeo, wingMat);
        wingR.position.x = 0.085;

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.015, 8, 22),
          new THREE.MeshBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0.72 }),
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
          glowSprite,
          pos: { x: item.x, z: item.z },
          collected: isDone,
          popTimer: 0,
        });
      } else {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.17, 0),
          new THREE.MeshStandardMaterial({
            color: 0xffe49e,
            emissive: 0xffb85c,
            emissiveIntensity: 0.82,
            roughness: 0.2,
            metalness: 0.25,
          }),
        );
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.018, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xffefc2, transparent: true, opacity: 0.85 }),
        );
        ring.rotation.x = Math.PI / 2.6;
        root.add(star, ring);
        this.group.add(root);
        this.visuals.push({
          item,
          root,
          ring,
          glowSprite,
          pos: { x: item.x, z: item.z },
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

  public update(dt: number, elapsed: number, playerPos?: Vec2): void {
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
        v.root.position.y = v.item.y + t * 0.95;
        v.root.scale.setScalar(1 + t * 0.65);
        v.root.rotation.y += dt * 9;
        continue;
      }

      if (playerPos) {
        v.pos = computeMagneticPull(v.pos, playerPos, 2.05, dt, 3.6);
      }

      if (v.glowSprite) {
        const pulse = 0.72 + Math.sin(elapsed * 3.2 + i) * 0.14;
        v.glowSprite.scale.set(pulse, pulse, 1);
      }

      if (v.item.kind === 'butterfly') {
        const phase = elapsed * 2.1 + i * 1.4;
        v.root.position.set(
          v.pos.x + Math.sin(phase) * 0.24,
          v.item.y + Math.sin(phase * 1.7) * 0.16,
          v.pos.z + Math.cos(phase * 0.9) * 0.24,
        );
        v.root.rotation.y = Math.cos(phase) * 0.9;
        const flap = Math.sin(elapsed * 18 + i) * 0.85;
        if (v.wingL && v.wingR) {
          v.wingL.rotation.y = flap;
          v.wingR.rotation.y = -flap;
        }
      } else {
        v.root.position.set(
          v.pos.x,
          v.item.y + Math.sin(elapsed * 2.4 + i) * 0.1,
          v.pos.z,
        );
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
