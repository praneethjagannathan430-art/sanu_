import * as THREE from 'three';
import type { TextureLibrary } from '../textures';
import { disposeGroupResources, type BuiltWorld } from './types';

function createCottageArmchair(woodMat: THREE.Material, fabricMat: THREE.Material): THREE.Group {
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.8), fabricMat);
  seat.position.y = 0.42;
  seat.castShadow = true;
  seat.receiveShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.18), fabricMat);
  back.position.set(0, 0.78, -0.32);
  back.rotation.x = -0.14;
  back.castShadow = true;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.78), woodMat);
  armL.position.set(-0.42, 0.56, -0.02);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.78), woodMat);
  armR.position.set(0.42, 0.56, -0.02);
  for (const [lx, lz] of [
    [-0.36, 0.32],
    [0.36, 0.32],
    [-0.36, -0.32],
    [0.36, -0.32],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.34, 8), woodMat);
    leg.position.set(lx, 0.17, lz);
    chair.add(leg);
  }
  chair.add(seat, back, armL, armR);
  return chair;
}

export function buildCottageWorld(
  textures: TextureLibrary,
  isSoftwareGl: boolean,
): BuiltWorld {
  const group = new THREE.Group();
  const background = new THREE.Color(0x283238);
  const fog = new THREE.FogExp2(0x283238, 0.03);

  const hemi = new THREE.HemisphereLight(0x9fb8c9, 0x5d412d, 0.52);
  group.add(hemi);

  // Soft misty daylight/rain light from scenic window
  const windowDir = new THREE.DirectionalLight(0xc2d6e0, 0.68);
  windowDir.position.set(5, 4, -4);
  windowDir.castShadow = !isSoftwareGl;
  windowDir.shadow.mapSize.set(1024, 1024);
  windowDir.shadow.camera.near = 0.5;
  windowDir.shadow.camera.far = 18;
  windowDir.shadow.camera.left = -6;
  windowDir.shadow.camera.right = 6;
  windowDir.shadow.camera.top = 5;
  windowDir.shadow.camera.bottom = -5;
  windowDir.shadow.bias = -0.0005;
  group.add(windowDir);

  // Warm flickering hearth light
  const hearthLight = new THREE.PointLight(0xff9c4a, 2.9, 10.5, 1.7);
  hearthLight.position.set(-2.35, 0.75, -2.55);
  group.add(hearthLight);

  // Warm ceiling lantern glow
  const lanternFill = new THREE.PointLight(0xffd7a1, 0.9, 10, 1.5);
  lanternFill.position.set(0.3, 3.0, 0.6);
  group.add(lanternFill);

  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodDark,
    bumpMap: textures.woodBump,
    bumpScale: 0.014,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.0,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloor,
    bumpMap: textures.woodBump,
    bumpScale: 0.015,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    bumpMap: textures.stoneBump,
    bumpScale: 0.01,
    color: 0xded0bc,
    roughness: 0.96,
    metalness: 0.0,
  });

  // Floor + Hearth Rug
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 8.2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.025, 3.2),
    new THREE.MeshStandardMaterial({
      map: textures.wovenRug,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      color: 0xffffff,
      roughness: 0.94,
    }),
  );
  rug.position.set(-0.3, 0.015, -0.35);
  rug.receiveShadow = true;
  group.add(rug);

  // Cottage Walls + Timber Beams
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 8.2), plasterMat);
  leftWall.position.set(-4.8, 1.9, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 8.2), plasterMat);
  rightWall.position.set(4.8, 1.9, 0);
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(9.8, 3.8, 0.24), plasterMat);
  frontWall.position.set(0, 1.9, 4.1);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 8.2), timberMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.8;
  group.add(leftWall, rightWall, frontWall, ceiling);

  // Exposed ceiling timber beams
  for (let z = -2.8; z <= 2.8; z += 1.85) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.22, 0.24), timberMat);
    beam.position.set(0, 3.68, z);
    group.add(beam);
  }

  // Back wall with scenic right-side window opening (x in [0.6, 3.3], y in [0.95, 2.85])
  const backL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.8, 0.24), plasterMat);
  backL.position.set(-2.15, 1.9, -3.95);
  const backR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.8, 0.24), plasterMat);
  backR.position.set(4.1, 1.9, -3.95);
  const backBot = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.95, 0.24), plasterMat);
  backBot.position.set(1.95, 0.475, -3.95);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.95, 0.24), plasterMat);
  backTop.position.set(1.95, 3.325, -3.95);
  group.add(backL, backR, backBot, backTop);

  // Cottage Dado Rail & Baseboard Trim
  const dadoBackL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.06, 0.06), timberMat);
  dadoBackL.position.set(-2.15, 0.95, -3.82);
  const dadoL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 8.1), timberMat);
  dadoL.position.set(-4.66, 0.95, 0);
  const dadoR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 8.1), timberMat);
  dadoR.position.set(4.66, 0.95, 0);
  group.add(dadoBackL, dadoL, dadoR);

  // Scenic Cottage Window + Exterior Misty Hills + Gentle Rain + Fairy Bulbs
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 0.42), timberMat);
  sill.position.set(1.95, 0.95, -3.82);
  const wBarV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 0.15), timberMat);
  wBarV.position.set(1.95, 1.9, -3.92);
  const wBarH = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 0.15), timberMat);
  wBarH.position.set(1.95, 1.95, -3.92);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 1.9),
    new THREE.MeshBasicMaterial({
      map: textures.raindropGlass,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  );
  glass.position.set(1.95, 1.9, -3.9);
  const winBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
  for (let b = 0; b < 7; b++) {
    const t = b / 6;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), winBulbMat);
    bulb.position.set(THREE.MathUtils.lerp(0.75, 3.15, t), 2.8 - Math.sin(t * Math.PI) * 0.18, -3.8);
    group.add(bulb);
  }
  group.add(sill, wBarV, wBarH, glass);

  // Exterior misty hills visible through window
  const hill1 = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b5848, roughness: 0.95 }),
  );
  hill1.scale.set(2.2, 0.45, 1);
  hill1.position.set(1.5, -0.5, -10.5);
  const extTree = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 2.8, 10),
    new THREE.MeshStandardMaterial({ color: 0x2f4d3b, roughness: 0.9 }),
  );
  extTree.position.set(3.1, 1.2, -7.2);
  group.add(hill1, extTree);

  // Stone Fireplace (back-left)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x7c746c,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
    roughness: 0.92,
  });
  const fpGroup = new THREE.Group();
  fpGroup.position.set(-2.35, 0, -3.35);
  const fpBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.15), stoneMat);
  fpBase.position.y = 0.07;
  fpBase.receiveShadow = true;
  const fpPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.45, 0.85), stoneMat);
  fpPillarL.position.set(-0.82, 0.78, -0.08);
  const fpPillarR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.45, 0.85), stoneMat);
  fpPillarR.position.set(0.82, 0.78, -0.08);
  const fpChimney = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.35, 0.82), stoneMat);
  fpChimney.position.set(0, 2.62, -0.1);
  const fpMantel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 0.96), timberMat);
  fpMantel.position.set(0, 1.5, -0.04);
  const fpBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.35, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.95 }),
  );
  fpBack.position.set(0, 0.75, -0.35);

  // Brass Mantel Clock + Tiny Ceramic Vase on Mantelpiece
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xcfa465, metalness: 0.65, roughness: 0.28 });
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 16), brassMat);
  clockBody.rotation.x = Math.PI / 2;
  clockBody.position.set(0, 1.7, 0.15);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.1, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff5e4 }),
  );
  clockFace.position.set(0, 1.7, 0.215);
  fpGroup.add(fpBase, fpPillarL, fpPillarR, fpChimney, fpMantel, fpBack, clockBody, clockFace);

  // Firewood Basket beside the Hearth
  const basket = new THREE.Group();
  basket.position.set(-1.35, 0, 0.35);
  const basketRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.22, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8f6642, roughness: 0.85, side: THREE.DoubleSide }),
  );
  basketRim.position.y = 0.11;
  basket.add(basketRim);
  for (let i = 0; i < 3; i++) {
    const bLog = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.9 }),
    );
    bLog.position.set((i - 1) * 0.07, 0.2, 0);
    bLog.rotation.z = 0.25 * (i - 1);
    basket.add(bLog);
  }
  fpGroup.add(basket);

  // Logs & animated flames
  const logMat = new THREE.MeshStandardMaterial({ color: 0x452b1a, roughness: 0.9 });
  const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.75, 8), logMat);
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = 0.2;
  log1.position.set(0, 0.22, -0.08);
  const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.7, 8), logMat);
  log2.rotation.z = Math.PI / 2;
  log2.rotation.y = -0.3;
  log2.position.set(0.04, 0.28, -0.02);
  fpGroup.add(log1, log2);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa142 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.09 + (i % 2) * 0.03, 0.34 + (i % 2) * 0.08, 8),
      i % 2 === 0 ? flameMat : flameInnerMat,
    );
    fl.position.set(-0.18 + i * 0.12, 0.42, -0.06);
    fpGroup.add(fl);
    flames.push(fl);
  }
  group.add(fpGroup);

  // Hanging Fairy Jars pivoted from ceiling beams (sway gently & light up in a cascading wave!)
  const fairyJarMaterials: THREE.MeshStandardMaterial[] = [];
  const fairyJarPivots: THREE.Group[] = [];
  const fairyJarHalos: THREE.Sprite[] = [];
  const fairyJarCoords: [number, number][] = [
    [-2.4, -0.95],
    [-0.5, -0.95],
    [1.6, -0.95],
    [-1.4, 0.9],
    [1.2, 0.9],
  ];
  for (const [jx, jz] of fairyJarCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(jx, 3.64, jz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 6), timberMat);
    cord.position.y = -0.36;
    const jarMat = new THREE.MeshStandardMaterial({
      color: 0xffebc2,
      emissive: 0xffaa4d,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 10), jarMat);
    jar.position.y = -0.78;
    const jHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowOrb,
        color: 0xffc878,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    jHalo.position.y = -0.78;
    jHalo.scale.set(0.45, 0.45, 1);
    pivot.add(cord, jar, jHalo);
    group.add(pivot);
    fairyJarMaterials.push(jarMat);
    fairyJarPivots.push(pivot);
    fairyJarHalos.push(jHalo);
  }

  // Rising Golden Hearth Embers (triggered by stoking hearth)
  const emberCount = 28;
  const emberInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.032, 0),
    new THREE.MeshBasicMaterial({ color: 0xffcf70 }),
    emberCount,
  );
  emberInst.frustumCulled = false;
  emberInst.visible = false;
  const embers = Array.from({ length: emberCount }, (_, i) => ({
    x: -2.35 + ((i % 5) - 2) * 0.14,
    y: 0.45,
    z: -3.2 + ((i % 3) - 1) * 0.12,
    vy: 0.8 + (i % 4) * 0.35,
  }));
  group.add(emberInst);

  // Cherry's favorite cushioned hearth-side bed
  const catBed = new THREE.Group();
  catBed.position.set(-1.05, 0, -1.75);
  const catBedRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.1, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0xc88062, roughness: 0.92 }),
  );
  catBedRim.rotation.x = Math.PI / 2;
  catBedRim.position.y = 0.1;
  const catBedPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.09, 18),
    new THREE.MeshStandardMaterial({ color: 0xe6d4be, roughness: 0.95 }),
  );
  catBedPad.position.y = 0.05;
  catBed.add(catBedRim, catBedPad);
  group.add(catBed);

  // Two Cozy Armchairs with Throw Pillows + Small Side Tea Table
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0xdac8b4,
    bumpMap: textures.fabricBump,
    bumpScale: 0.012,
    roughness: 0.95,
  });
  const throwPillowMat = new THREE.MeshStandardMaterial({ color: 0xd48d75, roughness: 0.86 });
  const chair1 = createCottageArmchair(timberMat, cushionMat);
  chair1.position.set(-2.35, 0, -0.35);
  chair1.rotation.y = 2.75;
  const pillowA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), throwPillowMat);
  pillowA.position.set(0.12, 0.65, -0.14);
  pillowA.rotation.set(-0.22, -0.25, 0.12);
  chair1.add(pillowA);

  const chair2 = createCottageArmchair(timberMat, cushionMat);
  chair2.position.set(-0.2, 0, 0.65);
  chair2.rotation.y = -2.35;
  const pillowB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), throwPillowMat);
  pillowB.position.set(-0.12, 0.65, -0.14);
  pillowB.rotation.set(-0.22, 0.25, -0.12);
  chair2.add(pillowB);
  group.add(chair1, chair2);

  const teaTable = new THREE.Group();
  teaTable.position.set(-1.25, 0, 0.65);
  const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20), timberMat);
  tblTop.position.y = 0.5;
  const tblLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.5, 12), timberMat);
  tblLeg.position.y = 0.25;
  const teaTray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.26, 0.024, 18),
    new THREE.MeshStandardMaterial({ color: 0xe6d3ba, roughness: 0.45 }),
  );
  teaTray.position.y = 0.54;
  const teapot = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xd98e6e, roughness: 0.3 }),
  );
  teapot.position.set(0.06, 0.63, 0);
  const teapotSpout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.025, 0.11, 8),
    new THREE.MeshStandardMaterial({ color: 0xd98e6e, roughness: 0.3 }),
  );
  teapotSpout.position.set(-0.1, 0.02, 0);
  teapotSpout.rotation.z = 0.72;
  teapot.add(teapotSpout);
  const teacup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.038, 0.075, 12),
    new THREE.MeshStandardMaterial({ color: 0xf9f2e9, roughness: 0.35 }),
  );
  teacup.position.set(-0.14, 0.585, 0.08);
  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.065, 0.014, 12),
    new THREE.MeshStandardMaterial({ color: 0xf9f2e9, roughness: 0.35 }),
  );
  saucer.position.set(-0.14, 0.555, 0.08);
  const teaPourStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.016, 0.22, 8),
    new THREE.MeshBasicMaterial({ color: 0xe6a15c, transparent: true, opacity: 0.85 }),
  );
  teaPourStream.position.set(-0.13, 0.69, 0.07);
  teaPourStream.visible = false;
  const steamGroup = new THREE.Group();
  steamGroup.position.set(-0.14, 0.64, 0.08);
  steamGroup.visible = false;
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff8f0, transparent: true, opacity: 0.45 }),
    );
    puff.position.set((i % 2 === 0 ? -1 : 1) * 0.02, i * 0.11, 0);
    steamGroup.add(puff);
    steamPuffs.push(puff);
  }
  teaTable.add(tblTop, tblLeg, teaTray, teapot, saucer, teacup, teaPourStream, steamGroup);
  group.add(teaTable);

  // Open Wooden Cottage Hutch Shelves on Right Wall with Jars & Plates
  const shelves = new THREE.Group();
  shelves.position.set(4.2, 0, -0.4);
  const hutchBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 1.8), timberMat);
  hutchBack.position.set(0.32, 1.05, 0);
  const hutchSideL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.1, 0.07), timberMat);
  hutchSideL.position.set(0, 1.05, -0.86);
  const hutchSideR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.1, 0.07), timberMat);
  hutchSideR.position.set(0, 1.05, 0.86);
  shelves.add(hutchBack, hutchSideL, hutchSideR);
  for (const hy of [0.06, 0.72, 1.4, 2.1]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.8), timberMat);
    plank.position.set(0, hy, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    shelves.add(plank);
  }
  const jarColors = [0xa8c3a0, 0xe2b782, 0xd48c7a, 0x8fa8be];
  for (let i = 0; i < 4; i++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.35 }),
    );
    jar.position.set(-0.08, 2.22, -0.55 + i * 0.36);
    shelves.add(jar);
    const midJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: jarColors[(i + 1) % 4], roughness: 0.35 }),
    );
    midJar.position.set(-0.05, 1.52, -0.5 + i * 0.34);
    shelves.add(midJar);
  }
  group.add(shelves);

  // Interaction proxies
  const chairProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.2, 1.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  chairProxy.position.set(-0.2, 0.6, 0.65);
  chairProxy.userData = { interactId: 'hearth_chair' };

  const winProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 1.9, 0.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  winProxy.position.set(1.95, 1.9, -3.65);
  winProxy.userData = { interactId: 'cottage_window' };

  const shelfProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 2.2, 1.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  shelfProxy.position.set(4.1, 1.1, -0.4);
  shelfProxy.userData = { interactId: 'shelves' };

  const fireplaceProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.5, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  fireplaceProxy.position.set(-2.35, 0.75, -3.25);
  fireplaceProxy.userData = { interactId: 'fireplace' };

  const teaProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.85, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  teaProxy.position.set(-1.25, 0.45, 0.65);
  teaProxy.userData = { interactId: 'tea_kettle' };

  group.add(chairProxy, winProxy, shelfProxy, fireplaceProxy, teaProxy);

  const emberDummy = new THREE.Object3D();
  let hearthBoost = 0;
  let fairyLitTimer = -1;
  let teaBrewingTimer = 0;
  let teaPourElapsed = -1;

  return {
    group,
    background,
    fog,
    bounds: { minX: -4.2, maxX: 4.2, minZ: -3.4, maxZ: 3.6 },
    boxes: [
      { minX: -3.55, maxX: -1.15, minZ: -3.85, maxZ: -2.65 }, // Fireplace
      { minX: -2.95, maxX: -1.75, minZ: -0.95, maxZ: 0.25 }, // Chair 1
      { minX: -0.8, maxX: 0.4, minZ: 0.05, maxZ: 1.25 }, // Chair 2
      { minX: -1.75, maxX: -0.75, minZ: 0.15, maxZ: 1.15 }, // Tea table
      { minX: 3.7, maxX: 4.65, minZ: -1.4, maxZ: 0.6 }, // Shelves
    ],
    circles: [],
    interactables: [
      {
        id: 'hearth_chair',
        label: 'Fireside Seat',
        actionHint: 'Sit by the hearth with Cherry',
        x: 0.4,
        y: 0.8,
        z: 1.3,
        radius: 1.85,
      },
      {
        id: 'cottage_window',
        label: 'Cottage Window',
        actionHint: 'Look out at the misty hills',
        x: 1.95,
        y: 1.5,
        z: -2.85,
        radius: 1.85,
      },
      {
        id: 'shelves',
        label: 'Tea & Story Shelf',
        actionHint: 'Browse the cozy shelf',
        x: 3.3,
        y: 1.1,
        z: -0.4,
        radius: 1.7,
      },
      {
        id: 'fireplace',
        label: 'Stone Hearth',
        actionHint: 'Stoke hearth & light fairy jars',
        x: -2.35,
        y: 0.75,
        z: -2.35,
        radius: 1.95,
      },
      {
        id: 'tea_kettle',
        label: 'Warm Teapot',
        actionHint: 'Brew a cozy cup of tea',
        x: -1.25,
        y: 0.7,
        z: 1.25,
        radius: 1.65,
      },
    ],
    clickTargets: [chairProxy, winProxy, shelfProxy, fireplaceProxy, teaProxy],
    walkableMeshes: [floor, rug],
    cherryTargets: [
      { x: -1.05, z: -1.75 },
      { x: 0.9, z: -0.5 },
      { x: 1.4, z: 1.5 },
      { x: -1.9, z: 1.8 },
    ],
    bedTarget: { x: -1.05, y: 0.09, z: -1.75 },
    onAction: (action: string) => {
      if (action === 'stoke_hearth') {
        hearthBoost = 3.6;
        fairyLitTimer = 0;
        emberInst.visible = true;
        for (let i = 0; i < emberCount; i++) {
          embers[i].y = 0.35 + (i % 4) * 0.12;
        }
      } else if (action === 'brew_tea') {
        teaBrewingTimer = 6.5;
        teaPourElapsed = 0;
        steamGroup.visible = true;
      }
    },
    update: (dt: number, elapsed: number) => {
      textures.raindropGlass.offset.y = (elapsed * 0.1) % 1;
      if (hearthBoost > 0) hearthBoost = Math.max(0, hearthBoost - dt * 0.7);
      hearthLight.intensity =
        4.2 + hearthBoost + Math.sin(elapsed * 7.5) * 0.45 + Math.cos(elapsed * 12.1) * 0.2;
      for (let i = 0; i < flames.length; i++) {
        const fl = flames[i];
        fl.scale.y = (0.85 + hearthBoost * 0.16) + Math.sin(elapsed * 9.5 + i * 1.7) * 0.25;
        fl.rotation.z = Math.sin(elapsed * 6.5 + i) * 0.12;
      }

      // Gentle pendulum sway on hanging fairy jars + cascading light-up wave
      for (let i = 0; i < fairyJarPivots.length; i++) {
        fairyJarPivots[i].rotation.z = Math.sin(elapsed * 1.4 + i * 1.1) * 0.05;
        if (fairyLitTimer >= 0) {
          const jarProgress = Math.max(0, Math.min(1, (fairyLitTimer - i * 0.14) / 0.35));
          fairyJarMaterials[i].emissiveIntensity = 0.25 + jarProgress * 1.25;
          fairyJarHalos[i].scale.setScalar(0.65 + jarProgress * 0.7);
          (fairyJarHalos[i].material as THREE.SpriteMaterial).opacity = 0.3 + jarProgress * 0.52;
        }
      }
      if (fairyLitTimer >= 0) {
        fairyLitTimer += dt;
        lanternFill.intensity = 2.25 + Math.sin(elapsed * 2.2) * 0.18;
      }

      if (emberInst.visible) {
        let alive = false;
        for (let i = 0; i < emberCount; i++) {
          const e = embers[i];
          e.y += e.vy * dt;
          const fade = Math.max(0, 1 - (e.y - 0.35) / 2.2);
          if (fade > 0.02) alive = true;
          emberDummy.position.set(
            e.x + Math.sin(elapsed * 4 + i) * 0.08,
            e.y,
            e.z + Math.cos(elapsed * 3.5 + i) * 0.06,
          );
          emberDummy.scale.setScalar(fade * 1.1);
          emberDummy.rotation.y = elapsed * 4 + i;
          emberDummy.updateMatrix();
          emberInst.setMatrixAt(i, emberDummy.matrix);
        }
        emberInst.instanceMatrix.needsUpdate = true;
        if (!alive) emberInst.visible = false;
      }

      // Teapot lift -> tilt -> pour golden tea stream -> gentle settle
      if (teaPourElapsed >= 0) {
        teaPourElapsed += dt;
        const dur = 2.0;
        if (teaPourElapsed < dur) {
          const lift = Math.sin((teaPourElapsed / dur) * Math.PI);
          teapot.position.set(
            THREE.MathUtils.lerp(0.06, -0.02, lift),
            0.62 + lift * 0.22,
            THREE.MathUtils.lerp(0, 0.04, lift),
          );
          teapot.rotation.z = lift * 0.58;
          teaPourStream.visible = lift > 0.65;
        } else {
          teaPourElapsed = -1;
          teapot.position.set(0.06, 0.62, 0);
          teapot.rotation.z = 0;
          teaPourStream.visible = false;
        }
      }

      if (teaBrewingTimer > 0) {
        teaBrewingTimer -= dt;
        for (let i = 0; i < steamPuffs.length; i++) {
          const puff = steamPuffs[i];
          puff.position.y = ((elapsed * 0.45 + i * 0.14) % 0.55);
          puff.scale.setScalar(0.75 + puff.position.y * 1.4);
        }
        if (teaBrewingTimer <= 0) {
          steamGroup.visible = false;
        }
      }
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
