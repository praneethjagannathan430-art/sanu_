import * as THREE from 'three';
import type { CherryBehavior } from '../types/world';

export interface CherryRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  earLeft: THREE.Mesh;
  earRight: THREE.Mesh;
  eyeLeftOpen: THREE.Group;
  eyeRightOpen: THREE.Group;
  eyelidLeft: THREE.Mesh;
  eyelidRight: THREE.Mesh;
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  tailSegments: THREE.Group[];
  hitProxy: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  purrHeartGroup: THREE.Group;
}

const _lookTargetLocal = new THREE.Vector3();

export function createCherryCat(contactShadowTex: THREE.Texture): CherryRig {
  const root = new THREE.Group();
  root.name = 'CherryRoot';

  const orangeFurMat = new THREE.MeshStandardMaterial({
    color: 0xf2a666,
    roughness: 0.78,
    metalness: 0.02,
  });
  const warmStripeMat = new THREE.MeshStandardMaterial({
    color: 0xd9803f,
    roughness: 0.82,
    metalness: 0.02,
  });
  const creamFurMat = new THREE.MeshStandardMaterial({
    color: 0xfbe9d4,
    roughness: 0.76,
    metalness: 0.02,
  });
  const pinkNoseMat = new THREE.MeshStandardMaterial({
    color: 0xe88e8b,
    roughness: 0.45,
    metalness: 0.05,
  });
  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: 0x6f8b52,
    roughness: 0.25,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x1c1714,
    roughness: 0.15,
    metalness: 0.1,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xfff5ea,
    roughness: 0.5,
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 24),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.014;
  root.add(shadowDisc);

  // Body container (pivoted so legs stand cleanly at y=0)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.22;
  root.add(bodyGroup);

  // Torso (rounded ellipsoid)
  const torsoGeo = new THREE.SphereGeometry(0.18, 22, 18);
  torsoGeo.scale(0.92, 0.88, 1.48);
  const torso = new THREE.Mesh(torsoGeo, orangeFurMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Soft cream chest bib
  const chestGeo = new THREE.SphereGeometry(0.125, 16, 14);
  chestGeo.scale(0.9, 0.95, 0.85);
  const chest = new THREE.Mesh(chestGeo, creamFurMat);
  chest.position.set(0, -0.02, 0.17);
  chest.castShadow = true;
  bodyGroup.add(chest);

  // Subtle marmalade tabby back stripes
  for (let i = 0; i < 3; i++) {
    const stripeGeo = new THREE.TorusGeometry(0.145, 0.016, 8, 18, Math.PI * 0.9);
    const stripe = new THREE.Mesh(stripeGeo, warmStripeMat);
    stripe.rotation.z = Math.PI * 0.05;
    stripe.rotation.y = Math.PI / 2;
    stripe.position.set(0, 0.055, -0.08 + i * 0.09);
    stripe.scale.set(0.85, 0.9, 1);
    bodyGroup.add(stripe);
  }

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.14, 0.24);
  bodyGroup.add(headGroup);

  const craniumGeo = new THREE.SphereGeometry(0.155, 22, 18);
  craniumGeo.scale(1.06, 0.96, 0.98);
  const cranium = new THREE.Mesh(craniumGeo, orangeFurMat);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Cream muzzle cheeks
  const muzzleGeo = new THREE.SphereGeometry(0.055, 14, 12);
  muzzleGeo.scale(1.15, 0.85, 0.95);
  const muzzleL = new THREE.Mesh(muzzleGeo, creamFurMat);
  muzzleL.position.set(-0.042, -0.04, 0.125);
  const muzzleR = new THREE.Mesh(muzzleGeo, creamFurMat);
  muzzleR.position.set(0.042, -0.04, 0.125);
  headGroup.add(muzzleL, muzzleR);

  // Nose
  const noseGeo = new THREE.ConeGeometry(0.022, 0.02, 3);
  const nose = new THREE.Mesh(noseGeo, pinkNoseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.015, 0.155);
  headGroup.add(nose);

  // Forehead tabby mark
  const foreheadMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.045, 0.02),
    warmStripeMat,
  );
  foreheadMark.position.set(0, 0.09, 0.128);
  foreheadMark.rotation.x = -0.35;
  headGroup.add(foreheadMark);

  // Ears
  const earGeo = new THREE.ConeGeometry(0.055, 0.11, 4);
  const earInnerGeo = new THREE.ConeGeometry(0.032, 0.075, 4);

  const earLeft = new THREE.Mesh(earGeo, orangeFurMat);
  earLeft.position.set(-0.095, 0.13, 0.01);
  earLeft.rotation.z = 0.34;
  earLeft.rotation.y = 0.25;
  earLeft.castShadow = true;
  const earLeftInner = new THREE.Mesh(earInnerGeo, pinkNoseMat);
  earLeftInner.position.set(0, -0.005, 0.014);
  earLeft.add(earLeftInner);

  const earRight = new THREE.Mesh(earGeo, orangeFurMat);
  earRight.position.set(0.095, 0.13, 0.01);
  earRight.rotation.z = -0.34;
  earRight.rotation.y = -0.25;
  earRight.castShadow = true;
  const earRightInner = new THREE.Mesh(earInnerGeo, pinkNoseMat);
  earRightInner.position.set(0, -0.005, 0.014);
  earRight.add(earRightInner);
  headGroup.add(earLeft, earRight);

  // Expressive Eyes (open + closed sleeping eyelids)
  const makeEye = (xSign: number) => {
    const group = new THREE.Group();
    group.position.set(xSign * 0.062, 0.025, 0.128);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.027, 14, 12), eyeIrisMat);
    iris.scale.set(1, 1.08, 0.55);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), pupilMat);
    pupil.scale.set(0.7, 1.05, 0.55);
    pupil.position.z = 0.011;
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), catchlightMat);
    catchlight.position.set(0.007, 0.009, 0.018);
    group.add(iris, pupil, catchlight);
    return group;
  };

  const eyeLeftOpen = makeEye(-1);
  const eyeRightOpen = makeEye(1);
  headGroup.add(eyeLeftOpen, eyeRightOpen);

  const eyelidGeo = new THREE.BoxGeometry(0.046, 0.008, 0.012);
  const eyelidLeft = new THREE.Mesh(eyelidGeo, warmStripeMat);
  eyelidLeft.position.set(-0.062, 0.022, 0.142);
  eyelidLeft.rotation.z = 0.12;
  const eyelidRight = new THREE.Mesh(eyelidGeo, warmStripeMat);
  eyelidRight.position.set(0.062, 0.022, 0.142);
  eyelidRight.rotation.z = -0.12;
  headGroup.add(eyelidLeft, eyelidRight);

  // Whiskers
  const whiskerGeo = new THREE.CylinderGeometry(0.0022, 0.001, 0.11, 6);
  for (let side of [-1, 1]) {
    for (let row = -1; row <= 1; row++) {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(side * 0.095, -0.025 + row * 0.014, 0.12);
      w.rotation.z = Math.PI / 2 - side * (0.12 * row);
      w.rotation.y = side * 0.25;
      headGroup.add(w);
    }
  }

  // Articulated Legs with cream paws
  const makeLeg = (x: number, z: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(x, -0.04, z);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.1, 8, 12), orangeFurMat);
    limb.position.y = -0.08;
    limb.castShadow = true;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), creamFurMat);
    paw.scale.set(1.0, 0.65, 1.2);
    paw.position.set(0, -0.155, 0.016);
    paw.castShadow = true;
    legPivot.add(limb, paw);
    bodyGroup.add(legPivot);
    return legPivot;
  };

  const legFL = makeLeg(-0.085, 0.13);
  const legFR = makeLeg(0.085, 0.13);
  const legBL = makeLeg(-0.09, -0.14);
  const legBR = makeLeg(0.09, -0.14);

  // Articulated 4-segment tail
  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Object3D = bodyGroup;
  for (let i = 0; i < 4; i++) {
    const segGroup = new THREE.Group();
    if (i === 0) {
      segGroup.position.set(0, 0.03, -0.23);
    } else {
      segGroup.position.set(0, 0.085, 0);
    }
    const radiusTop = i === 3 ? 0.026 : 0.032 - i * 0.002;
    const radiusBot = 0.035 - i * 0.002;
    const segMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusTop, radiusBot, 0.095, 10),
      i === 3 ? creamFurMat : orangeFurMat,
    );
    segMesh.position.y = 0.045;
    segMesh.castShadow = true;
    segGroup.add(segMesh);
    parentTail.add(segGroup);
    tailSegments.push(segGroup);
    parentTail = segGroup;
  }

  // Little floating affection / purr sparkles above Cherry when petted
  const purrHeartGroup = new THREE.Group();
  purrHeartGroup.position.set(0, 0.65, 0);
  purrHeartGroup.visible = false;
  const sparkleMat = new THREE.MeshBasicMaterial({
    color: 0xffd194,
    transparent: true,
    opacity: 0.9,
  });
  for (let i = 0; i < 4; i++) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), sparkleMat);
    orb.position.set(Math.cos(i * 1.6) * 0.16, i * 0.07, Math.sin(i * 1.6) * 0.16);
    purrHeartGroup.add(orb);
  }
  root.add(purrHeartGroup);

  // Invisible simplified raycast hit proxy (larger for cozy clicking/tapping)
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 0.28, 0.05);
  hitProxy.userData = { interactId: 'cherry' };
  root.add(hitProxy);

  return {
    root,
    bodyGroup,
    headGroup,
    earLeft,
    earRight,
    eyeLeftOpen,
    eyeRightOpen,
    eyelidLeft,
    eyelidRight,
    legFL,
    legFR,
    legBL,
    legBR,
    tailSegments,
    hitProxy,
    shadowDisc,
    purrHeartGroup,
  };
}

export function updateCherryRig(
  rig: CherryRig,
  behavior: CherryBehavior,
  dt: number,
  elapsed: number,
  moveSpeed: number,
  lookTargetWorld?: THREE.Vector3,
): void {
  const damp = (cur: number, target: number, lambda: number) =>
    THREE.MathUtils.damp(cur, target, lambda, dt);

  const isSleeping = behavior === 'sleeping';
  rig.eyeLeftOpen.visible = !isSleeping;
  rig.eyeRightOpen.visible = !isSleeping;
  rig.eyelidLeft.visible = isSleeping;
  rig.eyelidRight.visible = isSleeping;

  // Gentle breathing scale
  const breath = Math.sin(elapsed * (isSleeping ? 1.7 : 2.6)) * 0.025;
  rig.bodyGroup.scale.set(1 + breath * 0.6, 1 + breath, 1);

  if (behavior === 'sleeping') {
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, 0.125, 6);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.05, 6);
    rig.headGroup.position.y = damp(rig.headGroup.position.y, 0.05, 6);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, 0.35, 6);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0.35, 6);
    rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0.18, 6);

    rig.legFL.rotation.x = damp(rig.legFL.rotation.x, -1.1, 6);
    rig.legFR.rotation.x = damp(rig.legFR.rotation.x, -1.1, 6);
    rig.legBL.rotation.x = damp(rig.legBL.rotation.x, 1.0, 6);
    rig.legBR.rotation.x = damp(rig.legBR.rotation.x, 1.0, 6);

    for (let i = 0; i < rig.tailSegments.length; i++) {
      rig.tailSegments[i].rotation.x = damp(rig.tailSegments[i].rotation.x, i === 0 ? 1.25 : 0.35, 5);
      rig.tailSegments[i].rotation.z = damp(
        rig.tailSegments[i].rotation.z,
        (i === 0 ? 0.55 : 0.42) + Math.sin(elapsed * 0.9 + i) * 0.03,
        5,
      );
    }
  } else if (behavior === 'stretching') {
    const arch = Math.sin(elapsed * 4) * 0.12;
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, 0.19, 8);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.32, 8);
    rig.headGroup.position.y = damp(rig.headGroup.position.y, 0.1, 8);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.35, 8);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0, 8);
    rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 8);

    rig.legFL.rotation.x = damp(rig.legFL.rotation.x, -0.65, 8);
    rig.legFR.rotation.x = damp(rig.legFR.rotation.x, -0.65, 8);
    rig.legBL.rotation.x = damp(rig.legBL.rotation.x, 0.25, 8);
    rig.legBR.rotation.x = damp(rig.legBR.rotation.x, 0.25, 8);

    for (let i = 0; i < rig.tailSegments.length; i++) {
      rig.tailSegments[i].rotation.x = damp(rig.tailSegments[i].rotation.x, -0.2 + arch, 6);
      rig.tailSegments[i].rotation.z = damp(rig.tailSegments[i].rotation.z, 0, 6);
    }
  } else if (behavior === 'sitting') {
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, 0.21, 7);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, -0.38, 7);
    rig.headGroup.position.y = damp(rig.headGroup.position.y, 0.18, 7);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, 0.32, 7);
    rig.legFL.rotation.x = damp(rig.legFL.rotation.x, 0.35, 7);
    rig.legFR.rotation.x = damp(rig.legFR.rotation.x, 0.35, 7);
    rig.legBL.rotation.x = damp(rig.legBL.rotation.x, -0.75, 7);
    rig.legBR.rotation.x = damp(rig.legBR.rotation.x, -0.75, 7);

    for (let i = 0; i < rig.tailSegments.length; i++) {
      rig.tailSegments[i].rotation.x = damp(rig.tailSegments[i].rotation.x, -0.55, 6);
      rig.tailSegments[i].rotation.z = damp(
        rig.tailSegments[i].rotation.z,
        Math.sin(elapsed * 2.1 + i * 0.6) * 0.22,
        6,
      );
    }
  } else if (behavior === 'walking' || behavior === 'following' || behavior === 'chasing') {
    const strideFreq = behavior === 'chasing' ? 12 : 8.5;
    const swing = Math.sin(elapsed * strideFreq) * Math.min(0.6, 0.25 + moveSpeed * 0.22);
    rig.bodyGroup.position.y = damp(
      rig.bodyGroup.position.y,
      0.22 + Math.abs(Math.sin(elapsed * strideFreq)) * 0.025,
      12,
    );
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.03, 8);
    rig.headGroup.position.y = damp(rig.headGroup.position.y, 0.14, 8);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.05, 8);
    rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 8);

    rig.legFL.rotation.x = swing;
    rig.legBR.rotation.x = swing;
    rig.legFR.rotation.x = -swing;
    rig.legBL.rotation.x = -swing;

    for (let i = 0; i < rig.tailSegments.length; i++) {
      rig.tailSegments[i].rotation.x = damp(rig.tailSegments[i].rotation.x, -0.22, 8);
      rig.tailSegments[i].rotation.z = Math.sin(elapsed * 4.5 + i * 0.7) * 0.25;
    }
  } else {
    // idle / waking / petted
    const happyBob = behavior === 'petted' ? Math.sin(elapsed * 9) * 0.025 : 0;
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, 0.22 + happyBob, 9);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0, 8);
    rig.headGroup.position.y = damp(rig.headGroup.position.y, 0.14, 8);
    rig.headGroup.rotation.x = damp(
      rig.headGroup.rotation.x,
      behavior === 'petted' ? -0.18 : 0,
      8,
    );
    rig.headGroup.rotation.z = damp(
      rig.headGroup.rotation.z,
      behavior === 'petted' ? Math.sin(elapsed * 5) * 0.14 : 0,
      8,
    );

    rig.legFL.rotation.x = damp(rig.legFL.rotation.x, 0, 8);
    rig.legFR.rotation.x = damp(rig.legFR.rotation.x, 0, 8);
    rig.legBL.rotation.x = damp(rig.legBL.rotation.x, 0, 8);
    rig.legBR.rotation.x = damp(rig.legBR.rotation.x, 0, 8);

    const wagSpeed = behavior === 'petted' ? 6.5 : 2.2;
    const wagAmp = behavior === 'petted' ? 0.35 : 0.15;
    for (let i = 0; i < rig.tailSegments.length; i++) {
      rig.tailSegments[i].rotation.x = damp(rig.tailSegments[i].rotation.x, -0.26, 6);
      rig.tailSegments[i].rotation.z = Math.sin(elapsed * wagSpeed + i * 0.65) * wagAmp;
    }
  }

  // Subtle head gaze tracking toward player when awake and not walking away
  if (
    !isSleeping &&
    behavior !== 'stretching' &&
    behavior !== 'walking' &&
    behavior !== 'chasing' &&
    lookTargetWorld
  ) {
    _lookTargetLocal.copy(lookTargetWorld);
    rig.root.worldToLocal(_lookTargetLocal);
    const yawToPlayer = Math.atan2(_lookTargetLocal.x, _lookTargetLocal.z);
    const clampedYaw = THREE.MathUtils.clamp(yawToPlayer, -0.8, 0.8);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, clampedYaw, 5);
  } else if (!isSleeping) {
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, 0, 5);
  }

  // Ear twitch micro-life
  const earTwitch = Math.sin(elapsed * 3.1) > 0.96 ? 0.25 : 0;
  rig.earLeft.rotation.z = 0.34 + earTwitch;

  // Affection sparkles visibility
  rig.purrHeartGroup.visible = behavior === 'petted';
  if (rig.purrHeartGroup.visible) {
    rig.purrHeartGroup.rotation.y += dt * 2.2;
    rig.purrHeartGroup.position.y = 0.62 + Math.sin(elapsed * 4) * 0.05;
  }
}
