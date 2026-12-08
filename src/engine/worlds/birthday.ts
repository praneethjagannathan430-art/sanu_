import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import { disposeGroupResources, type BuiltWorld } from './types';

function createSunsetSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(55, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x21294a) },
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
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        vec3 grid = dir * 68.0;
        vec3 cell = floor(grid);
        vec3 f = fract(grid) - 0.5;
        float r = hash(cell);
        float d = length(f);
        float starMask = smoothstep(0.14, 0.025, d) * step(0.955, r) * smoothstep(0.22, 0.62, h);
        col += vec3(1.0, 0.95, 0.84) * starMask * 0.9;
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

  // Soft Glowing Crescent Moon in the twilight sky
  const moonGroup = new THREE.Group();
  moonGroup.position.set(11, 13.5, -26);
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 18, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff0cc }),
  );
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowOrb,
      color: 0xffe4ad,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  moonHalo.scale.set(5.2, 5.2, 1);
  moonGroup.add(moonDisc, moonHalo);
  group.add(moonGroup);

  // Golden Sunset Lighting
  const hemi = new THREE.HemisphereLight(0xffcfb3, 0x4b5c43, 0.65);
  group.add(hemi);

  const sunsetSun = new THREE.DirectionalLight(0xffb578, 1.24);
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

  const tableGlow = new THREE.PointLight(0xffcc88, 1.4, 7.5, 1.7);
  tableGlow.position.set(0, 2.1, 0);
  group.add(tableGlow);

  // Garden Meadow Ground + Rolling Twilight Perimeter Hills
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(52, 48),
    new THREE.MeshStandardMaterial({
      map: textures.grassMeadow,
      color: 0xb6a996,
      roughness: 0.96,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const hillMatA = new THREE.MeshStandardMaterial({ color: 0x4d6b47, roughness: 0.95 });
  const hillMatB = new THREE.MeshStandardMaterial({ color: 0x435e40, roughness: 0.95 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const dist = 21 + (i % 3) * 4.5;
    const radiusX = 7.5 + (i % 4) * 1.6;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(radiusX, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      i % 2 === 0 ? hillMatA : hillMatB,
    );
    hill.scale.set(1.25, 0.34 + (i % 3) * 0.08, 1.15);
    hill.position.set(Math.cos(a) * dist, -0.35, Math.sin(a) * dist);
    group.add(hill);
  }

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
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e2b,
    bumpMap: textures.barkBump,
    bumpScale: 0.035,
    roughness: 0.9,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x557c4b, roughness: 0.85 });
  const blossomTreeMat = new THREE.MeshStandardMaterial({ color: 0xdfb2bd, roughness: 0.8 });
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

  // Catenary fairy light strings connecting the 4 posts with Edison halos & fabric bunting flags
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
  const flagColors = [0xf7b2c4, 0xffe09c, 0xa8d8ea, 0xffb899];
  const flagGeo = new THREE.CircleGeometry(0.125, 3);
  flagGeo.rotateZ(-Math.PI / 6);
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

    const cordYaw = Math.atan2(bz - az, bx - ax);
    for (let b = 1; b < steps; b += 2) {
      const p = curve.getPoint(b / steps);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bulbMat);
      bulb.position.copy(p);
      bulb.position.y -= 0.045;
      group.add(bulb);
      fairyBulbs.push(bulb);

      const bHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowOrb,
          color: 0xffd796,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      bHalo.position.copy(bulb.position);
      bHalo.scale.set(0.28, 0.28, 1);
      group.add(bHalo);

      const flag = new THREE.Mesh(
        flagGeo,
        new THREE.MeshStandardMaterial({
          color: flagColors[b % flagColors.length],
          roughness: 0.72,
          side: THREE.DoubleSide,
        }),
      );
      flag.position.copy(p);
      flag.position.y -= 0.14;
      flag.rotation.y = cordYaw;
      flag.scale.set(1, 1.3, 1);
      group.add(flag);
    }
  }

  // Perimeter trees & flowering sunset cherry-blossom trees
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const dist = 10.6 + (i % 3) * 2.2;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 2.3, 8), trunkMat);
    trunk.position.y = 1.15;
    const cMat = i % 4 === 1 ? blossomTreeMat : leafMat;
    const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.22, 12, 10), cMat);
    crown1.position.y = 2.65;
    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.88, 10, 8), cMat);
    crown2.position.set(-0.65, 2.28, 0.28);
    const crown3 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), cMat);
    crown3.position.set(0.68, 2.38, -0.22);
    const crown4 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), cMat);
    crown4.position.set(0.15, 3.15, 0.25);
    tree.add(trunk, crown1, crown2, crown3, crown4);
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
    new THREE.Color(0xffe184),
    new THREE.Color(0xf59d7a),
    new THREE.Color(0xfff5e8),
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

  // Cream linen tablecloth + scalloped lace hem trim
  const cloth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.21, 1.32, 0.32, 28),
    new THREE.MeshStandardMaterial({
      color: 0xe7d8c6,
      bumpMap: textures.fabricBump,
      bumpScale: 0.012,
      roughness: 0.95,
    }),
  );
  cloth.position.y = 0.7;
  cloth.receiveShadow = true;
  const laceSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.325, 1.355, 0.14, 32, 1, true),
    new THREE.MeshStandardMaterial({
      map: textures.laceTrim,
      color: 0xefe3d4,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.9,
    }),
  );
  laceSkirt.position.y = 0.51;
  tableGroup.add(tableLeg, tableTop, cloth, laceSkirt);

  // Gold-rimmed decorative plates, ceramic teacups & flower vase
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf4eadf, roughness: 0.6 });
  const goldRimMat = new THREE.MeshStandardMaterial({
    color: 0xdab25d,
    roughness: 0.45,
    metalness: 0.4,
  });
  for (const [px, pz] of [
    [-0.65, 0.45],
    [0.65, 0.45],
  ]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.03, 18), plateMat);
    plate.position.set(px, 0.87, pz);
    const plateRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.008, 8, 20), goldRimMat);
    plateRim.rotation.x = Math.PI / 2;
    plateRim.position.set(px, 0.885, pz);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.085, 12), plateMat);
    cup.position.set(px + (px > 0 ? 0.16 : -0.16), 0.9, pz - 0.14);
    tableGroup.add(plate, plateRim, cup);
  }
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0xd9948d, roughness: 0.5 }),
  );
  vase.position.set(-0.58, 0.98, -0.45);
  const vaseFlower = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xeaa4b6, roughness: 0.8 }),
  );
  vaseFlower.position.set(-0.58, 1.14, -0.45);
  tableGroup.add(vase, vaseFlower);

  // Multi-Tiered Strawberry-Cream & Gold Birthday Cake at Center of Table
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(0, 0.86, 0);

  const cakeStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.26, 0.09, 22),
    new THREE.MeshStandardMaterial({ color: 0xe6d7c6, roughness: 0.55, metalness: 0.08 }),
  );
  cakeStand.position.y = 0.045;
  const tier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.37, 0.22, 24),
    new THREE.MeshStandardMaterial({ color: 0xf0d6be, roughness: 0.82 }),
  );
  tier1.position.y = 0.2;
  tier1.castShadow = true;
  const tier1Pipe = new THREE.Mesh(
    new THREE.TorusGeometry(0.365, 0.018, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xf4e8da, roughness: 0.7 }),
  );
  tier1Pipe.rotation.x = Math.PI / 2;
  tier1Pipe.position.y = 0.1;

  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.25, 0.18, 22),
    new THREE.MeshStandardMaterial({ color: 0xeebdc2, roughness: 0.78 }),
  );
  tier2.position.y = 0.4;
  tier2.castShadow = true;
  const tier2Pipe = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.016, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.45 }),
  );
  tier2Pipe.rotation.x = Math.PI / 2;
  tier2Pipe.position.y = 0.31;

  // Pastel strawberry glaze collar on top tier
  const glazeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.248, 0.032, 22),
    new THREE.MeshStandardMaterial({ color: 0xf19ba8, roughness: 0.32 }),
  );
  glazeCap.position.y = 0.485;

  // Golden star cake topper standing behind candles
  const starTopper = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe07d,
      emissive: 0xffb336,
      emissiveIntensity: 0.4,
      metalness: 0.7,
      roughness: 0.25,
    }),
  );
  starTopper.scale.set(1, 1.25, 0.45);
  starTopper.position.set(0, 0.66, -0.02);
  const starStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6),
    goldRimMat,
  );
  starStem.position.set(0, 0.56, -0.02);

  cakeGroup.add(cakeStand, tier1, tier1Pipe, tier2, tier2Pipe, glazeCap, starStem, starTopper);

  // Frosting cherry berries around cake top
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd95f67, roughness: 0.35 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), berryMat);
    berry.position.set(Math.cos(a) * 0.2, 0.505, Math.sin(a) * 0.2);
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
    const cx = Math.cos(a) * 0.115;
    const cz = Math.sin(a) * 0.115;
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
    const lHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowOrb,
        color: 0xffbe75,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    lHalo.scale.set(1.15, 1.15, 1);
    lGroup.add(body, lHalo);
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

  // Decorative Party Sparkler / Firework Stand near the table
  const sparklerStand = new THREE.Group();
  sparklerStand.position.set(2.35, 0, -2.0);
  const standPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, 0.72, 12),
    postMat,
  );
  standPedestal.position.y = 0.36;
  standPedestal.castShadow = true;
  const fireworkBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.28, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xe6888e, roughness: 0.45 }),
  );
  fireworkBox.position.y = 0.86;
  const ribbonGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.3 }),
  );
  ribbonGold.position.set(-0.08, 1.05, 0);
  const ribbonGold2 = ribbonGold.clone();
  ribbonGold2.position.set(0.08, 1.08, 0.05);
  sparklerStand.add(standPedestal, fireworkBox, ribbonGold, ribbonGold2);
  group.add(sparklerStand);

  const fireworksProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.3, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fireworksProxy.position.set(2.35, 0.7, -2.0);
  fireworksProxy.userData = { interactId: 'fireworks_stand' };
  group.add(fireworksProxy);

  // Stacked Pastel Wrapped Birthday Gift Boxes near the table (-2.15, 0, -1.55)
  const giftStack = new THREE.Group();
  giftStack.position.set(-2.15, 0, -1.55);
  const box1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.38, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xf4b6c2, roughness: 0.55 }),
  );
  box1.position.y = 0.19;
  box1.castShadow = true;
  const ribbon1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.39, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.35 }),
  );
  ribbon1.position.y = 0.19;
  const box2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.28, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xaed4e6, roughness: 0.55 }),
  );
  box2.position.set(0.02, 0.52, 0);
  box2.rotation.y = 0.35;
  box2.castShadow = true;
  const giftBow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.09, 0),
    new THREE.MeshStandardMaterial({ color: 0xffd268, emissive: 0xffb340, emissiveIntensity: 0.35 }),
  );
  giftBow.position.set(0.02, 0.72, 0);
  giftStack.add(box1, ribbon1, box2, giftBow);
  group.add(giftStack);

  const giftStackProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.9, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  giftStackProxy.position.set(-2.15, 0.45, -1.55);
  giftStackProxy.userData = { interactId: 'gift_stack' };
  group.add(giftStackProxy);

  // Sunset Sky Fireworks Show (5 colorful shells with rising rocket streak -> starburst!)
  const shellColors = [0xffa6c4, 0xffe28a, 0x9fe0ff, 0xff9e7d, 0xd8b8ff];
  const starsPerShell = 32;
  interface FireworkBurst {
    inst: THREE.InstancedMesh;
    rocket: THREE.Mesh;
    start: THREE.Vector3;
    center: THREE.Vector3;
    dirs: THREE.Vector3[];
    delay: number;
    timer: number;
    launched: boolean;
  }
  const centers = [
    new THREE.Vector3(-2.6, 3.35, -3.8),
    new THREE.Vector3(2.4, 3.65, 6.0),
    new THREE.Vector3(-1.8, 3.45, 6.4),
    new THREE.Vector3(2.8, 3.5, -4.0),
    new THREE.Vector3(0.1, 3.9, 6.6),
  ];
  const fireworkBursts: FireworkBurst[] = shellColors.map((col, idx) => {
    const inst = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.125, 0),
      new THREE.MeshBasicMaterial({ color: col }),
      starsPerShell,
    );
    inst.frustumCulled = false;
    inst.visible = false;
    group.add(inst);

    const rocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.05, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: col }),
    );
    rocket.visible = false;
    group.add(rocket);

    const dirs: THREE.Vector3[] = [];
    for (let s = 0; s < starsPerShell; s++) {
      const phi = Math.acos(1 - (2 * (s + 0.5)) / starsPerShell);
      const theta = Math.PI * (1 + Math.sqrt(5)) * s;
      dirs.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.85 + 0.14,
          Math.sin(phi) * Math.sin(theta),
        ).multiplyScalar(2.1 + (s % 3) * 0.65),
      );
    }
    const c = centers[idx % centers.length];
    return {
      inst,
      rocket,
      start: new THREE.Vector3(c.x * 0.85, 0.4, c.z),
      center: c,
      dirs,
      delay: idx * 0.24,
      timer: 0,
      launched: false,
    };
  });
  let fireworksTimer = -1;
  let candleCascadeTimer = -1;

  const triggerFireworks = () => {
    fireworksTimer = 0;
    for (let i = 0; i < fireworkBursts.length; i++) {
      const b = fireworkBursts[i];
      b.launched = false;
      b.timer = 0;
      b.inst.visible = false;
      b.rocket.visible = false;
    }
  };

  let giftCheerTimer = 0;

  return {
    group,
    background,
    fog,
    bounds: { minX: -8.8, maxX: 8.8, minZ: -8.8, maxZ: 8.8 },
    boxes: [],
    circles: [
      ...circles,
      { x: 0, z: 0, radius: 1.35 },
      { x: 2.35, z: -2.0, radius: 0.45 },
      { x: -2.15, z: -1.55, radius: 0.52 },
    ],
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
      {
        id: 'fireworks_stand',
        label: 'Sunset Fireworks Box',
        actionHint: 'Launch sunset sky fireworks',
        x: 2.35,
        y: 0.9,
        z: -2.0,
        radius: 1.9,
      },
      {
        id: 'gift_stack',
        label: 'Wrapped Birthday Presents',
        actionHint: 'Shake the birthday presents',
        x: -2.15,
        y: 0.65,
        z: -1.55,
        radius: 1.9,
      },
    ],
    clickTargets: [cakeProxy, fireworksProxy, giftStackProxy],
    walkableMeshes: [ground],
    cherryTargets: [
      { x: 1.4, z: 1.2 },
      { x: -1.4, z: 1.1 },
      { x: 0.8, z: 1.7 },
    ],
    onAction: (action: string) => {
      if (action === 'shake_gifts') {
        giftCheerTimer = 1.6;
      } else if (action === 'light_candles') {
        candlesLit = true;
        candleCascadeTimer = 0;
        wishActive = false;
        candleFlames.forEach((f) => {
          f.visible = false;
        });
        candleLight.intensity = 0.8;
      } else if (action === 'make_wish') {
        candlesLit = false;
        candleCascadeTimer = -1;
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
        triggerFireworks();
      } else if (action === 'fireworks') {
        triggerFireworks();
      } else if (action === 'reset_cake') {
        candlesLit = false;
        candleCascadeTimer = -1;
        wishActive = false;
        wishInst.visible = false;
        candleFlames.forEach((f) => {
          f.visible = false;
        });
        candleLight.intensity = 0;
      }
    },
    update: (dt: number, elapsed: number) => {
      // Cascading 1-by-1 candle ignition + flame flicker
      if (candlesLit) {
        if (candleCascadeTimer >= 0) {
          candleCascadeTimer += dt;
          for (let i = 0; i < candleFlames.length; i++) {
            if (candleCascadeTimer >= i * 0.12) {
              candleFlames[i].visible = true;
            }
          }
          if (candleCascadeTimer > 0.7) candleCascadeTimer = -1;
        }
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

      // Subtle fairy light pulse + gift bounce
      for (let i = 0; i < fairyBulbs.length; i++) {
        const s = 0.9 + Math.sin(elapsed * 2.5 + i * 0.5) * 0.14;
        fairyBulbs[i].scale.setScalar(s);
      }
      if (giftCheerTimer > 0) {
        giftCheerTimer = Math.max(0, giftCheerTimer - dt);
        giftStack.position.y = Math.abs(Math.sin(elapsed * 14)) * 0.18;
        giftBow.rotation.y += dt * 8;
      } else {
        giftStack.position.y = 0;
        giftBow.rotation.y += dt * 1.4;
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

      // Sunset Sky Fireworks Show: rising rocket streak -> starburst bloom!
      if (fireworksTimer >= 0) {
        fireworksTimer += dt;
        let anyActive = false;
        const riseDur = 0.48;
        const burstDur = 2.4;
        for (let bIdx = 0; bIdx < fireworkBursts.length; bIdx++) {
          const b = fireworkBursts[bIdx];
          if (fireworksTimer < b.delay) {
            anyActive = true;
            continue;
          }
          b.timer += dt;
          if (b.timer < riseDur) {
            anyActive = true;
            const rt = b.timer / riseDur;
            b.rocket.visible = true;
            b.rocket.position.lerpVectors(b.start, b.center, rt);
            b.rocket.scale.y = 0.8 + (1 - rt) * 0.8;
            continue;
          }
          b.rocket.visible = false;
          if (!b.launched) {
            b.launched = true;
            b.inst.visible = true;
          }
          const burstT = b.timer - riseDur;
          if (burstT < burstDur) {
            anyActive = true;
            const prog = burstT / burstDur;
            const fade = Math.max(0, 1 - prog * prog);
            const drop = 0.55 * burstT * burstT;
            for (let s = 0; s < starsPerShell; s++) {
              const dir = b.dirs[s];
              dummy.position.set(
                b.center.x + dir.x * prog * 1.35,
                b.center.y + dir.y * prog * 1.35 - drop,
                b.center.z + dir.z * prog * 1.35,
              );
              dummy.scale.setScalar(fade * 1.4);
              dummy.rotation.y = elapsed * 4 + s;
              dummy.updateMatrix();
              b.inst.setMatrixAt(s, dummy.matrix);
            }
            b.inst.instanceMatrix.needsUpdate = true;
          } else {
            b.inst.visible = false;
          }
        }
        if (!anyActive) {
          fireworksTimer = -1;
        }
      }
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
