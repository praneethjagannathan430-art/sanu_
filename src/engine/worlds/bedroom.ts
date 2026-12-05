import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import { disposeGroupResources, type BuiltWorld } from './types';

export function buildBedroomWorld(
  textures: TextureLibrary,
  isSoftwareGl: boolean,
): BuiltWorld {
  const group = new THREE.Group();
  const background = new THREE.Color(0x202a3b);
  const fog = new THREE.FogExp2(0x202a3b, 0.032);

  // Warm / cool cozy lighting rig
  const hemi = new THREE.HemisphereLight(0x7c93b8, 0x4b382a, 0.68);
  group.add(hemi);

  // Cool rainy dusk moonlight through window
  const windowLight = new THREE.DirectionalLight(0x9fb8e0, 0.95);
  windowLight.position.set(-1.5, 4.2, -7.0);
  windowLight.castShadow = !isSoftwareGl;
  windowLight.shadow.mapSize.set(1024, 1024);
  windowLight.shadow.camera.near = 0.5;
  windowLight.shadow.camera.far = 18;
  windowLight.shadow.camera.left = -6;
  windowLight.shadow.camera.right = 6;
  windowLight.shadow.camera.top = 5;
  windowLight.shadow.camera.bottom = -5;
  windowLight.shadow.bias = -0.0005;
  windowLight.shadow.normalBias = 0.02;
  group.add(windowLight);

  // Warm golden bedside lamp light
  const lampLight = new THREE.PointLight(0xffb86b, 3.6, 11, 1.7);
  lampLight.position.set(2.55, 1.38, -2.55);
  group.add(lampLight);

  // Subtle warm fill near center
  const roomFill = new THREE.PointLight(0xffdcb8, 1.0, 12, 1.5);
  roomFill.position.set(0, 2.9, 1.2);
  group.add(roomFill);

  // Floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloor,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.05,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 8.2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Cozy Woven Rug (offset by 0.02 to prevent Z-fighting)
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.025, 3.1),
    new THREE.MeshStandardMaterial({
      map: textures.wovenRug,
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  rug.position.set(0.1, 0.015, 0.45);
  rug.receiveShadow = true;
  group.add(rug);

  // Walls (warm cream plaster, back wall with large window opening)
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    color: 0xf4eadc,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.woodDark,
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0.08,
  });

  // Left & Right & Front walls
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 8.2), wallMat);
  leftWall.position.set(-4.7, 1.9, 0);
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 8.2), wallMat);
  rightWall.position.set(4.7, 1.9, 0);
  rightWall.receiveShadow = true;

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.8, 0.2), wallMat);
  frontWall.position.set(0, 1.9, 4.1);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 8.2), wallMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.8;

  group.add(leftWall, rightWall, frontWall, ceiling);

  // Back wall sections framing a large wide window (window opening: x in [-2.4, 0.4], y in [0.85, 2.95])
  const backLeft = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.8, 0.2), wallMat);
  backLeft.position.set(-3.55, 1.9, -3.95);
  const backRight = new THREE.Mesh(new THREE.BoxGeometry(4.3, 3.8, 0.2), wallMat);
  backRight.position.set(2.55, 1.9, -3.95);
  const backBottom = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.2), wallMat);
  backBottom.position.set(-1.0, 0.425, -3.95);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.2), wallMat);
  backTop.position.set(-1.0, 3.375, -3.95);
  group.add(backLeft, backRight, backBottom, backTop);

  // Window frame, sill, mullions & glass with animated rain streaks
  const sill = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.08, 0.44), trimMat);
  sill.position.set(-1.0, 0.85, -3.82);
  sill.receiveShadow = true;
  group.add(sill);

  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.09, 0.26), trimMat);
  frameTop.position.set(-1.0, 2.95, -3.9);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 0.26), trimMat);
  frameL.position.set(-2.42, 1.9, -3.9);
  const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 0.26), trimMat);
  frameR.position.set(0.42, 1.9, -3.9);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.06, 0.14), trimMat);
  mullionV.position.set(-1.0, 1.9, -3.9);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 0.14), trimMat);
  mullionH.position.set(-1.0, 1.95, -3.9);
  group.add(frameTop, frameL, frameR, mullionV, mullionH);

  // Glass pane + raindrop sliding layer
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe9fa,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.08), glassMat);
  glassPane.position.set(-1.0, 1.9, -3.92);
  group.add(glassPane);

  const dropletMat = new THREE.MeshBasicMaterial({
    map: textures.raindropGlass,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const dropletPane = new THREE.Mesh(new THREE.PlaneGeometry(2.76, 2.04), dropletMat);
  dropletPane.position.set(-1.0, 1.9, -3.9);
  group.add(dropletPane);

  // Soft sheer curtains flanking the window
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe4,
    roughness: 0.88,
    transparent: true,
    opacity: 0.9,
  });
  const curtainGeo = new THREE.CylinderGeometry(0.2, 0.26, 2.35, 12);
  curtainGeo.scale(1, 1, 0.45);
  const curtainL = new THREE.Mesh(curtainGeo, curtainMat);
  curtainL.position.set(-2.35, 1.9, -3.72);
  const curtainR = new THREE.Mesh(curtainGeo, curtainMat);
  curtainR.position.set(0.35, 1.9, -3.72);
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 10), trimMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(-1.0, 3.12, -3.72);
  group.add(curtainL, curtainR, curtainRod);

  // Window cushion / cozy spot near the window where Cherry sleeps initially
  const windowCushion = new THREE.Group();
  windowCushion.position.set(-1.45, 0, -2.55);
  const cushionBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.58, 0.14, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9a88f, roughness: 0.92 }),
  );
  cushionBase.position.y = 0.07;
  cushionBase.scale.set(1.1, 1, 0.9);
  cushionBase.receiveShadow = true;
  cushionBase.castShadow = true;
  windowCushion.add(cushionBase);
  group.add(windowCushion);

  // Exterior rainy night backdrop + swaying trees + instanced rain streaks
  const exteriorGroup = new THREE.Group();
  const extGround = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 14),
    new THREE.MeshStandardMaterial({ color: 0x24362c, roughness: 0.95 }),
  );
  extGround.rotation.x = -Math.PI / 2;
  extGround.position.set(-1, -0.2, -10);
  exteriorGroup.add(extGround);

  const extTrees: THREE.Group[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c23, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2b4b3a, roughness: 0.85 });
  const treeCoords = [
    [-3.4, -7.2, 1.1],
    [-1.2, -8.5, 1.3],
    [1.1, -6.8, 1.0],
    [3.0, -8.2, 1.2],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    const t = new THREE.Group();
    t.position.set(tx, -0.2, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.22 * sc, 2.2 * sc, 10), trunkMat);
    trunk.position.y = 1.1 * sc;
    const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.95 * sc, 12, 10), leafMat);
    crown1.position.set(0, 2.4 * sc, 0);
    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.7 * sc, 12, 10), leafMat);
    crown2.position.set(0.45 * sc, 2.1 * sc, 0.2);
    t.add(trunk, crown1, crown2);
    exteriorGroup.add(t);
    extTrees.push(t);
  }
  group.add(exteriorGroup);

  // Instanced rain streaks outside the window
  const rainCount = 160;
  const rainGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.42, 4);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xc8dcf8,
    transparent: true,
    opacity: 0.52,
  });
  const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainInst.frustumCulled = false;
  const rainDrops: { x: number; y: number; z: number; speed: number }[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rainCount; i++) {
    rainDrops.push({
      x: -4.2 + Math.random() * 6.4,
      y: Math.random() * 4.8,
      z: -4.4 - Math.random() * 3.8,
      speed: 4.5 + Math.random() * 2.5,
    });
    dummy.position.set(rainDrops[i].x, rainDrops[i].y, rainDrops[i].z);
    dummy.rotation.z = 0.08;
    dummy.updateMatrix();
    rainInst.setMatrixAt(i, dummy.matrix);
  }
  group.add(rainInst);

  // Composite Cozy Bed (right side of room)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(2.35, 0, -0.45);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 2.8), trimMat);
  bedFrame.position.y = 0.22;
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.15, 0.14), trimMat);
  headboard.position.set(0, 0.65, -1.36);
  headboard.castShadow = true;
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.26, 2.64),
    new THREE.MeshStandardMaterial({ color: 0xf7f1e8, roughness: 0.9 }),
  );
  mattress.position.y = 0.48;
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.16, 1.85),
    new THREE.MeshStandardMaterial({
      map: textures.quiltFabric,
      color: 0xffffff,
      roughness: 0.88,
    }),
  );
  blanket.position.set(0, 0.56, 0.38);
  blanket.castShadow = true;
  blanket.receiveShadow = true;

  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xfdf8f0, roughness: 0.85 });
  const pillowGeo = new THREE.SphereGeometry(0.32, 14, 12);
  pillowGeo.scale(1.4, 0.45, 0.95);
  const pillow1 = new THREE.Mesh(pillowGeo, pillowMat);
  pillow1.position.set(-0.48, 0.68, -0.95);
  const pillow2 = new THREE.Mesh(pillowGeo, pillowMat);
  pillow2.position.set(0.48, 0.68, -0.95);
  bedGroup.add(bedFrame, headboard, mattress, blanket, pillow1, pillow2);
  group.add(bedGroup);

  // Nightstand + Warm Bedside Lamp + Books + Steaming Mug
  const nightstand = new THREE.Group();
  nightstand.position.set(2.55, 0, -2.55);
  const standBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.7), trimMat);
  standBody.position.y = 0.36;
  standBody.castShadow = true;
  standBody.receiveShadow = true;
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0xc59a5b, roughness: 0.3, metalness: 0.75 }),
  );
  lampBase.position.set(0, 0.84, 0);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.28, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: 0xffb35c,
      emissiveIntensity: 0.75,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  );
  lampShade.position.set(0, 1.08, 0);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe7bd }),
  );
  lampBulb.position.set(0, 1.04, 0);
  nightstand.add(standBody, lampBase, lampShade, lampBulb);

  // Ceramic mug + tiny books on nightstand
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.055, 0.11, 12),
    new THREE.MeshStandardMaterial({ color: 0xe79b7c, roughness: 0.4 }),
  );
  mug.position.set(-0.22, 0.775, 0.18);
  const book1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.04, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x708b75, roughness: 0.8 }),
  );
  book1.position.set(0.18, 0.74, 0.18);
  const book2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.035, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xc97b63, roughness: 0.8 }),
  );
  book2.position.set(0.17, 0.778, 0.17);
  book2.rotation.y = 0.22;
  nightstand.add(mug, book1, book2);
  group.add(nightstand);

  // Bookshelf & Framed Storybook Art on Left Wall
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-4.15, 0, -0.4);
  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.85, 1.45), trimMat);
  shelfFrame.position.y = 0.925;
  shelfFrame.castShadow = true;
  shelfFrame.receiveShadow = true;
  shelfGroup.add(shelfFrame);
  const bookColors = [0xd48b70, 0x7c9885, 0xdfb97a, 0x8697b5, 0xc77d7d];
  for (let i = 0; i < 6; i++) {
    const bk = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.24 + (i % 3) * 0.03, 0.08),
      new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.75 }),
    );
    bk.position.set(0.2, 1.98, -0.42 + i * 0.12);
    shelfGroup.add(bk);
  }
  const pottedPlant = new THREE.Group();
  pottedPlant.position.set(0.15, 1.85, 0.42);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0xc67c5c, roughness: 0.7 }),
  );
  pot.position.y = 0.08;
  const plantLeafMat = new THREE.MeshStandardMaterial({ color: 0x5d8759, roughness: 0.75 });
  for (let i = 0; i < 5; i++) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), plantLeafMat);
    lf.scale.set(0.7, 1.4, 0.5);
    lf.position.set(Math.cos(i * 1.2) * 0.07, 0.22, Math.sin(i * 1.2) * 0.07);
    lf.rotation.z = Math.cos(i * 1.2) * 0.35;
    pottedPlant.add(lf);
  }
  pottedPlant.add(pot);
  shelfGroup.add(pottedPlant);
  group.add(shelfGroup);

  // Framed Art on back-right wall
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.06), trimMat);
  artFrame.position.set(2.35, 2.05, -3.82);
  const artCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.92),
    new THREE.MeshStandardMaterial({ map: textures.framedArt, color: 0xffffff, roughness: 0.6 }),
  );
  artCanvas.position.set(2.35, 2.05, -3.78);
  group.add(artFrame, artCanvas);

  // Clickable hit boxes for interactables
  const windowProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 2.1, 0.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  windowProxy.position.set(-1.0, 1.9, -3.65);
  windowProxy.userData = { interactId: 'window' };

  const bedProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.9, 2.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bedProxy.position.set(2.35, 0.55, -0.45);
  bedProxy.userData = { interactId: 'bed' };

  const booksProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.2, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  booksProxy.position.set(2.55, 0.7, -2.55);
  booksProxy.userData = { interactId: 'books' };

  group.add(windowProxy, bedProxy, booksProxy);

  return {
    group,
    background,
    fog,
    bounds: { minX: -4.2, maxX: 4.2, minZ: -3.5, maxZ: 3.6 },
    boxes: [
      { minX: 1.15, maxX: 3.55, minZ: -1.95, maxZ: 1.05 }, // Bed
      { minX: 2.05, maxX: 3.05, minZ: -3.05, maxZ: -2.05 }, // Nightstand
      { minX: -4.55, maxX: -3.7, minZ: -1.25, maxZ: 0.45 }, // Bookshelf
    ],
    circles: [],
    interactables: [
      {
        id: 'window',
        label: 'Rainy Window',
        actionHint: 'Watch the rain',
        x: -1.0,
        y: 1.5,
        z: -2.9,
        radius: 1.85,
      },
      {
        id: 'bed',
        label: 'Cozy Bed',
        actionHint: 'Invite Cherry to curl up',
        x: 1.0,
        y: 0.65,
        z: -0.45,
        radius: 1.9,
      },
      {
        id: 'books',
        label: 'Nightstand & Mug',
        actionHint: 'Read a little note',
        x: 1.9,
        y: 0.9,
        z: -2.4,
        radius: 1.6,
      },
    ],
    clickTargets: [windowProxy, bedProxy, booksProxy],
    cherryTargets: [
      { x: -1.45, z: -2.55 },
      { x: -0.3, z: -1.1 },
      { x: 0.35, z: 0.95 },
      { x: -1.8, z: 0.8 },
    ],
    bedTarget: { x: 2.25, y: 0.64, z: 0.1 },
    update: (dt: number, elapsed: number) => {
      // Animate rain outside window
      for (let i = 0; i < rainCount; i++) {
        const drop = rainDrops[i];
        drop.y -= drop.speed * dt;
        drop.x -= 0.35 * dt;
        if (drop.y < -0.2) {
          drop.y = 4.6;
          drop.x = -4.2 + Math.random() * 6.4;
        }
        dummy.position.set(drop.x, drop.y, drop.z);
        dummy.rotation.z = 0.08;
        dummy.updateMatrix();
        rainInst.setMatrixAt(i, dummy.matrix);
      }
      rainInst.instanceMatrix.needsUpdate = true;

      // Slide water droplets slowly down window glass
      textures.raindropGlass.offset.y = (elapsed * 0.14) % 1;

      // Gentle curtain & tree breeze
      curtainL.rotation.z = Math.sin(elapsed * 1.1) * 0.03;
      curtainR.rotation.z = Math.cos(elapsed * 1.0) * 0.03;
      for (let i = 0; i < extTrees.length; i++) {
        extTrees[i].rotation.z = Math.sin(elapsed * 1.3 + i) * 0.025;
      }

      // Soft warm lamp flicker
      lampLight.intensity = 3.55 + Math.sin(elapsed * 3.1) * 0.12;
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
