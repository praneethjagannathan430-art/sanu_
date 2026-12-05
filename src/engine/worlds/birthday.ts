import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import { disposeGroupResources, type BuiltWorld } from './types';

function createSunsetSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(55, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x283054) },
      midColor: { value: new THREE.Color(0xb66b79) },
      horizonColor: { value: new THREE.Color(0xf6b374) },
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
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

export function buildBirthdayWorld(
  textures: TextureLibrary,
  isSoftwareGl: boolean,
): BuiltWorld {
  const group = new THREE.Group();
  const background = new THREE.Color(0xb87478);
  const fog = new THREE.FogExp2(0xb87478, 0.021);

  group.add(createSunsetSkyDome());

  // Golden Sunset Lighting
  const hemi = new THREE.HemisphereLight(0xffcfb3, 0x4b5c43, 0.9);
  group.add(hemi);

  const sunsetSun = new THREE.DirectionalLight(0xffb578, 2.0);
  sunsetSun.position.set(-10, 7.5, -14);
  sunsetSun.castShadow = !isSoftwareGl;
  sunsetSun.shadow.mapSize.set(1024, 1024);
  sunsetSun.shadow.camera.near = 1;
  sunsetSun.shadow.camera.far = 42;
  sunsetSun.shadow.camera.left = -13;
  sunsetSun.shadow.camera.right = 13;
  sunsetSun.shadow.camera.top = 13;
  sunsetSun.shadow.camera.bottom = -13;
  sunsetSun.shadow.bias = -0.0005;
  group.add(sunsetSun);

  const tableGlow = new THREE.PointLight(0xffcc88, 2.2, 8, 1.5);
  tableGlow.position.set(0, 2.1, 0);
  group.add(tableGlow);

  // Garden Meadow Ground
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(48, 48),
    new THREE.MeshStandardMaterial({
      map: textures.grassMeadow,
      color: 0xeedcc8,
      roughness: 0.9,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Stepping stone path leading to the birthday table
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stonePath,
    color: 0xffffff,
    roughness: 0.85,
  });
  for (let i = 0; i < 6; i++) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.05, 10), stoneMat);
    stone.position.set(Math.sin(i * 0.5) * 0.35, 0.025, 6.2 - i * 0.95);
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Surrounding Sunset Garden Trees & Wooden Fairy-Light Posts
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x557c4b, roughness: 0.85 });
  const postMat = new THREE.MeshStandardMaterial({
    map: textures.woodDark,
    color: 0xffffff,
    roughness: 0.7,
  });

  const postCoords: [number, number][] = [
    [-4.2, -3.2],
    [4.2, -3.2],
    [4.8, 2.4],
    [-4.8, 2.4],
  ];
  const circles: { x: number; z: number; radius: number }[] = [];

  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.3, 10), postMat);
    post.position.set(px, 1.65, pz);
    post.castShadow = true;
    group.add(post);
    circles.push({ x: px, z: pz, radius: 0.28 });
  }

  // Catenary fairy light strings connecting the 4 posts
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4a3 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b302a, roughness: 0.8 });
  const pairs: [[number, number], [number, number]][] = [
    [postCoords[0], postCoords[1]],
    [postCoords[1], postCoords[2]],
    [postCoords[2], postCoords[3]],
    [postCoords[3], postCoords[0]],
    [postCoords[0], postCoords[2]],
    [postCoords[1], postCoords[3]],
  ];

  const fairyBulbs: THREE.Mesh[] = [];
  for (const [[ax, az], [bx, bz]] of pairs) {
    const pts: THREE.Vector3[] = [];
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sag = Math.sin(t * Math.PI) * 0.58;
      pts.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(ax, bx, t),
          3.25 - sag,
          THREE.MathUtils.lerp(az, bz, t),
        ),
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.015, 6, false), cordMat);
    group.add(cord);

    for (let b = 1; b < steps; b += 2) {
      const p = curve.getPoint(b / steps);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bulbMat);
      bulb.position.copy(p);
      bulb.position.y -= 0.05;
      group.add(bulb);
      fairyBulbs.push(bulb);
    }
  }

  // Perimeter trees & flowering bushes
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const dist = 10.5 + (i % 3) * 2.1;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.2, 8), trunkMat);
    trunk.position.y = 1.1;
    const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 10), leafMat);
    crown1.position.y = 2.6;
    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), leafMat);
    crown2.position.set(-0.62, 2.25, 0.25);
    const crown3 = new THREE.Mesh(new THREE.SphereGeometry(0.88, 10, 8), leafMat);
    crown3.position.set(0.65, 2.35, -0.2);
    tree.add(trunk, crown1, crown2, crown3);
    group.add(tree);
  }

  // Instanced flower garden rings
  const flowerCount = 130;
  const petalInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.08, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    flowerCount,
  );
  const fColors = [
    new THREE.Color(0xf7b2c4),
    new THREE.Color(0xffdfa3),
    new THREE.Color(0xf59d7a),
    new THREE.Color(0xfff5ec),
  ];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < flowerCount; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = 3.2 + ((i * 5.7) % 5.6);
    dummy.position.set(Math.cos(ang) * rad, 0.14, Math.sin(ang) * rad);
    dummy.scale.set(1, 0.55, 1);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
    petalInst.setColorAt(i, fColors[i % fColors.length]);
  }
  petalInst.computeBoundingSphere();
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  group.add(petalInst);

  // Decorated Round Birthday Table at Center (0, 0, 0)
  const tableGroup = new THREE.Group();
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.78, 12), postMat);
  tableLeg.position.y = 0.39;
  tableLeg.castShadow = true;
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.18, 0.08, 28),
    postMat,
  );
  tableTop.position.y = 0.8;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;

  // Cream linen tablecloth
  const cloth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.21, 1.32, 0.32, 28),
    new THREE.MeshStandardMaterial({ color: 0xfbf3ea, roughness: 0.86 }),
  );
  cloth.position.y = 0.7;
  cloth.receiveShadow = true;
  tableGroup.add(tableLeg, tableTop, cloth);

  // Small decorative plates & flower vase
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.35 });
  for (const [px, pz] of [
    [-0.65, 0.45],
    [0.65, 0.45],
  ]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.03, 16), plateMat);
    plate.position.set(px, 0.87, pz);
    tableGroup.add(plate);
  }
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0xe6a59e, roughness: 0.3 }),
  );
  vase.position.set(-0.58, 0.98, -0.45);
  const vaseFlower = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf6b9c8, roughness: 0.7 }),
  );
  vaseFlower.position.set(-0.58, 1.14, -0.45);
  tableGroup.add(vase, vaseFlower);

  // Multi-Tiered Birthday Cake at Center of Table
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(0, 0.86, 0);

  const cakeStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.25, 0.09, 20),
    new THREE.MeshStandardMaterial({ color: 0xf4e8da, roughness: 0.25, metalness: 0.15 }),
  );
  cakeStand.position.y = 0.045;
  const tier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.37, 0.22, 24),
    new THREE.MeshStandardMaterial({ color: 0xfce9d8, roughness: 0.65 }),
  );
  tier1.position.y = 0.2;
  tier1.castShadow = true;
  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.25, 0.18, 22),
    new THREE.MeshStandardMaterial({ color: 0xf7cfd2, roughness: 0.62 }),
  );
  tier2.position.y = 0.4;
  tier2.castShadow = true;
  cakeGroup.add(cakeStand, tier1, tier2);

  // Frosting cherry berries around cake top
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd95f67, roughness: 0.35 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), berryMat);
    berry.position.set(Math.cos(a) * 0.2, 0.5, Math.sin(a) * 0.2);
    cakeGroup.add(berry);
  }

  // 5 Birthday Candles + Toggleable Flames
  const candleFlames: THREE.Mesh[] = [];
  const candleLight = new THREE.PointLight(0xffbe66, 0, 5, 1.8);
  candleLight.position.set(0, 0.72, 0);
  cakeGroup.add(candleLight);

  const candleMat = new THREE.MeshStandardMaterial({ color: 0xfff3d9, roughness: 0.5 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd066 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const cx = Math.cos(a) * 0.11;
    const cz = Math.sin(a) * 0.11;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.15, 8), candleMat);
    candle.position.set(cx, 0.56, cz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 8), flameMat);
    flame.position.set(cx, 0.67, cz);
    flame.visible = false;
    cakeGroup.add(candle, flame);
    candleFlames.push(flame);
  }
  tableGroup.add(cakeGroup);
  group.add(tableGroup);

  // Floating Warm Sky Lanterns
  const lanternCount = 10;
  const lanterns: { mesh: THREE.Group; baseX: number; baseY: number; baseZ: number; speed: number }[] = [];
  const lanternBodyMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: 0xff9f4d,
    emissiveIntensity: 0.9,
    roughness: 0.6,
  });
  for (let i = 0; i < lanternCount; i++) {
    const lGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 10), lanternBodyMat);
    lGroup.add(body);
    const ang = (i / lanternCount) * Math.PI * 2;
    const rad = 5.5 + (i % 3) * 2.4;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const by = 2.4 + (i % 4) * 1.1;
    lGroup.position.set(bx, by, bz);
    group.add(lGroup);
    lanterns.push({ mesh: lGroup, baseX: bx, baseY: by, baseZ: bz, speed: 0.35 + (i % 3) * 0.15 });
  }

  // Golden Fireflies + Wish Spark Burst Particles
  const fireflyCount = 65;
  const fireflyInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.032, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe69c }),
    fireflyCount,
  );
  fireflyInst.frustumCulled = false;
  const fireflySeeds = Array.from({ length: fireflyCount }, (_, i) => ({
    x: (((i * 43) % 160) / 10) - 8,
    y: 0.4 + ((i * 19) % 32) / 10,
    z: (((i * 61) % 160) / 10) - 8,
    phase: i * 0.7,
  }));
  group.add(fireflyInst);

  // Wish particles triggered when "Make a wish" is clicked
  const wishCount = 48;
  const wishInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.045, 0),
    new THREE.MeshBasicMaterial({ color: 0xffebad }),
    wishCount,
  );
  wishInst.frustumCulled = false;
  wishInst.visible = false;
  const wishParticles = Array.from({ length: wishCount }, (_, i) => ({
    x: 0,
    y: 1.5,
    z: 0,
    vx: Math.cos((i / wishCount) * Math.PI * 2) * (0.4 + (i % 4) * 0.25),
    vy: 1.1 + (i % 5) * 0.35,
    vz: Math.sin((i / wishCount) * Math.PI * 2) * (0.4 + (i % 4) * 0.25),
  }));
  group.add(wishInst);

  let candlesLit = false;
  let wishActive = false;
  let wishTimer = 0;

  // Cake Click Proxy
  const cakeProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.65, 0.9, 14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  cakeProxy.position.set(0, 1.25, 0);
  cakeProxy.userData = { interactId: 'cake' };
  group.add(cakeProxy);

  return {
    group,
    background,
    fog,
    bounds: { minX: -8.8, maxX: 8.8, minZ: -8.8, maxZ: 8.8 },
    boxes: [],
    circles: [...circles, { x: 0, z: 0, radius: 1.35 }],
    interactables: [
      {
        id: 'cake',
        label: 'Birthday Cake',
        actionHint: 'Light the birthday candles',
        x: 0,
        y: 1.4,
        z: 0,
        radius: 3.5,
      },
    ],
    clickTargets: [cakeProxy],
    cherryTargets: [
      { x: 1.4, z: 1.2 },
      { x: -1.4, z: 1.1 },
      { x: 0.8, z: 1.7 },
    ],
    onAction: (action: string) => {
      if (action === 'light_candles') {
        candlesLit = true;
        wishActive = false;
        candleFlames.forEach((f) => {
          f.visible = true;
        });
        candleLight.intensity = 2.6;
      } else if (action === 'make_wish') {
        candlesLit = false;
        wishActive = true;
        wishTimer = 0;
        wishInst.visible = true;
        candleFlames.forEach((f) => {
          f.visible = false;
        });
        candleLight.intensity = 0;
        for (let i = 0; i < wishCount; i++) {
          wishParticles[i].x = (Math.random() - 0.5) * 0.25;
          wishParticles[i].y = 1.52;
          wishParticles[i].z = (Math.random() - 0.5) * 0.25;
        }
      } else if (action === 'reset_cake') {
        candlesLit = false;
        wishActive = false;
        wishInst.visible = false;
        candleFlames.forEach((f) => {
          f.visible = false;
        });
        candleLight.intensity = 0;
      }
    },
    update: (dt: number, elapsed: number) => {
      // Candle flame flicker
      if (candlesLit) {
        candleLight.intensity = 2.4 + Math.sin(elapsed * 9) * 0.35;
        for (let i = 0; i < candleFlames.length; i++) {
          candleFlames[i].scale.y = 0.9 + Math.sin(elapsed * 11 + i) * 0.22;
        }
      }

      // Sky lanterns bob & drift gently upward
      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        l.mesh.position.y = l.baseY + Math.sin(elapsed * l.speed + i) * 0.45;
        l.mesh.position.x = l.baseX + Math.cos(elapsed * 0.4 + i) * 0.25;
        l.mesh.rotation.y = elapsed * 0.2 + i;
      }

      // Subtle fairy light pulse
      for (let i = 0; i < fairyBulbs.length; i++) {
        const s = 0.9 + Math.sin(elapsed * 2.5 + i * 0.5) * 0.14;
        fairyBulbs[i].scale.setScalar(s);
      }

      // Fireflies
      for (let i = 0; i < fireflyCount; i++) {
        const f = fireflySeeds[i];
        dummy.position.set(
          f.x + Math.sin(elapsed * 0.8 + f.phase) * 0.6,
          f.y + Math.cos(elapsed * 1.2 + f.phase) * 0.3,
          f.z + Math.cos(elapsed * 0.9 + f.phase) * 0.6,
        );
        const s = 0.75 + Math.sin(elapsed * 3.5 + f.phase) * 0.35;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        fireflyInst.setMatrixAt(i, dummy.matrix);
      }
      fireflyInst.instanceMatrix.needsUpdate = true;

      // Rising wish sparkles into sunset sky
      if (wishActive) {
        wishTimer += dt;
        const fade = Math.max(0, 1 - wishTimer / 6.0);
        for (let i = 0; i < wishCount; i++) {
          const wp = wishParticles[i];
          wp.x += wp.vx * dt;
          wp.y += wp.vy * dt;
          wp.z += wp.vz * dt;
          wp.vx *= 0.985;
          wp.vz *= 0.985;
          dummy.position.set(wp.x, wp.y, wp.z);
          dummy.scale.setScalar(fade * 1.2);
          dummy.rotation.y = elapsed * 3 + i;
          dummy.updateMatrix();
          wishInst.setMatrixAt(i, dummy.matrix);
        }
        wishInst.instanceMatrix.needsUpdate = true;
        if (fade <= 0) {
          wishActive = false;
          wishInst.visible = false;
        }
      }
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
