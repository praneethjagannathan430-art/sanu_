import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import { disposeGroupResources, type BuiltWorld } from './types';

function createGardenTree(
  trunkMat: THREE.Material,
  leafMats: THREE.Material[],
  scale: number,
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.32 * scale, 2.2 * scale, 10),
    trunkMat,
  );
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const offsets = [
    [0, 2.6, 0, 1.15],
    [-0.7, 2.2, 0.35, 0.85],
    [0.72, 2.3, -0.3, 0.88],
    [0.15, 3.2, 0.25, 0.78],
  ];
  offsets.forEach(([ox, oy, oz, r], idx) => {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(r * scale, 14, 12),
      leafMats[idx % leafMats.length],
    );
    crown.position.set(ox * scale, oy * scale, oz * scale);
    crown.castShadow = true;
    crown.receiveShadow = true;
    tree.add(crown);
  });
  return tree;
}

export function buildGardenWorld(
  textures: TextureLibrary,
  isSoftwareGl: boolean,
): BuiltWorld {
  const group = new THREE.Group();
  const background = new THREE.Color(0xcde2c9);
  const fog = new THREE.FogExp2(0xcde2c9, 0.026);

  // Sunlit outdoor lighting
  const hemi = new THREE.HemisphereLight(0xeef7ff, 0x617d4b, 0.95);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1cc, 1.85);
  sun.position.set(10, 15, 8);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 42;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  group.add(sun);

  // Expansive meadow terrain (extends far into horizon fog, no artificial box walls)
  const meadow = new THREE.Mesh(
    new THREE.CircleGeometry(48, 48),
    new THREE.MeshStandardMaterial({
      map: textures.grassMeadow,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  meadow.rotation.x = -Math.PI / 2;
  meadow.receiveShadow = true;
  group.add(meadow);

  // Curved stepping stone walking path
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stonePath,
    color: 0xffffff,
    roughness: 0.88,
  });
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const z = 7.2 - t * 14.0;
    const x = Math.sin(t * Math.PI * 1.4) * 1.5;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.05, 10), stoneMat);
    stone.scale.set(1.15 + (i % 2) * 0.2, 1, 0.85);
    stone.position.set(x, 0.025, z);
    stone.rotation.y = t * 0.7;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Wooden Garden Bench (composite 7-part mesh)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-2.3, 0, -1.6);
  benchGroup.rotation.y = 0.52;
  const benchWood = new THREE.MeshStandardMaterial({
    map: textures.woodFloor,
    color: 0xffffff,
    roughness: 0.68,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b403c,
    roughness: 0.45,
    metalness: 0.6,
  });
  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.56), ironMat);
    leg.position.set(lx, 0.24, 0);
    leg.castShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.08), ironMat);
    post.position.set(lx, 0.68, -0.25);
    post.rotation.x = -0.14;
    benchGroup.add(leg, post);
  }
  for (let s = 0; s < 3; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.06, 0.15), benchWood);
    slat.position.set(0, 0.48, -0.18 + s * 0.18);
    slat.castShadow = true;
    slat.receiveShadow = true;
    benchGroup.add(slat);
  }
  for (let b = 0; b < 2; b++) {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.05), benchWood);
    backSlat.position.set(0, 0.72 + b * 0.2, -0.26 - b * 0.03);
    backSlat.rotation.x = -0.14;
    backSlat.castShadow = true;
    benchGroup.add(backSlat);
  }
  group.add(benchGroup);

  // Natural perimeter trees & shade trees inside the garden
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.9 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x689d58, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0x7cb369, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x588b4b, roughness: 0.85 }),
  ];

  const innerTreeCoords: [number, number, number][] = [
    [-4.8, -4.5, 1.15],
    [4.6, -3.2, 1.25],
    [-5.5, 3.2, 1.05],
    [5.2, 3.8, 1.1],
    [0.4, -6.8, 1.35],
  ];
  const circles: { x: number; z: number; radius: number }[] = [];
  const animatedTrees: THREE.Group[] = [];

  for (const [tx, tz, sc] of innerTreeCoords) {
    const t = createGardenTree(trunkMat, leafMats, sc);
    t.position.set(tx, 0, tz);
    group.add(t);
    animatedTrees.push(t);
    circles.push({ x: tx, z: tz, radius: 0.48 * sc });
  }

  // Outer lush ring of trees framing the horizon
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2;
    const dist = 12.8 + (i % 3) * 2.2;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    const t = createGardenTree(trunkMat, leafMats, 1.2 + (i % 3) * 0.25);
    t.position.set(tx, 0, tz);
    group.add(t);
  }

  // Instanced wildflowers (180 blossoms with per-instance color variation)
  const flowerCount = 180;
  const stemGeo = new THREE.CylinderGeometry(0.015, 0.018, 0.24, 5);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x528043, roughness: 0.85 });
  const stemsInst = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);

  const petalGeo = new THREE.SphereGeometry(0.075, 8, 6);
  petalGeo.scale(1, 0.45, 1);
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const petalsInst = new THREE.InstancedMesh(petalGeo, petalMat, flowerCount);

  const flowerPalette = [
    new THREE.Color(0xf7b2c4),
    new THREE.Color(0xffe184),
    new THREE.Color(0xd5b8f2),
    new THREE.Color(0xfff5e8),
    new THREE.Color(0xf59d7a),
  ];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < flowerCount; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = 1.8 + ((i * 7.13) % 8.6);
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    const scale = 0.82 + ((i * 13) % 35) * 0.01;

    dummy.position.set(fx, 0.12 * scale, fz);
    dummy.scale.setScalar(scale);
    dummy.rotation.set(0, ang, 0);
    dummy.updateMatrix();
    stemsInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(fx, 0.24 * scale, fz);
    dummy.updateMatrix();
    petalsInst.setMatrixAt(i, dummy.matrix);
    petalsInst.setColorAt(i, flowerPalette[i % flowerPalette.length]);
  }
  stemsInst.computeBoundingSphere();
  petalsInst.computeBoundingSphere();
  if (petalsInst.instanceColor) petalsInst.instanceColor.needsUpdate = true;
  group.add(stemsInst, petalsInst);

  // Featured Flower Patch near path for interaction
  const patchCenter = new THREE.Vector3(2.4, 0, 1.2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 0.25 + (i % 3) * 0.18;
    const fHead = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.09, 0),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xf6a8bf : 0xffe07d,
        roughness: 0.6,
      }),
    );
    fHead.position.set(patchCenter.x + Math.cos(a) * r, 0.26, patchCenter.z + Math.sin(a) * r);
    const fStem = new THREE.Mesh(stemGeo, stemMat);
    fStem.position.set(fHead.position.x, 0.13, fHead.position.z);
    group.add(fHead, fStem);
  }

  // Dynamic Blooming Flower Buds that open joyfully as Sania walks past them
  const interactiveBuds: { mesh: THREE.Mesh; x: number; z: number; bloom: number }[] = [];
  const budGeo = new THREE.DodecahedronGeometry(0.11, 0);
  for (let i = 0; i < 20; i++) {
    const t = (i / 19);
    const z = 5.6 - t * 11.2;
    const side = i % 2 === 0 ? -1 : 1;
    const x = Math.sin(t * Math.PI * 1.4) * 1.5 + side * (1.15 + (i % 3) * 0.45);
    const bud = new THREE.Mesh(
      budGeo,
      new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0xf7a8c4 : i % 3 === 1 ? 0xffe07d : 0xdcb8f5,
        roughness: 0.55,
      }),
    );
    bud.position.set(x, 0.24, z);
    bud.scale.setScalar(0.45);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(x, 0.12, z);
    group.add(bud, stem);
    interactiveBuds.push({ mesh: bud, x, z, bloom: 0.45 });
  }

  // Animated Butterflies (3 pairs of fluttering wings)
  const butterflies: {
    root: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    baseX: number;
    baseZ: number;
    phase: number;
  }[] = [];
  const bColors = [0xffcf70, 0x99d4f7, 0xf7a4c4];
  const wingGeo = new THREE.PlaneGeometry(0.11, 0.14);
  for (let i = 0; i < 3; i++) {
    const bRoot = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({
      color: bColors[i],
      roughness: 0.4,
      side: THREE.DoubleSide,
    });
    const wingL = new THREE.Mesh(wingGeo, wMat);
    wingL.position.x = -0.055;
    const wingR = new THREE.Mesh(wingGeo, wMat);
    wingR.position.x = 0.055;
    bRoot.add(wingL, wingR);
    group.add(bRoot);
    butterflies.push({
      root: bRoot,
      wingL,
      wingR,
      baseX: i === 0 ? 1.8 : i === 1 ? -1.4 : 0.4,
      baseZ: i === 0 ? 1.4 : i === 1 ? 0.5 : -2.2,
      phase: i * 2.1,
    });
  }

  // Floating Golden Pollen Particles
  const pollenCount = 70;
  const pollenGeo = new THREE.SphereGeometry(0.025, 6, 6);
  const pollenMat = new THREE.MeshBasicMaterial({
    color: 0xfff0b3,
    transparent: true,
    opacity: 0.72,
  });
  const pollenInst = new THREE.InstancedMesh(pollenGeo, pollenMat, pollenCount);
  pollenInst.frustumCulled = false;
  const pollenSeeds = Array.from({ length: pollenCount }, (_, i) => ({
    x: (((i * 37) % 180) / 10) - 9,
    y: 0.4 + ((i * 23) % 30) / 10,
    z: (((i * 53) % 180) / 10) - 9,
    speed: 0.4 + (i % 5) * 0.12,
  }));
  group.add(pollenInst);

  // Drifting Blossom Petals in the garden breeze + Catch Burst
  const breezePetalCount = 36;
  const breezePetalInst = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.085, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xffc6d6, side: THREE.DoubleSide }),
    breezePetalCount,
  );
  breezePetalInst.frustumCulled = false;
  const breezeSeeds = Array.from({ length: breezePetalCount }, (_, i) => ({
    x: (((i * 41) % 180) / 10) - 9,
    y: 0.6 + ((i * 17) % 32) / 10,
    z: (((i * 67) % 180) / 10) - 9,
    speed: 0.55 + (i % 4) * 0.14,
  }));
  group.add(breezePetalInst);

  const catchBurstCount = 24;
  const catchBurstInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.045, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe494 }),
    catchBurstCount,
  );
  catchBurstInst.frustumCulled = false;
  catchBurstInst.visible = false;
  const catchBurstOrigin = new THREE.Vector3();
  const catchBurstDirs = Array.from({ length: catchBurstCount }, (_, i) => {
    const a = (i / catchBurstCount) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 1.4, 0.9 + (i % 3) * 0.45, Math.sin(a) * 1.4);
  });
  let catchBurstTimer = -1;
  group.add(catchBurstInst);

  // Interaction proxies
  const benchProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.1, 0.9),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  benchProxy.position.set(-2.3, 0.55, -1.6);
  benchProxy.rotation.y = 0.52;
  benchProxy.userData = { interactId: 'bench' };

  const flowerProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  flowerProxy.position.set(2.4, 0.35, 1.2);
  flowerProxy.userData = { interactId: 'flowers' };

  const butterflyProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  butterflyProxy.position.set(1.8, 0.9, 1.4);
  butterflyProxy.userData = { interactId: 'butterfly' };

  group.add(benchProxy, flowerProxy, butterflyProxy);

  return {
    group,
    background,
    fog,
    bounds: { minX: -9.5, maxX: 9.5, minZ: -9.5, maxZ: 9.5 },
    boxes: [{ minX: -3.25, maxX: -1.35, minZ: -2.25, maxZ: -0.95 }],
    circles,
    interactables: [
      {
        id: 'bench',
        label: 'Wooden Garden Bench',
        actionHint: 'Sit & rest with Cherry',
        x: -2.1,
        y: 0.9,
        z: -1.3,
        radius: 2.0,
      },
      {
        id: 'flowers',
        label: 'Wildflower Patch',
        actionHint: 'Admire the wildflowers',
        x: 2.4,
        y: 0.5,
        z: 1.2,
        radius: 1.8,
      },
      {
        id: 'butterfly',
        label: 'Sunlit Butterflies',
        actionHint: 'Let Cherry chase a butterfly',
        x: 1.8,
        y: 0.9,
        z: 1.4,
        radius: 2.2,
      },
    ],
    clickTargets: [benchProxy, flowerProxy, butterflyProxy],
    cherryTargets: [
      { x: -1.0, z: -1.1 },
      { x: 1.5, z: 1.2 },
      { x: 0.3, z: 2.8 },
      { x: -2.2, z: 2.0 },
      { x: 2.5, z: -2.4 },
    ],
    onAction: (action: string, payload?: unknown) => {
      if (action === 'bloom_near' && payload && typeof payload === 'object') {
        const p = payload as { x: number; z: number };
        for (let i = 0; i < interactiveBuds.length; i++) {
          const b = interactiveBuds[i];
          if (Math.hypot(p.x - b.x, p.z - b.z) < 2.2) {
            b.bloom = 1.28;
          }
        }
      } else if (action === 'catch_burst' && payload && typeof payload === 'object') {
        const p = payload as { x: number; z: number };
        catchBurstOrigin.set(p.x, 1.0, p.z);
        catchBurstTimer = 0;
        catchBurstInst.visible = true;
      }
    },
    update: (dt: number, elapsed: number) => {
      // Gentle tree sway in breeze
      for (let i = 0; i < animatedTrees.length; i++) {
        animatedTrees[i].rotation.z = Math.sin(elapsed * 0.9 + i * 1.4) * 0.018;
      }

      // Smoothly open bloomed flowers
      for (let i = 0; i < interactiveBuds.length; i++) {
        const b = interactiveBuds[i];
        const cur = b.mesh.scale.x;
        const next = THREE.MathUtils.damp(cur, b.bloom, 5, dt);
        b.mesh.scale.setScalar(next);
        b.mesh.rotation.y = elapsed * 0.6 + i;
      }

      // Butterfly flight paths
      for (let i = 0; i < butterflies.length; i++) {
        const b = butterflies[i];
        const t = elapsed * 1.15 + b.phase;
        b.root.position.set(
          b.baseX + Math.sin(t) * 1.2,
          0.95 + Math.sin(t * 2.3) * 0.25,
          b.baseZ + Math.cos(t * 0.8) * 1.1,
        );
        b.root.rotation.y = Math.cos(t) * 1.5;
        const flap = Math.sin(elapsed * 16 + b.phase) * 0.85;
        b.wingL.rotation.y = flap;
        b.wingR.rotation.y = -flap;
      }
      butterflyProxy.position.copy(butterflies[0].root.position);

      // Drift pollen particles
      for (let i = 0; i < pollenCount; i++) {
        const p = pollenSeeds[i];
        dummy.position.set(
          p.x + Math.sin(elapsed * p.speed + i) * 0.4,
          p.y + Math.cos(elapsed * p.speed * 0.7 + i) * 0.25,
          p.z + Math.cos(elapsed * p.speed + i) * 0.4,
        );
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        pollenInst.setMatrixAt(i, dummy.matrix);
      }
      pollenInst.instanceMatrix.needsUpdate = true;

      // Drifting blossom petals in the breeze
      for (let i = 0; i < breezePetalCount; i++) {
        const bp = breezeSeeds[i];
        const yLoop = 3.8 - ((elapsed * bp.speed + i * 0.7) % 3.6);
        dummy.position.set(
          bp.x + Math.sin(elapsed * 0.8 + i) * 1.2,
          yLoop,
          bp.z + Math.cos(elapsed * 0.6 + i) * 1.0,
        );
        dummy.rotation.set(elapsed * 1.5 + i, elapsed * 1.2, Math.sin(elapsed + i) * 0.6);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        breezePetalInst.setMatrixAt(i, dummy.matrix);
      }
      breezePetalInst.instanceMatrix.needsUpdate = true;

      // Butterfly catch spark burst
      if (catchBurstTimer >= 0) {
        catchBurstTimer += dt;
        const prog = catchBurstTimer / 1.1;
        const fade = Math.max(0, 1 - prog);
        for (let i = 0; i < catchBurstCount; i++) {
          const d = catchBurstDirs[i];
          dummy.position.set(
            catchBurstOrigin.x + d.x * prog,
            catchBurstOrigin.y + d.y * prog - 0.5 * prog * prog,
            catchBurstOrigin.z + d.z * prog,
          );
          dummy.scale.setScalar(fade * 1.25);
          dummy.rotation.set(elapsed * 4, elapsed * 3 + i, 0);
          dummy.updateMatrix();
          catchBurstInst.setMatrixAt(i, dummy.matrix);
        }
        catchBurstInst.instanceMatrix.needsUpdate = true;
        if (catchBurstTimer >= 1.1) {
          catchBurstTimer = -1;
          catchBurstInst.visible = false;
        }
      }
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
