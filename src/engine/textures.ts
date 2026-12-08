import * as THREE from 'three';

export interface TextureLibrary {
  woodFloor: THREE.CanvasTexture;
  woodDark: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  laceTrim: THREE.CanvasTexture;
  wovenRug: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  grassMeadow: THREE.CanvasTexture;
  stonePath: THREE.CanvasTexture;
  quiltFabric: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowOrb: THREE.CanvasTexture;
  raindropGlass: THREE.CanvasTexture;
  framedArt: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinearTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): TextureLibrary {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Warm Honey Wood Floor + Matching Linear Plank Bump Map
  const [woodC, woodCtx] = makeCanvas(512, 512);
  const [woodBC, woodBCtx] = makeCanvas(512, 512);
  woodCtx.fillStyle = '#9a6b48';
  woodCtx.fillRect(0, 0, 512, 512);
  woodBCtx.fillStyle = '#b4b4b4';
  woodBCtx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const rowH = 512 / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const shade = (r % 3) * 8 - 8;
    woodCtx.fillStyle = `rgb(${154 + shade}, ${107 + shade}, ${72 + Math.floor(shade * 0.7)})`;
    woodCtx.fillRect(0, r * rowH, 512, rowH - 2);
    woodBCtx.fillStyle = `rgb(${180 + shade}, ${180 + shade}, ${180 + shade})`;
    woodBCtx.fillRect(0, r * rowH, 512, rowH - 3);

    // Organic grain streaks
    woodCtx.strokeStyle = 'rgba(72, 42, 22, 0.18)';
    woodCtx.lineWidth = 1.5;
    woodBCtx.strokeStyle = 'rgba(130, 130, 130, 0.35)';
    woodBCtx.lineWidth = 1.2;
    for (let g = 0; g < 18; g++) {
      const y = r * rowH + 4 + ((g * 17) % (rowH - 8));
      const c1 = (g % 2) * 3 - 1.5;
      woodCtx.beginPath();
      woodCtx.moveTo(0, y);
      woodCtx.bezierCurveTo(170, y + c1, 340, y - c1, 512, y);
      woodCtx.stroke();

      woodBCtx.beginPath();
      woodBCtx.moveTo(0, y);
      woodBCtx.bezierCurveTo(170, y + c1, 340, y - c1, 512, y);
      woodBCtx.stroke();
    }
    // Deep recessed plank seam
    woodCtx.fillStyle = 'rgba(54, 32, 18, 0.48)';
    woodCtx.fillRect(0, (r + 1) * rowH - 2, 512, 2);
    woodBCtx.fillStyle = '#383838';
    woodBCtx.fillRect(0, (r + 1) * rowH - 3, 512, 3);

    const jointX = ((r * 193 + 90) % 420) + 40;
    woodCtx.fillRect(jointX, r * rowH, 2, rowH);
    woodBCtx.fillRect(jointX, r * rowH, 3, rowH);
  }
  const woodFloor = finalizeColorTexture(woodC, aniso, 4, 4);
  const woodBump = finalizeLinearTexture(woodBC, aniso, 4, 4);

  // 2. Darker Timber Wood
  const [darkC, darkCtx] = makeCanvas(256, 256);
  darkCtx.fillStyle = '#5c3c27';
  darkCtx.fillRect(0, 0, 256, 256);
  darkCtx.strokeStyle = 'rgba(30, 16, 8, 0.28)';
  for (let i = 0; i < 42; i++) {
    const y = (i * 6.2) % 256;
    darkCtx.beginPath();
    darkCtx.moveTo(0, y);
    darkCtx.lineTo(256, y + Math.sin(i) * 3.5);
    darkCtx.stroke();
  }
  const woodDark = finalizeColorTexture(darkC, aniso, 2, 2);

  // 3. Linear Stone / Plaster Micro-Bump Map
  const [stoneBC, stoneBCtx] = makeCanvas(256, 256);
  stoneBCtx.fillStyle = '#8e8e8e';
  stoneBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const x = (i * 67) % 256;
    const y = (i * 113) % 256;
    const r = 1.5 + (i % 4);
    const v = 105 + ((i * 29) % 90);
    stoneBCtx.fillStyle = `rgb(${v},${v},${v})`;
    stoneBCtx.beginPath();
    stoneBCtx.arc(x, y, r, 0, Math.PI * 2);
    stoneBCtx.fill();
  }
  const stoneBump = finalizeLinearTexture(stoneBC, aniso, 3, 3);

  // 4. Cozy Woven Rug + Weave Bump
  const [rugC, rugCtx] = makeCanvas(512, 512);
  const [fabBC, fabBCtx] = makeCanvas(256, 256);
  rugCtx.fillStyle = '#e7d7c3';
  rugCtx.fillRect(0, 0, 512, 512);
  fabBCtx.fillStyle = '#808080';
  fabBCtx.fillRect(0, 0, 256, 256);

  rugCtx.fillStyle = 'rgba(182, 148, 118, 0.22)';
  fabBCtx.fillStyle = 'rgba(215, 215, 215, 0.35)';
  for (let y = 0; y < 512; y += 6) {
    rugCtx.fillRect(0, y, 512, 2);
    if (y < 256) fabBCtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 512; x += 8) {
    rugCtx.fillRect(x, 0, 2, 512);
    if (x < 256) fabBCtx.fillRect(x, 0, 2, 256);
  }
  // Ornate cozy geometric rug border & subtle center diamond
  rugCtx.strokeStyle = '#c88761';
  rugCtx.lineWidth = 18;
  rugCtx.strokeRect(28, 28, 456, 456);
  rugCtx.strokeStyle = '#899b7c';
  rugCtx.lineWidth = 6;
  rugCtx.strokeRect(52, 52, 408, 408);
  rugCtx.strokeStyle = 'rgba(200, 135, 97, 0.45)';
  rugCtx.lineWidth = 5;
  rugCtx.beginPath();
  rugCtx.moveTo(256, 115);
  rugCtx.lineTo(397, 256);
  rugCtx.lineTo(256, 397);
  rugCtx.lineTo(115, 256);
  rugCtx.closePath();
  rugCtx.stroke();
  const wovenRug = finalizeColorTexture(rugC, aniso, 1, 1);
  const fabricBump = finalizeLinearTexture(fabBC, aniso, 2, 2);

  // 5. Warm Pastel Linen-Textured Plaster Wall
  const [wallC, wallCtx] = makeCanvas(256, 256);
  wallCtx.fillStyle = '#efe4d6';
  wallCtx.fillRect(0, 0, 256, 256);
  wallCtx.strokeStyle = 'rgba(255, 250, 244, 0.22)';
  wallCtx.lineWidth = 1;
  for (let x = 0; x < 256; x += 8) {
    wallCtx.beginPath();
    wallCtx.moveTo(x, 0);
    wallCtx.lineTo(x, 256);
    wallCtx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    wallCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(155,130,105,0.07)';
    wallCtx.fillRect(x, y, 3, 3);
  }
  const plasterWall = finalizeColorTexture(wallC, aniso, 4, 2);

  // 5b. Linear Tree Bark Groove Bump Map
  const [barkBC, barkBCtx] = makeCanvas(128, 256);
  barkBCtx.fillStyle = '#808080';
  barkBCtx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 38; i++) {
    const x = (i * 11) % 128;
    barkBCtx.strokeStyle = i % 2 === 0 ? '#424242' : '#bcbcbc';
    barkBCtx.lineWidth = 2 + (i % 3);
    barkBCtx.beginPath();
    barkBCtx.moveTo(x, 0);
    barkBCtx.bezierCurveTo(x + 4, 85, x - 4, 170, x, 256);
    barkBCtx.stroke();
  }
  const barkBump = finalizeLinearTexture(barkBC, aniso, 2, 2);

  // 5c. Scalloped Tablecloth Lace Trim Texture
  const [laceC, laceCtx] = makeCanvas(256, 64);
  laceCtx.clearRect(0, 0, 256, 64);
  laceCtx.fillStyle = 'rgba(255, 249, 240, 0.94)';
  laceCtx.fillRect(0, 0, 256, 30);
  for (let x = 16; x < 256; x += 32) {
    laceCtx.beginPath();
    laceCtx.arc(x, 30, 16, 0, Math.PI, false);
    laceCtx.fill();
    laceCtx.strokeStyle = 'rgba(225, 198, 172, 0.7)';
    laceCtx.lineWidth = 2;
    laceCtx.stroke();
  }
  const laceTrim = finalizeColorTexture(laceC, aniso, 6, 1);

  // 6. Lush Soft Meadow Grass with Clover & Wildflower Specks
  const [grassC, grassCtx] = makeCanvas(512, 512);
  grassCtx.fillStyle = '#6c9c5c';
  grassCtx.fillRect(0, 0, 512, 512);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let c = 0; c < 80; c++) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const cr = 12 + rand() * 24;
    grassCtx.fillStyle = c % 2 === 0 ? 'rgba(92, 138, 76, 0.24)' : 'rgba(135, 180, 110, 0.2)';
    grassCtx.beginPath();
    grassCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    grassCtx.fill();
  }
  for (let i = 0; i < 3800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const h = 4 + rand() * 8;
    const pick = i % 4;
    grassCtx.strokeStyle =
      pick === 0 ? '#80b26d' : pick === 1 ? '#5b864c' : pick === 2 ? '#90bf7b' : '#639054';
    grassCtx.lineWidth = 1.4;
    grassCtx.beginPath();
    grassCtx.moveTo(x, y);
    grassCtx.lineTo(x + (rand() - 0.5) * 4, y - h);
    grassCtx.stroke();
  }
  const grassMeadow = finalizeColorTexture(grassC, aniso, 10, 10);

  // 7. Warm Garden Stepping Stone / Gravel Path
  const [pathC, pathCtx] = makeCanvas(256, 256);
  pathCtx.fillStyle = '#c8b8a2';
  pathCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 450; i++) {
    const x = (i * 53) % 256;
    const y = (i * 89) % 256;
    const r = 2 + (i % 5);
    pathCtx.fillStyle = i % 2 === 0 ? 'rgba(156, 139, 118, 0.36)' : 'rgba(229, 219, 204, 0.42)';
    pathCtx.beginPath();
    pathCtx.arc(x, y, r, 0, Math.PI * 2);
    pathCtx.fill();
  }
  const stonePath = finalizeColorTexture(pathC, aniso, 2, 8);

  // 8. Cozy Soft Patchwork Quilt Fabric with Stitching
  const [quiltC, quiltCtx] = makeCanvas(256, 256);
  quiltCtx.fillStyle = '#f2dfd3';
  quiltCtx.fillRect(0, 0, 256, 256);
  const colors = ['#e8c5b5', '#d9e0cc', '#f3e7d9', '#e5ccb8'];
  const cell = 64;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      quiltCtx.fillStyle = colors[(gx + gy) % colors.length];
      quiltCtx.fillRect(gx * cell + 2, gy * cell + 2, cell - 4, cell - 4);
      quiltCtx.strokeStyle = 'rgba(255, 248, 240, 0.5)';
      quiltCtx.setLineDash([4, 4]);
      quiltCtx.strokeRect(gx * cell + 7, gy * cell + 7, cell - 14, cell - 14);
      quiltCtx.setLineDash([]);
    }
  }
  const quiltFabric = finalizeColorTexture(quiltC, aniso, 2, 2);

  // 9. Soft Radial Contact Shadow Disc
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 14, 10, 0.56)');
  grad.addColorStop(0.55, 'rgba(20, 14, 10, 0.22)');
  grad.addColorStop(1, 'rgba(20, 14, 10, 0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 10. Warm Radial Glow Halo Sprite Texture (for lamps, candles, fireflies, lanterns)
  const [glowC, glowCtx] = makeCanvas(128, 128);
  const gGrad = glowCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gGrad.addColorStop(0, 'rgba(255, 245, 220, 0.95)');
  gGrad.addColorStop(0.32, 'rgba(255, 214, 145, 0.45)');
  gGrad.addColorStop(0.7, 'rgba(255, 185, 110, 0.12)');
  gGrad.addColorStop(1, 'rgba(255, 185, 110, 0)');
  glowCtx.fillStyle = gGrad;
  glowCtx.fillRect(0, 0, 128, 128);
  const glowOrb = new THREE.CanvasTexture(glowC);
  glowOrb.colorSpace = THREE.SRGBColorSpace;
  glowOrb.needsUpdate = true;

  // 11. Raindrop Streak Glass Overlay
  const [rainC, rainCtx] = makeCanvas(256, 256);
  rainCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 55; i++) {
    const x = (i * 37 + 13) % 256;
    const y = (i * 61 + 7) % 256;
    const len = 14 + (i % 26);
    const g = rainCtx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(220, 235, 255, 0)');
    g.addColorStop(0.65, 'rgba(220, 235, 255, 0.35)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0.72)');
    rainCtx.strokeStyle = g;
    rainCtx.lineWidth = 1.7;
    rainCtx.beginPath();
    rainCtx.moveTo(x, y);
    rainCtx.lineTo(x, y + len);
    rainCtx.stroke();
    rainCtx.fillStyle = 'rgba(255,255,255,0.68)';
    rainCtx.beginPath();
    rainCtx.arc(x, y + len, 1.6, 0, Math.PI * 2);
    rainCtx.fill();
  }
  const raindropGlass = new THREE.CanvasTexture(rainC);
  raindropGlass.wrapS = THREE.RepeatWrapping;
  raindropGlass.wrapT = THREE.RepeatWrapping;
  raindropGlass.colorSpace = THREE.SRGBColorSpace;
  raindropGlass.needsUpdate = true;

  // 12. Framed Storybook Art (crescent moon over hills & Cherry cat silhouette)
  const [artC, artCtx] = makeCanvas(256, 256);
  const skyG = artCtx.createLinearGradient(0, 0, 0, 256);
  skyG.addColorStop(0, '#2e3854');
  skyG.addColorStop(1, '#7587a3');
  artCtx.fillStyle = skyG;
  artCtx.fillRect(0, 0, 256, 256);
  artCtx.fillStyle = 'rgba(255, 245, 210, 0.75)';
  for (let i = 0; i < 16; i++) {
    artCtx.beginPath();
    artCtx.arc((i * 47 + 20) % 230, (i * 29 + 18) % 120, 1.6, 0, Math.PI * 2);
    artCtx.fill();
  }
  artCtx.fillStyle = '#fae5b8';
  artCtx.beginPath();
  artCtx.arc(178, 74, 24, 0, Math.PI * 2);
  artCtx.fill();
  artCtx.fillStyle = '#4c6556';
  artCtx.beginPath();
  artCtx.moveTo(0, 210);
  artCtx.quadraticCurveTo(95, 165, 256, 198);
  artCtx.lineTo(256, 256);
  artCtx.lineTo(0, 256);
  artCtx.fill();
  // Little orange cat silhouette on hill
  artCtx.fillStyle = '#e59a5a';
  artCtx.beginPath();
  artCtx.ellipse(122, 182, 12, 16, 0, 0, Math.PI * 2);
  artCtx.arc(122, 163, 9, 0, Math.PI * 2);
  artCtx.fill();
  const framedArt = finalizeColorTexture(artC, aniso, 1, 1);

  return {
    woodFloor,
    woodDark,
    woodBump,
    stoneBump,
    fabricBump,
    barkBump,
    laceTrim,
    wovenRug,
    plasterWall,
    grassMeadow,
    stonePath,
    quiltFabric,
    contactShadow,
    glowOrb,
    raindropGlass,
    framedArt,
    dispose: () => {
      woodFloor.dispose();
      woodDark.dispose();
      woodBump.dispose();
      stoneBump.dispose();
      fabricBump.dispose();
      barkBump.dispose();
      laceTrim.dispose();
      wovenRug.dispose();
      plasterWall.dispose();
      grassMeadow.dispose();
      stonePath.dispose();
      quiltFabric.dispose();
      contactShadow.dispose();
      glowOrb.dispose();
      raindropGlass.dispose();
      framedArt.dispose();
    },
  };
}
