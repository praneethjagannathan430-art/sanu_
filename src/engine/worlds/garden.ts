import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import { disposeGroupResources, type BuiltWorld } from './types';

function createGardenSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(62, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenithColor: { value: new THREE.Color(0x9bd0ef) },
      midColor: { value: new THREE.Color(0xcdeaf6) },
      horizonColor: { value: new THREE.Color(0xf3f5df) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform vec3 zenithColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
        col = mix(col, zenithColor, smoothstep(0.25, 0.85, h));
        float sunDot = max(dot(dir, normalize(vec3(0.52, 0.58, 0.42))), 0.0);
        col += vec3(1.0, 0.96, 0.84) * pow(sunDot, 10.0) * 0.28;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function createGardenTree(
  trunkMat: THREE.Material,
  leafMats: THREE.Material[],
  shadowTex: THREE.Texture,
  scale: number,
): THREE.Group {
  const tree = new THREE.Group();
  const rootFlare = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26 * scale, 0.42 * scale, 0.36 * scale, 10),
    trunkMat,
  );
  rootFlare.position.y = 0.18 * scale;
  rootFlare.castShadow = true;
  rootFlare.receiveShadow = true;
  tree.add(rootFlare);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17 * scale, 0.28 * scale, 2.15 * scale, 10),
    trunkMat,
  );
  trunk.position.y = 1.18 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2 * scale, 3.2 * scale),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  tree.add(shadowDisc);

  const offsets = [
    [0, 2.65, 0, 1.18],
    [-0.74, 2.24, 0.36, 0.88],
    [0.74, 2.34, -0.32, 0.9],
    [0.16, 3.26, 0.26, 0.8],
    [-0.24, 2.45, -0.68, 0.84],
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
  const background = new THREE.Color(0xdcefdc);
  const fog = new THREE.FogExp2(0xdfeed8, 0.0125);

  group.add(createGardenSkyDome());

  // Sunlit outdoor lighting
  const hemi = new THREE.HemisphereLight(0xf3faff, 0x567442, 0.62);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1cc, 1.18);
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

  // Expansive meadow terrain (extends far into sunlit horizon, no artificial box walls)
  const meadow = new THREE.Mesh(
    new THREE.CircleGeometry(52, 48),
    new THREE.MeshStandardMaterial({
      map: textures.grassMeadow,
      bumpMap: textures.stoneBump,
      bumpScale: 0.022,
      color: 0xbcd4b2,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  meadow.rotation.x = -Math.PI / 2;
  meadow.receiveShadow = true;
  group.add(meadow);

  // Curved stepping stone walking path
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stonePath,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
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
    bumpMap: textures.woodBump,
    bumpScale: 0.015,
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
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6f4e37,
    bumpMap: textures.barkBump,
    bumpScale: 0.035,
    roughness: 0.9,
  });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x67a057, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x7db76a, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x578c4b, roughness: 0.84 }),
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
    const t = createGardenTree(trunkMat, leafMats, textures.contactShadow, sc);
    t.position.set(tx, 0, tz);
    group.add(t);
    animatedTrees.push(t);
    circles.push({ x: tx, z: tz, radius: 0.48 * sc });
  }

  // Outer lush ring of trees framing the sunlit meadow horizon
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const dist = 13.4 + (i % 3) * 2.4;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    const t = createGardenTree(
      trunkMat,
      leafMats,
      textures.contactShadow,
      1.25 + (i % 3) * 0.25,
    );
    t.position.set(tx, 0, tz);
    group.add(t);
  }

  // Wooden Garden Arch Trellis over northern stone path (-5.8) with climbing blossoms & hanging lanterns
  const archGroup = new THREE.Group();
  archGroup.position.set(0.15, 0, -5.8);
  const archPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.55, 10), benchWood);
  archPostL.position.set(-1.15, 1.28, 0);
  archPostL.castShadow = true;
  const archPostR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.55, 10), benchWood);
  archPostR.position.set(1.15, 1.28, 0);
  archPostR.castShadow = true;
  const archBow = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.08, 10, 22, Math.PI),
    benchWood,
  );
  archBow.position.set(0, 2.45, 0);
  archBow.castShadow = true;
  archGroup.add(archPostL, archPostR, archBow);
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x568a4d, roughness: 0.8 });
  const archBloomMat = new THREE.MeshStandardMaterial({ color: 0xf9b8cc, roughness: 0.58 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * Math.PI;
    const bx = Math.cos(a) * 1.18;
    const by = 2.45 + Math.sin(a) * 1.18;
    const vine = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), vineMat);
    vine.position.set(bx, by, 0);
    archGroup.add(vine);
    if (i % 2 === 0) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), archBloomMat);
      fl.position.set(bx * 0.94, by + 0.07, 0.09);
      archGroup.add(fl);
    }
  }
  // Two warm glowing paper lanterns hung inside the arch bow
  for (const lx of [-0.62, 0.62]) {
    const chord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6),
      ironMat,
    );
    chord.position.set(lx, 3.16, 0);
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe4ad }),
    );
    shade.scale.set(1, 1.25, 1);
    shade.position.set(lx, 2.94, 0);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowOrb,
        color: 0xffd28c,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.set(lx, 2.94, 0);
    halo.scale.set(0.42, 0.42, 1);
    archGroup.add(chord, shade, halo);
  }
  group.add(archGroup);
  circles.push({ x: -1.0, z: -5.8, radius: 0.25 }, { x: 1.3, z: -5.8, radius: 0.25 });

  // Rippling Lily Pond + Glowing Stone Lantern + Swaying Cattails at (-3.7, 0.9)
  const pondGroup = new THREE.Group();
  pondGroup.position.set(-3.7, 0, 0.9);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5ea8ba,
    emissive: 0x1e4c5a,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(1.22, 28), waterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.y = 0.03;
  pondWater.receiveShadow = true;
  pondGroup.add(pondWater);

  // River pebbles ringing the pond
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0x8e8b82,
    bumpMap: textures.stoneBump,
    bumpScale: 0.02,
    roughness: 0.86,
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.03, 10, 8), pebbleMat);
    stone.scale.set(1.2, 0.55, 1.0);
    stone.position.set(Math.cos(a) * 1.24, 0.05, Math.sin(a) * 1.24);
    stone.castShadow = true;
    stone.receiveShadow = true;
    pondGroup.add(stone);
  }

  // Swaying bank cattails & reeds
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4e7e42, roughness: 0.8 });
  const cattailHeadMat = new THREE.MeshStandardMaterial({ color: 0x6b4228, roughness: 0.9 });
  const reedGroups: THREE.Group[] = [];
  for (const [rx, rz] of [
    [-1.12, 0.62],
    [-0.95, 0.82],
    [1.14, -0.58],
    [0.98, -0.78],
  ]) {
    const rg = new THREE.Group();
    rg.position.set(rx, 0, rz);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.82, 6), reedMat);
    stalk.position.y = 0.41;
    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.14, 4, 8), cattailHeadMat);
    head.position.y = 0.72;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.008), reedMat);
    blade.position.set(0.05, 0.28, 0);
    blade.rotation.z = -0.18;
    rg.add(stalk, head, blade);
    pondGroup.add(rg);
    reedGroups.push(rg);
  }

  // Lily pads & lotus blossoms
  const padMat = new THREE.MeshStandardMaterial({ color: 0x5f9952, roughness: 0.72 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xfac8d8, roughness: 0.5 });
  const lilyPads: THREE.Mesh[] = [];
  const padCoords: [number, number, number][] = [
    [-0.38, -0.32, 0.22],
    [0.42, 0.24, 0.19],
    [-0.15, 0.52, 0.17],
    [0.28, -0.48, 0.21],
  ];
  for (let i = 0; i < padCoords.length; i++) {
    const [px, pz, pr] = padCoords[i];
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.02, 14, 1, false, 0, Math.PI * 1.85), padMat);
    pad.position.set(px, 0.042, pz);
    pad.rotation.y = i * 1.4;
    pondGroup.add(pad);
    lilyPads.push(pad);
    if (i % 2 === 0) {
      const lotus = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), lotusMat);
      lotus.position.set(px, 0.085, pz);
      pondGroup.add(lotus);
    }
  }

  // Traditional Japanese-inspired Stone Garden Lantern with glowing core
  const sLantern = new THREE.Group();
  sLantern.position.set(-1.18, 0, -0.78);
  const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 6), pebbleMat);
  sBase.position.y = 0.21;
  sBase.castShadow = true;
  const sCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xffe4a8 }),
  );
  sCore.position.y = 0.51;
  const sRoof = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 6), pebbleMat);
  sRoof.position.y = 0.68;
  sRoof.castShadow = true;
  const sHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowOrb,
      color: 0xffd58f,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sHalo.position.y = 0.51;
  sHalo.scale.set(0.55, 0.55, 1);
  sLantern.add(sBase, sCore, sRoof, sHalo);
  pondGroup.add(sLantern);

  // Expanding concentric pond ripple rings
  const rippleRings: THREE.Mesh[] = [];
  const rippleMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: 0xdff7ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.22, 28), rm);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.y = 0.046;
    pondGroup.add(rMesh);
    rippleRings.push(rMesh);
    rippleMats.push(rm);
  }
  group.add(pondGroup);
  circles.push({ x: -3.7, z: 0.9, radius: 1.35 });

  // Soft warm golden sunlight shafts filtering down through trees
  const sunbeamMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c4,
    transparent: true,
    opacity: 0.014,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  for (const [bx, bz] of [
    [-1.4, -0.8],
    [1.8, 1.5],
    [0.2, -3.6],
  ]) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.6, 6.2, 12, 1, true), sunbeamMat);
    beam.position.set(bx, 3.0, bz);
    beam.rotation.z = -0.22;
    beam.rotation.x = 0.14;
    group.add(beam);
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

  const pondProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.3, 0.7, 14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  pondProxy.position.set(-3.7, 0.35, 0.9);
  pondProxy.userData = { interactId: 'pond' };

  group.add(benchProxy, flowerProxy, butterflyProxy, pondProxy);

  let pondRippleTimer = -1;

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
      {
        id: 'pond',
        label: 'Lily Pond',
        actionHint: 'Send ripples across the pond',
        x: -2.9,
        y: 0.45,
        z: 0.9,
        radius: 2.25,
      },
    ],
    clickTargets: [benchProxy, flowerProxy, butterflyProxy, pondProxy],
    walkableMeshes: [meadow],
    cherryTargets: [
      { x: -1.0, z: -1.1 },
      { x: 1.5, z: 1.2 },
      { x: 0.3, z: 2.8 },
      { x: -2.1, z: 2.2 },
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
      } else if (action === 'ripple_pond') {
        pondRippleTimer = 0;
      }
    },
    update: (dt: number, elapsed: number) => {
      // Gentle tree & pond reed sway in breeze
      for (let i = 0; i < animatedTrees.length; i++) {
        animatedTrees[i].rotation.z = Math.sin(elapsed * 0.9 + i * 1.4) * 0.018;
      }
      for (let i = 0; i < reedGroups.length; i++) {
        reedGroups[i].rotation.z = Math.sin(elapsed * 1.6 + i * 0.9) * 0.045;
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

      // Gentle lily pad bob + expanding pond ripples
      for (let i = 0; i < lilyPads.length; i++) {
        lilyPads[i].position.y = 0.042 + Math.sin(elapsed * 1.9 + i * 1.3) * 0.006;
        lilyPads[i].rotation.z = Math.sin(elapsed * 1.2 + i) * 0.03;
      }
      if (pondRippleTimer >= 0) {
        pondRippleTimer += dt;
        let active = false;
        for (let i = 0; i < rippleRings.length; i++) {
          const rt = pondRippleTimer - i * 0.28;
          if (rt > 0 && rt < 1.8) {
            active = true;
            const prog = rt / 1.8;
            rippleRings[i].scale.setScalar(1 + prog * 4.2);
            rippleMats[i].opacity = (1 - prog) * 0.65;
          } else {
            rippleMats[i].opacity = 0;
          }
        }
        if (!active && pondRippleTimer > 2.4) {
          pondRippleTimer = -1;
        }
      }
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
