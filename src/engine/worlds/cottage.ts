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

  const hemi = new THREE.HemisphereLight(0x9fb8c9, 0x5d412d, 0.65);
  group.add(hemi);

  // Soft misty daylight/rain light from scenic window
  const windowDir = new THREE.DirectionalLight(0xc2d6e0, 0.85);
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
  const hearthLight = new THREE.PointLight(0xff9c4a, 4.4, 12, 1.6);
  hearthLight.position.set(-2.35, 0.75, -2.55);
  group.add(hearthLight);

  // Warm ceiling lantern glow
  const lanternFill = new THREE.PointLight(0xffd7a1, 1.5, 11, 1.4);
  lanternFill.position.set(0.3, 3.0, 0.6);
  group.add(lanternFill);

  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodDark,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.06,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.woodFloor,
    color: 0xffffff,
    roughness: 0.72,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    color: 0xf1e3d1,
    roughness: 0.88,
  });

  // Floor + Hearth Rug
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 8.2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.025, 3.2),
    new THREE.MeshStandardMaterial({ map: textures.wovenRug, color: 0xffffff, roughness: 0.94 }),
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

  // Scenic Cottage Window + Exterior Misty Hills + Gentle Rain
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
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c746c, roughness: 0.92 });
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
  fpGroup.add(fpBase, fpPillarL, fpPillarR, fpChimney, fpMantel, fpBack);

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

  // Cherry's favorite cushioned hearth-side bed
  const catBed = new THREE.Group();
  catBed.position.set(-1.05, 0, -1.75);
  const catBedRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.1, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0xc88062, roughness: 0.9 }),
  );
  catBedRim.rotation.x = Math.PI / 2;
  catBedRim.position.y = 0.1;
  const catBedPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.09, 18),
    new THREE.MeshStandardMaterial({ color: 0xf4e4d0, roughness: 0.94 }),
  );
  catBedPad.position.y = 0.05;
  catBed.add(catBedRim, catBedPad);
  group.add(catBed);

  // Two Cozy Armchairs + Small Side Tea Table
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xe6d6c3, roughness: 0.88 });
  const chair1 = createCottageArmchair(timberMat, cushionMat);
  chair1.position.set(-2.35, 0, -0.35);
  chair1.rotation.y = 2.75;
  const chair2 = createCottageArmchair(timberMat, cushionMat);
  chair2.position.set(-0.2, 0, 0.65);
  chair2.rotation.y = -2.35;
  group.add(chair1, chair2);

  const teaTable = new THREE.Group();
  teaTable.position.set(-1.25, 0, 0.65);
  const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18), timberMat);
  tblTop.position.y = 0.5;
  const tblLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.5, 12), timberMat);
  tblLeg.position.y = 0.25;
  const teapot = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xd98e6e, roughness: 0.35 }),
  );
  teapot.position.set(0.06, 0.62, 0);
  const teacup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.04, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.4 }),
  );
  teacup.position.set(-0.14, 0.57, 0.08);
  teaTable.add(tblTop, tblLeg, teapot, teacup);
  group.add(teaTable);

  // Wooden Shelves on Right Wall with Jars & Books
  const shelves = new THREE.Group();
  shelves.position.set(4.2, 0, -0.4);
  const shelfCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.1, 1.8), timberMat);
  shelfCabinet.position.y = 1.05;
  shelfCabinet.castShadow = true;
  shelfCabinet.receiveShadow = true;
  shelves.add(shelfCabinet);
  const jarColors = [0xa8c3a0, 0xe2b782, 0xd48c7a, 0x8fa8be];
  for (let i = 0; i < 4; i++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.4 }),
    );
    jar.position.set(-0.15, 2.2, -0.55 + i * 0.34);
    shelves.add(jar);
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

  group.add(chairProxy, winProxy, shelfProxy);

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
    ],
    clickTargets: [chairProxy, winProxy, shelfProxy],
    cherryTargets: [
      { x: -1.05, z: -1.75 },
      { x: 0.9, z: -0.5 },
      { x: 1.4, z: 1.5 },
      { x: -1.9, z: 1.8 },
    ],
    bedTarget: { x: -1.05, y: 0.09, z: -1.75 },
    update: (_dt: number, elapsed: number) => {
      textures.raindropGlass.offset.y = (elapsed * 0.1) % 1;
      hearthLight.intensity = 4.2 + Math.sin(elapsed * 7.5) * 0.45 + Math.cos(elapsed * 12.1) * 0.2;
      for (let i = 0; i < flames.length; i++) {
        const fl = flames[i];
        fl.scale.y = 0.85 + Math.sin(elapsed * 9.5 + i * 1.7) * 0.25;
        fl.rotation.z = Math.sin(elapsed * 6.5 + i) * 0.12;
      }
    },
    dispose: () => {
      disposeGroupResources(group);
    },
  };
}
