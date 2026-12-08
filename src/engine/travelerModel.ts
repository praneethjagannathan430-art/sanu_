import * as THREE from 'three';
import type { SaniaAction, SaniaExpression } from '../types/world';

export interface TravelerRig {
  root: THREE.Group;
  body: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  scarfTail: THREE.Mesh;
  hairBack: THREE.Mesh;
  lockL: THREE.Mesh;
  lockR: THREE.Mesh;
  hipLPivot: THREE.Group;
  hipRPivot: THREE.Group;
  kneeLPivot: THREE.Group;
  kneeRPivot: THREE.Group;
  armLPivot: THREE.Group;
  armRPivot: THREE.Group;
  elbowLPivot: THREE.Group;
  elbowRPivot: THREE.Group;
  eyeL: THREE.Group;
  eyeR: THREE.Group;
  lidL: THREE.Mesh;
  lidR: THREE.Mesh;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  cheekL: THREE.Mesh;
  cheekR: THREE.Mesh;
  smileMouth: THREE.Mesh;
  amazedMouth: THREE.Group;
  aweSparkles: THREE.Group;
  breathPuff: THREE.Group;
}

export function createTravelerAvatar(contactShadowTex: THREE.Texture): TravelerRig {
  const root = new THREE.Group();
  root.name = 'SaniaRoot';

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0xd98a7c, roughness: 0.82 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x5c687c, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0cbb4, roughness: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xe6b599, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2e2320, roughness: 0.85 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf4e3cf, roughness: 0.88 });

  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xfffcf8 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x3b261d, roughness: 0.25 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x140d0a });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x261a16, roughness: 0.8 });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xe87b7b,
    transparent: true,
    opacity: 0.48,
  });
  const smileMat = new THREE.MeshStandardMaterial({ color: 0xa44d4b, roughness: 0.5 });
  const openMouthInnerMat = new THREE.MeshBasicMaterial({ color: 0x4b1f22 });
  const openMouthLipMat = new THREE.MeshStandardMaterial({ color: 0xd17270, roughness: 0.45 });

  // 2-Segment Articulated Legs (Hip -> Thigh -> Knee -> Shin + Boot)
  const makeLeg = (xPos: number) => {
    const hip = new THREE.Group();
    hip.position.set(xPos, 0.46, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.22, 10), skirtMat);
    thigh.position.y = -0.11;
    thigh.castShadow = true;

    const knee = new THREE.Group();
    knee.position.set(0, -0.22, 0);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.2, 10), skirtMat);
    shin.position.y = -0.1;
    shin.castShadow = true;

    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bootMat);
    boot.scale.set(0.95, 0.65, 1.35);
    boot.position.set(0, -0.21, 0.02);
    boot.castShadow = true;

    const sockCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.05, 0.055, 10),
      scarfMat,
    );
    sockCuff.position.set(0, -0.155, 0.005);

    knee.add(shin, sockCuff, boot);
    hip.add(thigh, knee);
    body.add(hip);
    return { hip, knee };
  };

  const legL = makeLeg(-0.09);
  const legR = makeLeg(0.09);

  // Waist-Pivoted Torso for expressive leaning, kneeling, and anticipation bounce
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.46, 0);
  body.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.245, 0.6, 16), coatMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Soft cream hem piping, wooden buttons & pocket flaps on Sania's coat
  const hemTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.242, 0.015, 8, 22),
    scarfMat,
  );
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = -0.01;
  torsoPivot.add(hemTrim);

  const buttonMat = new THREE.MeshStandardMaterial({ color: 0xf6ead9, roughness: 0.45 });
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10), buttonMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.42 - i * 0.11, 0.18 + i * 0.024);
    torsoPivot.add(btn);
  }

  const coatBelt = new THREE.Mesh(
    new THREE.TorusGeometry(0.195, 0.014, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xb96c60, roughness: 0.78 }),
  );
  coatBelt.rotation.x = Math.PI / 2;
  coatBelt.position.y = 0.27;
  torsoPivot.add(coatBelt);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.57;

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.03), scarfMat);
  scarfTail.position.set(-0.08, 0.44, -0.145);
  scarfTail.rotation.x = 0.22;
  torsoPivot.add(scarf, scarfTail);

  // 2-Segment Articulated Arms (Shoulder Cap -> UpperArm -> Elbow -> Forearm + Knit Cuff + Hand)
  const shoulderCapGeo = new THREE.SphereGeometry(0.046, 10, 10);
  const upperArmGeo = new THREE.CapsuleGeometry(0.04, 0.12, 6, 10);
  const forearmGeo = new THREE.CapsuleGeometry(0.037, 0.12, 6, 10);
  const cuffGeo = new THREE.CylinderGeometry(0.043, 0.042, 0.042, 10);
  const handGeo = new THREE.SphereGeometry(0.043, 10, 10);

  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.172, 0.51, 0);

    const shoulderCap = new THREE.Mesh(shoulderCapGeo, coatMat);
    shoulderCap.position.set(side * 0.01, -0.01, 0);
    shoulderCap.castShadow = true;

    const upperArm = new THREE.Mesh(upperArmGeo, coatMat);
    upperArm.position.set(side * 0.018, -0.09, 0);
    upperArm.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.02, -0.18, 0);

    const forearm = new THREE.Mesh(forearmGeo, coatMat);
    forearm.position.set(0, -0.08, 0);
    forearm.castShadow = true;

    const sleeveCuff = new THREE.Mesh(cuffGeo, scarfMat);
    sleeveCuff.position.set(0, -0.14, 0);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.18, 0.01);

    elbow.add(forearm, sleeveCuff, hand);
    shoulder.add(shoulderCap, upperArm, elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Expressive Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0.015);
  torsoPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.172, 22, 18), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Hair cap, swaying layered back hair, silk hair ribbon bow, framing locks & parted bangs
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.188, 22, 18), hairMat);
  hairCap.position.set(0, 0.022, -0.038);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.184, 20, 16), hairMat);
  hairBack.scale.set(1.04, 1.26, 0.82);
  hairBack.position.set(0, -0.085, -0.074);

  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), hairMat);
  hairBun.position.set(0, 0.035, -0.215);

  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xd47d70, roughness: 0.78 });
  const ribbonKnot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), ribbonMat);
  ribbonKnot.position.set(0, 0.072, -0.242);
  const ribbonLoopGeo = new THREE.ConeGeometry(0.026, 0.06, 8);
  const ribbonLoopL = new THREE.Mesh(ribbonLoopGeo, ribbonMat);
  ribbonLoopL.rotation.z = Math.PI / 2.2;
  ribbonLoopL.position.set(-0.036, 0.078, -0.244);
  const ribbonLoopR = new THREE.Mesh(ribbonLoopGeo, ribbonMat);
  ribbonLoopR.rotation.z = -Math.PI / 2.2;
  ribbonLoopR.position.set(0.036, 0.078, -0.244);

  const sideLockGeo = new THREE.CapsuleGeometry(0.042, 0.16, 6, 10);
  const lockL = new THREE.Mesh(sideLockGeo, hairMat);
  lockL.position.set(-0.152, -0.04, 0.035);
  lockL.rotation.z = 0.14;
  const lockR = new THREE.Mesh(sideLockGeo, hairMat);
  lockR.position.set(0.152, -0.04, 0.035);
  lockR.rotation.z = -0.14;

  const bangGeo = new THREE.SphereGeometry(0.085, 12, 10);
  bangGeo.scale(1.25, 0.55, 0.65);
  const bangL = new THREE.Mesh(bangGeo, hairMat);
  bangL.position.set(-0.072, 0.125, 0.115);
  bangL.rotation.z = 0.28;
  const bangR = new THREE.Mesh(bangGeo, hairMat);
  bangR.position.set(0.072, 0.125, 0.115);
  bangR.rotation.z = -0.28;

  headGroup.add(
    hairCap,
    hairBack,
    hairBun,
    ribbonKnot,
    ribbonLoopL,
    ribbonLoopR,
    lockL,
    lockR,
    bangL,
    bangR,
  );

  // Expressive Eyes (sclera + iris + pupil + catchlight)
  const makeEye = (xSign: number) => {
    const g = new THREE.Group();
    g.position.set(xSign * 0.062, 0.018, 0.154);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), scleraMat);
    sclera.scale.set(1.05, 1.15, 0.45);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), irisMat);
    iris.scale.set(1.0, 1.08, 0.45);
    iris.position.z = 0.008;

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.45);
    pupil.position.z = 0.014;

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), catchlightMat);
    catchlight.position.set(0.007, 0.009, 0.019);

    g.add(sclera, iris, pupil, catchlight);
    return g;
  };

  const eyeL = makeEye(-1);
  const eyeR = makeEye(1);
  headGroup.add(eyeL, eyeR);

  // Blink eyelids
  const lidGeo = new THREE.BoxGeometry(0.056, 0.016, 0.016);
  const lidL = new THREE.Mesh(lidGeo, skinMat);
  lidL.position.set(-0.062, 0.034, 0.166);
  lidL.visible = false;
  const lidR = new THREE.Mesh(lidGeo, skinMat);
  lidR.position.set(0.062, 0.034, 0.166);
  lidR.visible = false;
  headGroup.add(lidL, lidR);

  // Eyebrows
  const browGeo = new THREE.BoxGeometry(0.054, 0.012, 0.014);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.062, 0.066, 0.162);
  browL.rotation.z = 0.08;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.062, 0.066, 0.162);
  browR.rotation.z = -0.08;
  headGroup.add(browL, browR);

  // Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), noseMat);
  nose.scale.set(0.95, 0.85, 1.1);
  nose.position.set(0, -0.014, 0.172);
  headGroup.add(nose);

  // Rosy Cheeks
  const cheekGeo = new THREE.SphereGeometry(0.025, 10, 8);
  cheekGeo.scale(1.3, 0.78, 0.35);
  const cheekL = new THREE.Mesh(cheekGeo, blushMat);
  cheekL.position.set(-0.094, -0.03, 0.142);
  cheekL.rotation.y = -0.45;
  const cheekR = new THREE.Mesh(cheekGeo, blushMat);
  cheekR.position.set(0.094, -0.03, 0.142);
  cheekR.rotation.y = 0.45;
  headGroup.add(cheekL, cheekR);

  // Smile Mouth
  const smileMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.006, 8, 16, Math.PI * 0.82),
    smileMat,
  );
  smileMouth.position.set(0, -0.044, 0.164);
  smileMouth.rotation.z = Math.PI * 1.09;
  headGroup.add(smileMouth);

  // Open Amazed "O" Mouth
  const amazedMouth = new THREE.Group();
  amazedMouth.position.set(0, -0.056, 0.164);
  const mouthRim = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.007, 10, 18), openMouthLipMat);
  const mouthVoid = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), openMouthInnerMat);
  mouthVoid.scale.set(0.95, 1.15, 0.4);
  amazedMouth.add(mouthVoid, mouthRim);
  amazedMouth.visible = false;
  headGroup.add(amazedMouth);

  // Delight / Shock Star Sparkles around Sania's head
  const aweSparkles = new THREE.Group();
  aweSparkles.position.set(0, 1.08, 0.05);
  aweSparkles.visible = false;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  for (let i = 0; i < 6; i++) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), sparkMat);
    const a = (i / 6) * Math.PI * 2;
    star.position.set(Math.cos(a) * 0.28, (i % 2) * 0.1, Math.sin(a) * 0.24);
    aweSparkles.add(star);
  }
  torsoPivot.add(aweSparkles);

  // Animated Breath Wish Stream (visible during 'blow_wish')
  const breathPuff = new THREE.Group();
  breathPuff.position.set(0, -0.055, 0.22);
  breathPuff.visible = false;
  const puffMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d6,
    transparent: true,
    opacity: 0.72,
  });
  for (let i = 0; i < 4; i++) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.022 + i * 0.006, 8, 8), puffMat);
    wisp.position.set((i % 2 === 0 ? -1 : 1) * 0.02, 0, i * 0.12);
    breathPuff.add(wisp);
  }
  headGroup.add(breathPuff);

  return {
    root,
    body,
    torsoPivot,
    headGroup,
    scarfTail,
    hairBack,
    lockL,
    lockR,
    hipLPivot: legL.hip,
    hipRPivot: legR.hip,
    kneeLPivot: legL.knee,
    kneeRPivot: legR.knee,
    armLPivot: armL.shoulder,
    armRPivot: armR.shoulder,
    elbowLPivot: armL.elbow,
    elbowRPivot: armR.elbow,
    eyeL,
    eyeR,
    lidL,
    lidR,
    browL,
    browR,
    cheekL,
    cheekR,
    smileMouth,
    amazedMouth,
    aweSparkles,
    breathPuff,
  };
}

export function updateTravelerRig(
  rig: TravelerRig,
  opts: {
    dt: number;
    elapsed: number;
    action: SaniaAction;
    actionProgress: number; // 0..1 for timed choreographed actions
    expression: SaniaExpression;
    lookYawOffset?: number;
  },
): void {
  const { dt, elapsed, action, actionProgress, expression, lookYawOffset = 0 } = opts;
  const damp = (cur: number, target: number, lambda: number) =>
    THREE.MathUtils.damp(cur, target, lambda, dt);

  const isAwe =
    expression === 'shocked' ||
    expression === 'impressed' ||
    action === 'gasp' ||
    action === 'cheer';
  const isShocked = expression === 'shocked' || action === 'gasp';
  const isHappy = expression === 'happy' || isAwe;

  // Natural blinking
  const blinkCycle = elapsed % 4.1;
  const isBlinking = !isAwe && action !== 'blow_wish' && blinkCycle > 3.94;
  rig.lidL.visible = isBlinking;
  rig.lidR.visible = isBlinking;

  // Eye widening & subtle glance
  const targetEyeScale = isShocked ? 1.26 : isAwe ? 1.18 : 1.0;
  rig.eyeL.scale.x = damp(rig.eyeL.scale.x, targetEyeScale, 14);
  rig.eyeL.scale.y = damp(rig.eyeL.scale.y, targetEyeScale, 14);
  rig.eyeR.scale.x = damp(rig.eyeR.scale.x, targetEyeScale, 14);
  rig.eyeR.scale.y = damp(rig.eyeR.scale.y, targetEyeScale, 14);

  // Eyebrow animation
  const browTargetY = isShocked ? 0.092 : isAwe ? 0.084 : isHappy ? 0.072 : 0.066;
  const browTilt = isShocked ? 0.28 : isAwe ? 0.18 : 0.08;
  rig.browL.position.y = damp(rig.browL.position.y, browTargetY, 14);
  rig.browR.position.y = damp(rig.browR.position.y, browTargetY, 14);
  rig.browL.rotation.z = damp(rig.browL.rotation.z, browTilt, 14);
  rig.browR.rotation.z = damp(rig.browR.rotation.z, -browTilt, 14);

  // Mouth animation (blow_wish purse, amazed "O", or warm smile)
  if (action === 'blow_wish') {
    rig.amazedMouth.visible = true;
    rig.smileMouth.visible = false;
    rig.amazedMouth.scale.setScalar(0.58 + Math.sin(elapsed * 14) * 0.06);
  } else if (isAwe) {
    rig.amazedMouth.visible = true;
    rig.smileMouth.visible = false;
    const oScale = isShocked
      ? 1.18 + Math.sin(elapsed * 9) * 0.09
      : 0.98 + Math.sin(elapsed * 6) * 0.05;
    rig.amazedMouth.scale.setScalar(oScale);
  } else {
    rig.amazedMouth.visible = false;
    rig.smileMouth.visible = true;
    rig.smileMouth.scale.setScalar(isHappy ? 1.18 : 1.0);
  }

  rig.breathPuff.visible = action === 'blow_wish';
  if (rig.breathPuff.visible) {
    rig.breathPuff.children.forEach((c, idx) => {
      const flow = (elapsed * 2.2 + idx * 0.25) % 1;
      c.position.z = 0.08 + flow * 0.58;
      c.position.y = Math.sin(flow * 6) * 0.03;
      c.scale.setScalar(0.6 + flow * 1.1);
    });
  }

  // Cheek glow
  const blushMat = rig.cheekL.material as THREE.MeshBasicMaterial;
  blushMat.opacity = isAwe ? 0.78 : isHappy ? 0.62 : 0.45;

  // Sparkles around head during awe/shock
  rig.aweSparkles.visible = isAwe;
  if (isAwe) {
    rig.aweSparkles.rotation.y = elapsed * 2.8;
    rig.aweSparkles.position.y = 1.08 + Math.sin(elapsed * 5.2) * 0.05;
  }

  // Secondary spring motion on hair locks & scarf tail
  const motionEnergy = action === 'walk' ? 0.14 : action === 'gasp' || action === 'cheer' ? 0.18 : 0.04;
  rig.scarfTail.rotation.x = damp(
    rig.scarfTail.rotation.x,
    0.22 + motionEnergy * 1.5 + Math.sin(elapsed * 4.2) * motionEnergy,
    9,
  );
  rig.lockL.rotation.z = 0.14 + Math.sin(elapsed * 3.4) * motionEnergy * 0.55;
  rig.lockR.rotation.z = -0.14 - Math.sin(elapsed * 3.4 + 0.5) * motionEnergy * 0.55;
  rig.hairBack.rotation.x = damp(rig.hairBack.rotation.x, motionEnergy * 0.7, 8);

  // Target joint angles by choreographed action
  let bodyY = 0;
  let squashY = 1;
  let torsoRotX = 0;
  let torsoRotZ = 0;
  let headRotX = 0;
  let headRotZ = 0;
  let headRotY = lookYawOffset;

  let hipLX = 0;
  let hipRX = 0;
  let kneeLX = 0;
  let kneeRX = 0;

  let shLX = 0;
  let shRX = 0;
  let shLZ = 0.1;
  let shRZ = -0.1;
  let shLY = 0;
  let shRY = 0;
  let elLX = -0.15;
  let elRX = -0.15;
  let elLZ = 0;
  let elRZ = 0;

  if (action === 'gasp') {
    // Multi-beat Disney/Pixar shocked delight: quick surprise hop -> hands cupped beside her rosy cheeks!
    const hop = actionProgress < 0.35 ? Math.sin((actionProgress / 0.35) * Math.PI) * 0.16 : 0;
    const bounce = Math.abs(Math.sin(elapsed * 5.6)) * 0.028;
    bodyY = hop + bounce;
    squashY = actionProgress < 0.12 ? 0.94 : hop > 0.05 ? 1.05 : 1.0;

    torsoRotX = -0.08 + Math.sin(elapsed * 4.2) * 0.025;
    torsoRotZ = Math.sin(elapsed * 3.2) * 0.045;
    headRotX = -0.1;
    headRotZ = Math.sin(elapsed * 3.8) * 0.08;

    // Bend knees softly on landing/bounce
    kneeLX = 0.16 + bounce * 3;
    kneeRX = 0.16 + bounce * 3;
    hipLX = -0.1;
    hipRX = -0.1;

    // Raised upper arms + bent elbows bringing hands cleanly right beside her rosy cheeks!
    shLX = -1.98 + Math.sin(elapsed * 7) * 0.05;
    shRX = -1.98 - Math.sin(elapsed * 7) * 0.05;
    shLZ = -0.34;
    shRZ = 0.34;
    shLY = 0.32;
    shRY = -0.32;
    elLX = -1.14;
    elRX = -1.14;
    elLZ = 0.52;
    elRZ = -0.52;
  } else if (action === 'cheer') {
    // Joyful celebratory V-arms wave & happy spring hops!
    const hop = Math.abs(Math.sin(elapsed * 7.2)) * 0.12;
    bodyY = hop;
    squashY = hop < 0.02 ? 0.95 : 1.04;
    torsoRotX = -0.06;
    torsoRotZ = Math.sin(elapsed * 6) * 0.08;
    headRotX = -0.14;
    headRotZ = Math.sin(elapsed * 6) * 0.12;
    kneeLX = hop < 0.03 ? 0.25 : 0.06;
    kneeRX = hop < 0.03 ? 0.25 : 0.06;
    hipLX = -kneeLX * 0.6;
    hipRX = -kneeRX * 0.6;

    // Arms raised high overhead cheering & waving!
    shLX = -2.65 + Math.sin(elapsed * 9) * 0.2;
    shRX = -2.65 + Math.cos(elapsed * 9) * 0.2;
    shLZ = -0.48;
    shRZ = 0.48;
    elLX = -0.25 + Math.sin(elapsed * 9) * 0.22;
    elRX = -0.25 - Math.sin(elapsed * 9) * 0.22;
  } else if (action === 'pet') {
    // Kneeling / leaning gently forward, right hand stroking Cherry smoothly
    bodyY = -0.14;
    torsoRotX = 0.46;
    headRotX = 0.22;
    hipLX = -0.68;
    hipRX = -0.52;
    kneeLX = 0.95;
    kneeRX = 0.78;

    shLX = -0.25;
    elLX = -0.55;
    // Right hand strokes rhythmically over Cherry
    const stroke = Math.sin(elapsed * 6.8);
    shRX = -0.95 + stroke * 0.18;
    shRZ = -0.18;
    elRX = -0.55 - stroke * 0.22;
  } else if (action === 'blow_wish') {
    // Leaning warmly over the cake, hands clasped near chin, blowing out candles
    bodyY = 0;
    torsoRotX = 0.26;
    headRotX = 0.16;
    kneeLX = 0.12;
    kneeRX = 0.12;
    hipLX = -0.08;
    hipRX = -0.08;
    shLX = -1.25;
    shRX = -1.25;
    shLY = 0.45;
    shRY = -0.45;
    elLX = -1.35;
    elRX = -1.35;
    elLZ = 0.35;
    elRZ = -0.35;
  } else if (action === 'call') {
    // Beckoning friendly wave & warm lean toward Cherry
    bodyY = Math.abs(Math.sin(elapsed * 4.8)) * 0.025;
    torsoRotX = 0.14;
    headRotX = 0.1;
    headRotZ = Math.sin(elapsed * 4.2) * 0.06;
    kneeLX = 0.08;
    kneeRX = 0.08;
    hipLX = -0.06;
    hipRX = -0.06;
    shRX = -1.75;
    shRZ = 0.35 + Math.sin(elapsed * 11) * 0.25;
    elRX = -0.68 + Math.sin(elapsed * 11) * 0.35;
    shLX = -0.25;
    elLX = -0.45;
  } else if (action === 'toss') {
    // Playful underhand yarn toss arc
    const arc = Math.sin(actionProgress * Math.PI);
    bodyY = 0.05 * arc;
    torsoRotX = 0.18 * (1 - actionProgress) - 0.12 * actionProgress;
    torsoRotZ = -0.08 * arc;
    headRotX = -0.08;
    shRX = THREE.MathUtils.lerp(0.65, -1.65, Math.min(1, actionProgress * 1.35));
    elRX = -0.35 - arc * 0.25;
    shLX = 0.25 * arc;
    elLX = -0.35;
  } else if (action === 'dance') {
    // Joyful celebratory sway & twirl bounce
    const bounce = Math.abs(Math.sin(elapsed * 7.2)) * 0.085;
    const sway = Math.sin(elapsed * 3.6);
    bodyY = bounce;
    squashY = bounce < 0.02 ? 0.95 : 1.04;
    torsoRotZ = sway * 0.12;
    headRotZ = -sway * 0.14;
    kneeLX = Math.max(0, sway) * 0.28;
    kneeRX = Math.max(0, -sway) * 0.28;
    hipLX = -kneeLX * 0.6;
    hipRX = -kneeRX * 0.6;
    shLX = -1.45 + sway * 0.45;
    shRX = -1.45 - sway * 0.45;
    shLZ = -0.42;
    shRZ = 0.42;
    elLX = -0.55 + Math.cos(elapsed * 7.2) * 0.25;
    elRX = -0.55 - Math.cos(elapsed * 7.2) * 0.25;
  } else if (action === 'scoop' || action === 'pour') {
    // Expressive forward reach & toss/scoop arc
    const swing = Math.sin(actionProgress * Math.PI);
    torsoRotX = 0.24 * swing;
    headRotX = -0.06;
    shRX = -1.45 * swing - 0.25;
    elRX = -0.35 * (1 - swing) - 0.2;
    shLX = 0.25 * swing;
    elLX = -0.4;
    bodyY = 0.04 * swing;
  } else if (action === 'sit') {
    bodyY = -0.16;
    torsoRotX = -0.05;
    headRotZ = Math.sin(elapsed * 1.1) * 0.04;
    hipLX = -1.38;
    hipRX = -1.38;
    kneeLX = 1.32 + Math.sin(elapsed * 2.1) * 0.08;
    kneeRX = 1.32 - Math.sin(elapsed * 2.1) * 0.08;
    shLX = -0.35;
    shRX = -0.35;
    elLX = -0.6;
    elRX = -0.6;
  } else if (action === 'walk') {
    const cyc = elapsed * 8.5;
    const swing = Math.sin(cyc);
    bodyY = Math.abs(Math.sin(cyc)) * 0.04;
    torsoRotX = 0.06;
    torsoRotZ = Math.cos(cyc) * 0.03;
    hipLX = swing * 0.52;
    hipRX = -swing * 0.52;
    kneeLX = Math.max(0, -swing) * 0.55 + 0.08;
    kneeRX = Math.max(0, swing) * 0.55 + 0.08;
    shLX = -swing * 0.42;
    shRX = swing * 0.42;
    elLX = -0.25 - Math.max(0, swing) * 0.25;
    elRX = -0.25 - Math.max(0, -swing) * 0.25;
  } else {
    // Living idle: gentle breathing, subtle weight shift, relaxed arms
    const sway = Math.sin(elapsed * 1.35);
    bodyY = Math.sin(elapsed * 2.4) * 0.009;
    torsoRotZ = sway * 0.025;
    headRotZ = -sway * 0.035;
    headRotY = lookYawOffset + Math.sin(elapsed * 0.7) * 0.09;
    kneeLX = 0.04;
    kneeRX = 0.04;
    shLX = Math.sin(elapsed * 1.5) * 0.04;
    shRX = -Math.sin(elapsed * 1.5) * 0.04;
    elLX = -0.18;
    elRX = -0.18;
  }

  // Smooth yet snappy damping across all joints
  rig.body.position.y = damp(rig.body.position.y, bodyY, 18);
  rig.body.scale.set(
    damp(rig.body.scale.x, 1 / Math.sqrt(squashY), 18),
    damp(rig.body.scale.y, squashY, 18),
    damp(rig.body.scale.z, 1 / Math.sqrt(squashY), 18),
  );
  rig.torsoPivot.rotation.x = damp(rig.torsoPivot.rotation.x, torsoRotX, 18);
  rig.torsoPivot.rotation.z = damp(rig.torsoPivot.rotation.z, torsoRotZ, 18);
  rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, headRotX, 18);
  rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, headRotZ, 18);
  rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, headRotY, 16);

  rig.hipLPivot.rotation.x = damp(rig.hipLPivot.rotation.x, hipLX, 18);
  rig.hipRPivot.rotation.x = damp(rig.hipRPivot.rotation.x, hipRX, 18);
  rig.kneeLPivot.rotation.x = damp(rig.kneeLPivot.rotation.x, kneeLX, 18);
  rig.kneeRPivot.rotation.x = damp(rig.kneeRPivot.rotation.x, kneeRX, 18);

  rig.armLPivot.rotation.x = damp(rig.armLPivot.rotation.x, shLX, 22);
  rig.armRPivot.rotation.x = damp(rig.armRPivot.rotation.x, shRX, 22);
  rig.armLPivot.rotation.z = damp(rig.armLPivot.rotation.z, shLZ, 22);
  rig.armRPivot.rotation.z = damp(rig.armRPivot.rotation.z, shRZ, 22);
  rig.armLPivot.rotation.y = damp(rig.armLPivot.rotation.y, shLY, 22);
  rig.armRPivot.rotation.y = damp(rig.armRPivot.rotation.y, shRY, 22);

  rig.elbowLPivot.rotation.x = damp(rig.elbowLPivot.rotation.x, elLX, 22);
  rig.elbowRPivot.rotation.x = damp(rig.elbowRPivot.rotation.x, elRX, 22);
  rig.elbowLPivot.rotation.z = damp(rig.elbowLPivot.rotation.z, elLZ, 22);
  rig.elbowRPivot.rotation.z = damp(rig.elbowRPivot.rotation.z, elRZ, 22);
}
