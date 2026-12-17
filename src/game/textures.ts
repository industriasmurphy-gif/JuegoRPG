import * as THREE from 'three';

function createConfiguredCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D context for procedural texture');
  return [canvas, ctx];
}

export function createSandyTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Warm ochre sand/earth base matching sunlit sanctuary aesthetic
  ctx.fillStyle = '#c4a165';
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random mottling for soil patches & pebbles
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 34;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(218, 186, 128, 0.22)'
        : tone > 0.3
          ? 'rgba(154, 120, 68, 0.20)'
          : 'rgba(116, 89, 49, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle pebbles and worn grass tufts
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 3.5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92, 70, 40, 0.35)' : 'rgba(236, 210, 158, 0.32)';
    ctx.fillRect(x, y, w, w * 0.8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createGraveyardGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Damp gothic cemetery earth / twilight ash-slate base
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(0, 0, size, size);

  let seed = 6731;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Patchy grave moss, damp soot, and cold ash mottling
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 38;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.68
        ? 'rgba(42, 58, 46, 0.24)'
        : tone > 0.35
          ? 'rgba(20, 23, 30, 0.32)'
          : 'rgba(64, 72, 86, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle cracked dirt grain & damp stone chips
  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.4 + rand() * 3.2;
    ctx.fillStyle = rand() > 0.52 ? 'rgba(12, 14, 18, 0.45)' : 'rgba(92, 102, 118, 0.22)';
    ctx.fillRect(x, y, w, w * 0.8);
  }

  // Worn creeping twilight roots / soil cracks
  ctx.strokeStyle = 'rgba(11, 13, 18, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (rand() - 0.5) * 48;
      cy += (rand() - 0.5) * 48;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createWeatheredTombstoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#5a616e');
  g.addColorStop(0.55, '#414652');
  g.addColorStop(1, '#262b33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  let seed = 8243;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Mossy bottom stain
  const mossGrad = ctx.createLinearGradient(0, size * 0.68, 0, size);
  mossGrad.addColorStop(0, 'rgba(42, 66, 44, 0)');
  mossGrad.addColorStop(1, 'rgba(38, 62, 42, 0.65)');
  ctx.fillStyle = mossGrad;
  ctx.fillRect(0, size * 0.68, size, size * 0.32);

  // Granite pitting & cracks
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(200,212,226,0.1)' : 'rgba(14,16,22,0.22)';
    ctx.fillRect(x, y, s, s);
  }
  ctx.strokeStyle = 'rgba(18, 20, 26, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 36);
  ctx.lineTo(74, 78);
  ctx.lineTo(66, 114);
  ctx.moveTo(192, 128);
  ctx.lineTo(170, 174);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createStoneTexture(maxAnisotropy: number, baseHex = '#9e9280'): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let seed = 9183;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Carved stone block seams
  ctx.strokeStyle = 'rgba(42, 36, 28, 0.35)';
  ctx.lineWidth = 3;
  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    const offset = r % 2 === 0 ? 0 : size / 4;
    for (let c = 0; c < 2; c++) {
      const x = (c * (size / 2) + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }

  // Grain and weathering speckles
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,248,232,0.12)' : 'rgba(30,24,18,0.15)';
    ctx.fillRect(x, y, s, s);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createWoodPlankTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  ctx.fillStyle = '#6c4223';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 5; i++) {
    const y = i * (size / 5);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 54, 27, 0.45)' : 'rgba(128, 79, 41, 0.35)';
    ctx.fillRect(0, y, size, size / 5 - 2);
    ctx.fillStyle = 'rgba(24, 12, 4, 0.55)';
    ctx.fillRect(0, y + size / 5 - 2, size, 2);
  }

  for (let i = 0; i < 120; i++) {
    const y = (i / 120) * size;
    ctx.fillStyle = 'rgba(40, 20, 8, 0.16)';
    ctx.fillRect(0, y, size, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPentagramTexture(
  maxAnisotropy: number,
  variant: 'magenta' | 'cyan' | 'white' = 'magenta',
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const isWhite = variant === 'white';
  const primary = isWhite ? '#ffffff' : variant === 'magenta' ? '#ff85e1' : '#5ef0ff';
  const secondary = isWhite ? '#f8fafc' : variant === 'magenta' ? '#ffe88a' : '#c4f9ff';
  const coreHot = isWhite ? '#ffffff' : variant === 'magenta' ? '#ffd9f7' : '#e6fcff';
  const darkOutline = isWhite
    ? 'rgba(255, 255, 255, 0.22)'
    : variant === 'magenta'
      ? 'rgba(54, 6, 44, 0.78)'
      : 'rgba(8, 46, 72, 0.72)';
  const glow = isWhite
    ? 'rgba(255, 255, 255, 0.98)'
    : variant === 'magenta'
      ? 'rgba(255, 72, 210, 0.95)'
      : 'rgba(40, 210, 255, 0.9)';

  // Subtle translucent energy disc so crisp pentagram lines pop sharply
  const radial = ctx.createRadialGradient(cx, cy, 14, cx, cy, 248);
  if (isWhite) {
    radial.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    radial.addColorStop(0.32, 'rgba(255, 255, 255, 0.14)');
    radial.addColorStop(0.72, 'rgba(255, 255, 255, 0.08)');
    radial.addColorStop(0.9, 'rgba(255, 255, 255, 0.18)');
    radial.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else if (variant === 'magenta') {
    radial.addColorStop(0, 'rgba(255, 130, 230, 0.42)');
    radial.addColorStop(0.28, 'rgba(165, 30, 135, 0.36)');
    radial.addColorStop(0.65, 'rgba(115, 18, 92, 0.28)');
    radial.addColorStop(0.88, 'rgba(245, 70, 200, 0.22)');
    radial.addColorStop(1, 'rgba(245, 70, 200, 0)');
  } else {
    radial.addColorStop(0, 'rgba(120, 235, 255, 0.38)');
    radial.addColorStop(0.55, 'rgba(20, 130, 180, 0.26)');
    radial.addColorStop(0.88, 'rgba(40, 190, 235, 0.14)');
    radial.addColorStop(1, 'rgba(40, 190, 235, 0)');
  }
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  const strokeWithOutline = (drawPath: () => void, color: string, width: number) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (isWhite) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = width + 6;
      drawPath();
      ctx.stroke();
    } else {
      ctx.strokeStyle = darkOutline;
      ctx.lineWidth = width + 5;
      drawPath();
      ctx.stroke();
    }

    ctx.shadowColor = glow;
    ctx.shadowBlur = isWhite ? 16 : 14;
    ctx.strokeStyle = color;
    ctx.lineWidth = isWhite ? width * 1.15 : width;
    drawPath();
    ctx.stroke();

    // Hot luminous center filament for crisp magical brightness
    ctx.shadowBlur = 0;
    ctx.strokeStyle = coreHot;
    ctx.lineWidth = Math.max(1.4, width * 0.42);
    drawPath();
    ctx.stroke();
    ctx.restore();
  };

  // Concentric magic circles
  [
    { r: 226, c: primary, w: 6.5 },
    { r: 204, c: secondary, w: 3.4 },
    { r: 162, c: primary, w: 5.5 },
    { r: 66, c: secondary, w: 3.4 },
  ].forEach(({ r, c, w }) => {
    strokeWithOutline(
      () => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      },
      c,
      w,
    );
  });

  // Outer degree ticks
  strokeWithOutline(
    () => {
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r1 = 207;
        const r2 = i % 2 === 0 ? 223 : 216;
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      }
    },
    primary,
    3.2,
  );

  // Arcane glyphs around the ring
  ctx.save();
  ctx.font = 'bold 18px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyphs = ['✦', '◈', '✧', '✶', '❖', '✦', '◈', '✧', '✶', '❖', '✦', '◈'];
  glyphs.forEach((g, i) => {
    const a = (i / glyphs.length) * Math.PI * 2;
    const rx = cx + Math.cos(a) * 183;
    const ry = cy + Math.sin(a) * 183;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a + Math.PI / 2);
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 4;
    ctx.strokeText(g, 0, 0);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
    ctx.fillStyle = secondary;
    ctx.fillText(g, 0, 0);
    ctx.restore();
  });
  ctx.restore();

  // 5-Pointed Pentagram star inscribed inside r = 160
  const starR = 160;
  const starPoints: Array<[number, number]> = [];
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    starPoints.push([cx + Math.cos(angle) * starR, cy + Math.sin(angle) * starR]);
  }
  const order = [0, 2, 4, 1, 3, 0];

  strokeWithOutline(
    () => {
      ctx.beginPath();
      order.forEach((ptIdx, idx) => {
        const [px, py] = starPoints[ptIdx];
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
    },
    secondary,
    5.5,
  );

  // Center jewel medallion glow
  ctx.save();
  ctx.fillStyle = coreHot;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner golden pentagon highlight
  strokeWithOutline(
    () => {
      ctx.beginPath();
      starPoints.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    },
    secondary,
    2.5,
  );

  // Crisp vertex jewels at each pentagram tip
  starPoints.forEach(([px, py]) => {
    ctx.save();
    if (isWhite) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = darkOutline;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = isWhite ? '#ffffff' : '#fff5fe';
    ctx.beginPath();
    ctx.arc(px, py, isWhite ? 6.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createConfiguredCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(18, 12, 6, 0.62)');
  g.addColorStop(0.55, 'rgba(18, 12, 6, 0.25)');
  g.addColorStop(1, 'rgba(18, 12, 6, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSparkleParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = createConfiguredCanvas(size);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 232, 175, 0.8)');
  g.addColorStop(1, 'rgba(255, 180, 240, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSkinTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#f5c9a7');
  grad.addColorStop(0.5, '#f2c29e');
  grad.addColorStop(1, '#eab68f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle soft anatomical shading around circumference
  const wrap = ctx.createLinearGradient(0, 0, size, 0);
  wrap.addColorStop(0, 'rgba(182, 114, 78, 0.08)');
  wrap.addColorStop(0.5, 'rgba(255, 238, 222, 0.08)');
  wrap.addColorStop(1, 'rgba(182, 114, 78, 0.08)');
  ctx.fillStyle = wrap;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createAnimeFaceTexture(
  maxAnisotropy: number,
  lightBlueEyes = false,
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Exact #f2c29e skin base at edges so head and neck blend seamlessly
  ctx.fillStyle = '#f2c29e';
  ctx.fillRect(0, 0, size, size);

  // Warm, healthy, softly lit peach-cream skin glow across the front face
  const baseGrad = ctx.createRadialGradient(256, 260, 28, 256, 262, 186);
  baseGrad.addColorStop(0, '#ffe4ce');
  baseGrad.addColorStop(0.55, '#fad0b0');
  baseGrad.addColorStop(1, '#f2c29e');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft, youthful warm-peach cheek fullness & gentle rosy blush positioned on the front cheeks
  const drawBlush = (bx: number, by: number, r = 24) => {
    const bg = ctx.createRadialGradient(bx, by, 2, bx, by, r);
    bg.addColorStop(0, 'rgba(246, 132, 134, 0.34)');
    bg.addColorStop(0.55, 'rgba(246, 138, 138, 0.14)');
    bg.addColorStop(1, 'rgba(246, 138, 138, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 1.1, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(208, 280, 24);
  drawBlush(304, 280, 24);

  // Subtle warm highlight on forehead & cheekbones for soft 3D fullness (no dark sunken sockets!)
  const cheekGlowL = ctx.createRadialGradient(212, 274, 2, 212, 274, 18);
  cheekGlowL.addColorStop(0, 'rgba(255, 244, 234, 0.36)');
  cheekGlowL.addColorStop(1, 'rgba(255, 244, 234, 0)');
  ctx.fillStyle = cheekGlowL;
  ctx.beginPath();
  ctx.arc(212, 274, 18, 0, Math.PI * 2);
  ctx.fill();

  const cheekGlowR = ctx.createRadialGradient(300, 274, 2, 300, 274, 18);
  cheekGlowR.addColorStop(0, 'rgba(255, 244, 234, 0.36)');
  cheekGlowR.addColorStop(1, 'rgba(255, 244, 234, 0)');
  ctx.fillStyle = cheekGlowR;
  ctx.beginPath();
  ctx.arc(300, 274, 18, 0, Math.PI * 2);
  ctx.fill();

  // Expressive feminine anime eyes centered cleanly on the front face plane
  const drawEye = (ex: number, ey: number, isLeft: boolean) => {
    ctx.save();
    ctx.translate(ex, ey);

    // Bright, clean rounded-almond sclera (slightly narrower in UV X to counter spherical 2:1 stretch)
    const scleraGrad = ctx.createLinearGradient(0, -16, 0, 16);
    scleraGrad.addColorStop(0, '#e2e7f6');
    scleraGrad.addColorStop(0.24, '#ffffff');
    scleraGrad.addColorStop(1, '#fafcff');
    ctx.fillStyle = scleraGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16.5, 16, isLeft ? -0.04 : 0.04, 0, Math.PI * 2);
    ctx.fill();

    const irisX = isLeft ? 1.5 : -1.5;

    if (lightBlueEyes) {
      // Luminous crystal light-blue feminine anime iris (Reencarnación 3)
      const blueIrisGrad = ctx.createLinearGradient(0, -14, 0, 15);
      blueIrisGrad.addColorStop(0, '#075985');
      blueIrisGrad.addColorStop(0.32, '#0ea5e9');
      blueIrisGrad.addColorStop(0.68, '#7dd3fc');
      blueIrisGrad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = blueIrisGrad;
      ctx.beginPath();
      ctx.ellipse(irisX, 0.5, 9.8, 13.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(12, 74, 110, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#082f49';
      ctx.beginPath();
      ctx.ellipse(irisX, 1, 4.3, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Luminous ice-blue lower iris crescent glow
      ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.beginPath();
      ctx.ellipse(irisX, 8.2, 5.0, 2.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright lively catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(isLeft ? -3.0 : -4.0, -5.0, 3.5, 4.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(isLeft ? 4.2 : 3.2, 5.5, 1.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Luminous warm ruby-violet feminine iris
      const irisGrad = ctx.createLinearGradient(0, -14, 0, 15);
      irisGrad.addColorStop(0, '#321038');
      irisGrad.addColorStop(0.35, '#862464');
      irisGrad.addColorStop(0.7, '#dc4c89');
      irisGrad.addColorStop(1, '#ffbed2');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(irisX, 0.5, 9.8, 13.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(54, 14, 42, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#1d091b';
      ctx.beginPath();
      ctx.ellipse(irisX, 1, 4.4, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm lower iris crescent glow
      ctx.fillStyle = 'rgba(255, 224, 238, 0.62)';
      ctx.beginPath();
      ctx.ellipse(irisX, 8.2, 4.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright lively catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(isLeft ? -3.0 : -4.0, -5.0, 3.4, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(isLeft ? 4.2 : 3.2, 5.5, 1.7, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft curved feminine upper eyeliner + outer lashes
    ctx.strokeStyle = '#251019';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(-18.5, -4);
      ctx.quadraticCurveTo(-1, -19, 15.5, -4);
    } else {
      ctx.moveTo(-15.5, -4);
      ctx.quadraticCurveTo(1, -19, 18.5, -4);
    }
    ctx.stroke();

    // Delicate outer eyelash flicks
    ctx.lineWidth = 2.2;
    const lashDir = isLeft ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(lashDir * 15.5, -6);
    ctx.lineTo(lashDir * 21.0, -10.5);
    ctx.moveTo(lashDir * 12.5, -11);
    ctx.lineTo(lashDir * 17.5, -16);
    ctx.stroke();

    // Very soft subtle lower lash accent
    ctx.strokeStyle = 'rgba(98, 44, 52, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9.5, 15);
    ctx.quadraticCurveTo(0, 17.5, 9.5, 15);
    ctx.stroke();

    // Soft double-eyelid crease
    ctx.strokeStyle = 'rgba(164, 98, 82, 0.36)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.quadraticCurveTo(0, -22.5, 11, -17.5);
    ctx.stroke();

    // Softly arched natural feminine eyebrows
    ctx.strokeStyle = '#681c36';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(-16.5, -25.5);
      ctx.quadraticCurveTo(-1, -31.5, 13.5, -23.5);
    } else {
      ctx.moveTo(-13.5, -23.5);
      ctx.quadraticCurveTo(1, -31.5, 16.5, -25.5);
    }
    ctx.stroke();

    ctx.restore();
  };

  drawEye(220, 250, true);
  drawEye(292, 250, false);

  // Soft delicate nose dot & tiny warm highlight (no harsh gaunt bridge line)
  ctx.fillStyle = 'rgba(255, 246, 238, 0.42)';
  ctx.beginPath();
  ctx.ellipse(256, 279, 2.8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(182, 114, 92, 0.46)';
  ctx.beginPath();
  ctx.ellipse(256, 286.5, 2.4, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft, warm, gently smiling rose-peach lips
  const lipGrad = ctx.createLinearGradient(0, 304, 0, 319);
  lipGrad.addColorStop(0, '#e47a84');
  lipGrad.addColorStop(1, '#d86674');
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.moveTo(245, 310);
  ctx.quadraticCurveTo(251.5, 305.5, 256, 308);
  ctx.quadraticCurveTo(260.5, 305.5, 267, 310);
  ctx.quadraticCurveTo(256, 320.5, 245, 310);
  ctx.closePath();
  ctx.fill();

  // Subtle warm smile line & soft glossy lip highlight
  ctx.strokeStyle = 'rgba(148, 58, 72, 0.58)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(245.5, 310);
  ctx.quadraticCurveTo(256, 313.2, 266.5, 310);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 238, 242, 0.68)';
  ctx.beginPath();
  ctx.ellipse(255, 314.5, 4.4, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createHairTexture(
  maxAnisotropy: number,
  palette: 'crimson' | 'purple' | 'silver' = 'crimson',
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Silky root-to-tip straight hair gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (palette === 'purple') {
    grad.addColorStop(0, '#3b0764');
    grad.addColorStop(0.35, '#7e22ce');
    grad.addColorStop(0.78, '#a855f7');
    grad.addColorStop(1, '#e9d5ff');
  } else if (palette === 'silver') {
    // Regal metallic platinum-silver straight hair (when wearing either Royal Crown)
    grad.addColorStop(0, '#6e7788');
    grad.addColorStop(0.24, '#9aa4b6');
    grad.addColorStop(0.58, '#cdd6e4');
    grad.addColorStop(0.86, '#e6edf6');
    grad.addColorStop(1, '#f8fbff');
  } else {
    // Sleek glossy dark-wine / silky raven-crimson straight hair
    grad.addColorStop(0, '#1f0812');
    grad.addColorStop(0.26, '#3d0e22');
    grad.addColorStop(0.62, '#691738');
    grad.addColorStop(0.88, '#8f224d');
    grad.addColorStop(1, '#b83c6b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Ultra-fine strictly vertical straight silk strands (no diagonal spikes)
  for (let i = 0; i < 128; i++) {
    const x = (i / 128) * size;
    const isHighlight = i % 4 === 0;
    const isShadow = i % 4 === 2;
    ctx.strokeStyle =
      palette === 'purple'
        ? isHighlight
          ? 'rgba(243, 232, 255, 0.24)'
          : isShadow
            ? 'rgba(40, 10, 88, 0.28)'
            : 'rgba(168, 85, 247, 0.14)'
        : palette === 'silver'
          ? isHighlight
            ? 'rgba(255, 255, 255, 0.42)'
            : isShadow
              ? 'rgba(71, 85, 105, 0.26)'
              : 'rgba(203, 213, 225, 0.18)'
          : isHighlight
            ? 'rgba(255, 214, 232, 0.22)'
            : isShadow
              ? 'rgba(18, 4, 12, 0.34)'
              : 'rgba(150, 38, 82, 0.14)';
    ctx.lineWidth = isHighlight ? 1.5 : 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Smooth horizontal silk-sheen highlight band (straight anime hair luster)
  const shineTop = ctx.createLinearGradient(0, size * 0.2, 0, size * 0.34);
  shineTop.addColorStop(0, 'rgba(255, 248, 255, 0)');
  shineTop.addColorStop(
    0.5,
    palette === 'purple'
      ? 'rgba(245, 224, 255, 0.38)'
      : palette === 'silver'
        ? 'rgba(255, 255, 255, 0.55)'
        : 'rgba(255, 225, 240, 0.34)',
  );
  shineTop.addColorStop(1, 'rgba(255, 248, 255, 0)');
  ctx.fillStyle = shineTop;
  ctx.fillRect(0, size * 0.2, size, size * 0.14);

  const shineMid = ctx.createLinearGradient(0, size * 0.52, 0, size * 0.64);
  shineMid.addColorStop(0, 'rgba(255, 248, 255, 0)');
  shineMid.addColorStop(
    0.5,
    palette === 'purple'
      ? 'rgba(245, 224, 255, 0.22)'
      : palette === 'silver'
        ? 'rgba(241, 245, 249, 0.36)'
        : 'rgba(255, 210, 230, 0.2)',
  );
  shineMid.addColorStop(1, 'rgba(255, 248, 255, 0)');
  ctx.fillStyle = shineMid;
  ctx.fillRect(0, size * 0.52, size, size * 0.12);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createTunicTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Soft ivory silk blouse upper with fitted crimson-charcoal corset bodice below
  const shirtGrad = ctx.createLinearGradient(0, 0, 0, size);
  shirtGrad.addColorStop(0, '#f7f4ef');
  shirtGrad.addColorStop(0.42, '#e8e2d9');
  shirtGrad.addColorStop(0.46, '#481326');
  shirtGrad.addColorStop(0.85, '#2b0d1b');
  shirtGrad.addColorStop(1, '#1c0913');
  ctx.fillStyle = shirtGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical blouse pleats on upper chest
  for (let i = 0; i < 18; i++) {
    const x = (i / 18) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 96, 86, 0.09)' : 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(x, 10, size / 36, size * 0.42);
  }

  // Feminine sweetheart / open-collar neckline centered at u=0.5 (x=256)
  ctx.fillStyle = '#f2c29e';
  ctx.beginPath();
  ctx.moveTo(196, 0);
  ctx.lineTo(316, 0);
  ctx.quadraticCurveTo(286, 110, 256, 134);
  ctx.quadraticCurveTo(226, 110, 196, 0);
  ctx.closePath();
  ctx.fill();

  // Delicate gold-trimmed collar edging
  ctx.strokeStyle = '#e5bd64';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(194, 0);
  ctx.quadraticCurveTo(226, 112, 256, 136);
  ctx.quadraticCurveTo(286, 112, 318, 0);
  ctx.stroke();

  // Crimson & gold decorative pendant at collarbone
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = '#f6d174';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(256, 118);
  ctx.lineTo(266, 134);
  ctx.lineTo(256, 150);
  ctx.lineTo(246, 134);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Corset top gold trim border across chest
  const corsetTop = 232;
  ctx.strokeStyle = '#e5bd64';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, corsetTop);
  ctx.quadraticCurveTo(190, corsetTop - 8, 256, corsetTop + 18);
  ctx.quadraticCurveTo(322, corsetTop - 8, size, corsetTop);
  ctx.stroke();

  // Corset vertical boning seams
  ctx.strokeStyle = 'rgba(229, 189, 100, 0.28)';
  ctx.lineWidth = 2.5;
  [110, 175, 224, 288, 337, 402].forEach((bx) => {
    ctx.beginPath();
    ctx.moveTo(bx, corsetTop + 6);
    ctx.lineTo(bx, size);
    ctx.stroke();
  });

  // Criss-cross gold corset lacing down center front
  ctx.strokeStyle = '#f3cd74';
  ctx.lineWidth = 3.2;
  for (let y = corsetTop + 34; y < size - 36; y += 38) {
    ctx.beginPath();
    ctx.moveTo(234, y);
    ctx.lineTo(278, y + 26);
    ctx.moveTo(278, y);
    ctx.lineTo(234, y + 26);
    ctx.stroke();
  }

  // Bottom waist trim
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(0, size - 14, size, 14);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPantsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#2a2233');
  grad.addColorStop(0.5, '#1e1926');
  grad.addColorStop(1, '#14111b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle gothic weave & gold side-seam accent
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect((i * 37) % size, (i * 53) % size, 3, 2);
  }
  ctx.strokeStyle = 'rgba(229, 189, 100, 0.42)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  [64, 192].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, size);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createArmorPlateTexture(maxAnisotropy: number, dark = false): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  const g = ctx.createLinearGradient(0, 0, 0, size);
  if (dark) {
    g.addColorStop(0, '#627087');
    g.addColorStop(0.45, '#434d60');
    g.addColorStop(1, '#272f3d');
  } else {
    g.addColorStop(0, '#eef3fa');
    g.addColorStop(0.45, '#b6c3d4');
    g.addColorStop(1, '#6f7e94');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Armor plate seams & rivets
  ctx.strokeStyle = 'rgba(22, 28, 38, 0.45)';
  ctx.lineWidth = 3;
  [64, 128, 192].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  });

  // Metallic rivets
  [32, 96, 160, 224].forEach((rx) => {
    [48, 112, 176].forEach((ry) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 24, 34, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createLeatherGearTexture(maxAnisotropy: number, trimGold = true): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#8d532e');
  g.addColorStop(0.55, '#6b3b1e');
  g.addColorStop(1, '#482612');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  if (trimGold) {
    ctx.fillStyle = '#e5b95c';
    ctx.fillRect(0, 14, size, 16);
    ctx.fillStyle = '#381e0d';
    ctx.fillRect(0, 30, size, 4);
  }

  // Leather straps & cross-stitching
  ctx.strokeStyle = 'rgba(245, 220, 170, 0.36)';
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.lineTo(size, 52);
  ctx.moveTo(0, 212);
  ctx.lineTo(size, 212);
  ctx.stroke();
  ctx.setLineDash([]);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPurpleCapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Rich royal-violet cap gradient
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#8b3dff');
  g.addColorStop(0.45, '#5b21b6');
  g.addColorStop(1, '#3b0764');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // 6-panel stitched cap seams
  ctx.strokeStyle = 'rgba(221, 214, 254, 0.32)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2.2;
  for (let i = 1; i < 6; i++) {
    const x = (i / 6) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Bottom headband trim
  ctx.fillStyle = '#2e1065';
  ctx.fillRect(0, size - 30, size, 30);
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, size - 30);
  ctx.lineTo(size, size - 30);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createAngelWingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Wing attaches at right edge (x=500, y=195) and sweeps toward left (x=18)
  const drawFeather = (
    x0: number,
    y0: number,
    len: number,
    angle: number,
    thick: number,
    c1: string,
    c2: string,
    outline: string,
  ) => {
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, 0, -len, 0);
    g.addColorStop(0, c1);
    g.addColorStop(0.6, '#fffdf9');
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -thick * 0.44);
    ctx.quadraticCurveTo(-len * 0.52, -thick * 0.85, -len, 0);
    ctx.quadraticCurveTo(-len * 0.52, thick * 0.7, 0, thick * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central quill shaft
    ctx.strokeStyle = 'rgba(205, 175, 130, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-len * 0.86, 0);
    ctx.stroke();
    ctx.restore();
  };

  // Back flight feathers (sweeping out along upper arch and fanning downward)
  const backCount = 12;
  for (let i = 0; i < backCount; i++) {
    const t = i / (backCount - 1);
    const angle = 0.16 - t * 1.18;
    const len = 468 - t * 215;
    drawFeather(
      492,
      152 + t * 52,
      len,
      angle,
      46 - t * 12,
      '#e9d8bc',
      '#f8f5ef',
      'rgba(175, 152, 122, 0.55)',
    );
  }

  // Middle covert feathers (overlapping downward layer)
  const midCount = 9;
  for (let i = 0; i < midCount; i++) {
    const t = i / (midCount - 1);
    const angle = 0.12 - t * 0.94;
    const len = 315 - t * 125;
    drawFeather(
      494,
      150 + t * 46,
      len,
      angle,
      38 - t * 8,
      '#f8e4bc',
      '#ffffff',
      'rgba(186, 158, 118, 0.45)',
    );
  }

  // Golden-ivory shoulder crest (top edge framing downward)
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const angle = 0.08 - t * 0.66;
    drawFeather(
      498,
      148 + t * 38,
      180 - t * 44,
      angle,
      32,
      '#f5ca78',
      '#fff9eb',
      'rgba(180, 135, 65, 0.45)',
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createBatWingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);
  ctx.clearRect(0, 0, size, size);

  const originX = 18;
  const originY = 185;
  const tips: Array<[number, number]> = [
    [492, 85],
    [464, 245],
    [362, 372],
    [224, 435],
    [84, 412],
  ];

  // Rich dark charcoal-violet bat membrane
  const memGrad = ctx.createLinearGradient(originX, originY, 470, 260);
  memGrad.addColorStop(0, '#2c1f3f');
  memGrad.addColorStop(0.5, '#191326');
  memGrad.addColorStop(1, '#100c1a');

  ctx.fillStyle = memGrad;
  ctx.beginPath();
  ctx.moveTo(originX, originY - 10);
  ctx.quadraticCurveTo(255, 65, tips[0][0], tips[0][1]);
  for (let i = 0; i < tips.length - 1; i++) {
    const [x1, y1] = tips[i];
    const [x2, y2] = tips[i + 1];
    const ctrlX = (x1 + x2) * 0.5 - 30;
    const ctrlY = (y1 + y2) * 0.5 - 36;
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
  }
  ctx.quadraticCurveTo(46, 315, originX, originY + 34);
  ctx.closePath();
  ctx.fill();

  // Sharp violet-slate rim highlight
  ctx.strokeStyle = 'rgba(155, 130, 210, 0.52)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Bone ribs
  tips.forEach(([tx, ty], idx) => {
    const g = ctx.createLinearGradient(originX, originY, tx, ty);
    g.addColorStop(0, '#5a4e73');
    g.addColorStop(1, '#261f38');
    ctx.strokeStyle = g;
    ctx.lineWidth = idx === 0 ? 15 : 8.5 - idx;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    if (idx === 0) {
      ctx.quadraticCurveTo(240, 74, tx, ty);
    } else {
      ctx.quadraticCurveTo((originX + tx) * 0.5 + 16, (originY + ty) * 0.5 - 14, tx, ty);
    }
    ctx.stroke();
  });

  // Sharp pale claw horn at upper wing joint
  ctx.fillStyle = '#e2d9f3';
  ctx.strokeStyle = '#2a2238';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(222, 118);
  ctx.lineTo(246, 76);
  ctx.lineTo(252, 124);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createDarkHoodClothTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Deep obsidian-charcoal matte woven cloak fabric
  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, '#1e2028');
  base.addColorStop(0.5, '#13151b');
  base.addColorStop(1, '#0b0c10');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Draped vertical cloth fold highlights & creases
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * size;
    const fold = ctx.createLinearGradient(x, 0, x + 16, 0);
    fold.addColorStop(0, 'rgba(4, 5, 8, 0.45)');
    fold.addColorStop(0.5, 'rgba(84, 92, 112, 0.14)');
    fold.addColorStop(1, 'rgba(4, 5, 8, 0.45)');
    ctx.fillStyle = fold;
    ctx.fillRect(x, 0, 16, size);
  }

  // Fine woven linen cross-hatch grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < size; y += 4) {
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillRect(x, 0, 1, size);
  }

  // Subtle metallic dark-silver seam border at bottom edge
  ctx.fillStyle = 'rgba(130, 140, 160, 0.28)';
  ctx.fillRect(0, size - 8, size, 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createHaloGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft radiant pure-white halo ring glow (tinted dynamically via material color: pure white <-> crimson red)
  const ringGrad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.5);
  ringGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  ringGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.28)');
  ringGrad.addColorStop(0.52, 'rgba(255, 255, 255, 0.96)');
  ringGrad.addColorStop(0.64, 'rgba(255, 255, 255, 0.72)');
  ringGrad.addColorStop(0.84, 'rgba(255, 255, 255, 0.24)');
  ringGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createUpwardNeonGlowTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  // Smooth upward-fading translucent neon base glow (brightest at floor pentagram, fading to 0 upward)
  const baseGrad = ctx.createLinearGradient(0, height, 0, 0);
  baseGrad.addColorStop(0.0, 'rgba(255, 195, 250, 0.92)');
  baseGrad.addColorStop(0.14, 'rgba(255, 102, 232, 0.62)');
  baseGrad.addColorStop(0.42, 'rgba(216, 70, 239, 0.26)');
  baseGrad.addColorStop(0.75, 'rgba(168, 85, 247, 0.08)');
  baseGrad.addColorStop(1.0, 'rgba(168, 85, 247, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical neon light rays rising from the pentagram rim
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const rx = ((i + 0.5) / rayCount) * width;
    const rw = i % 2 === 0 ? 15 : 9;
    const rayGrad = ctx.createLinearGradient(0, height, 0, 0);
    rayGrad.addColorStop(0.0, 'rgba(255, 240, 255, 0.65)');
    rayGrad.addColorStop(0.28, 'rgba(255, 130, 242, 0.36)');
    rayGrad.addColorStop(0.68, 'rgba(217, 70, 239, 0.1)');
    rayGrad.addColorStop(1.0, 'rgba(217, 70, 239, 0.0)');

    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rx - rw * 0.55, height);
    ctx.lineTo(rx + rw * 0.55, height);
    ctx.lineTo(rx + rw * 0.15, 0);
    ctx.lineTo(rx - rw * 0.15, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp bright neon rim right at the pentagram floor line
  const rimGrad = ctx.createLinearGradient(0, height, 0, height - 22);
  rimGrad.addColorStop(0, 'rgba(255, 250, 255, 0.95)');
  rimGrad.addColorStop(0.5, 'rgba(255, 138, 245, 0.45)');
  rimGrad.addColorStop(1, 'rgba(255, 138, 245, 0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, height - 22, width, 22);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function createWeaponFlameAuraTexture(): THREE.CanvasTexture {
  const width = 128;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const cx = width / 2;

  ctx.clearRect(0, 0, width, height);

  // Vivid blazing fiery outer flame plume (dramatic RPG weapon glow)
  const outerGrad = ctx.createLinearGradient(0, height, 0, 0);
  outerGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  outerGrad.addColorStop(0.08, 'rgba(255, 196, 128, 0.72)');
  outerGrad.addColorStop(0.28, 'rgba(255, 236, 198, 0.90)');
  outerGrad.addColorStop(0.65, 'rgba(255, 212, 148, 0.72)');
  outerGrad.addColorStop(0.92, 'rgba(255, 178, 98, 0.34)');
  outerGrad.addColorStop(1.0, 'rgba(255, 150, 72, 0.0)');

  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.quadraticCurveTo(cx + 42, height * 0.42, cx + 48, height * 0.84);
  ctx.quadraticCurveTo(cx, height * 0.97, cx - 48, height * 0.84);
  ctx.quadraticCurveTo(cx - 42, height * 0.42, cx, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Dynamic roaring flame tongues licking off the blade flanks
  ctx.save();
  ctx.filter = 'blur(2.5px)';
  ctx.fillStyle = 'rgba(255, 244, 216, 0.74)';
  const licks = [
    [-20, 0.8, -46, 0.56, -15, 0.4],
    [20, 0.78, 48, 0.52, 15, 0.36],
    [-18, 0.54, -40, 0.28, -10, 0.16],
    [18, 0.5, 40, 0.26, 10, 0.14],
  ];
  licks.forEach(([x0, y0, x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(cx + x0 * 0.52, height * y0);
    ctx.quadraticCurveTo(cx + x1, height * y1, cx + x2, height * y2);
    ctx.quadraticCurveTo(cx + x0 * 0.76, height * ((y0 + y2) * 0.5), cx + x0 * 0.52, height * y0);
    ctx.fill();
  });
  ctx.restore();

  // Balanced translucent cutout right down the steel blade core so the sword stays semi-visible inside the blaze
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.filter = 'blur(3.5px)';
  const hollowGrad = ctx.createLinearGradient(0, height * 0.88, 0, height * 0.14);
  hollowGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
  hollowGrad.addColorStop(0.14, 'rgba(0, 0, 0, 0.56)');
  hollowGrad.addColorStop(0.76, 'rgba(0, 0, 0, 0.52)');
  hollowGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = hollowGrad;
  ctx.beginPath();
  ctx.moveTo(cx, height * 0.16);
  ctx.lineTo(cx + 10, height * 0.84);
  ctx.lineTo(cx - 10, height * 0.84);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bright plasma edge filaments hugging the blade silhouette
  ctx.save();
  ctx.filter = 'blur(1.8px)';
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.88)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 13, height * 0.84);
  ctx.quadraticCurveTo(cx - 12, height * 0.44, cx, 8);
  ctx.quadraticCurveTo(cx + 12, height * 0.44, cx + 13, height * 0.84);
  ctx.stroke();
  ctx.restore();

  // Luminous hilt starburst glow
  const hiltGrad = ctx.createRadialGradient(cx, height * 0.83, 2, cx, height * 0.83, 34);
  hiltGrad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
  hiltGrad.addColorStop(0.45, 'rgba(255, 224, 165, 0.48)');
  hiltGrad.addColorStop(1, 'rgba(255, 175, 85, 0)');
  ctx.fillStyle = hiltGrad;
  ctx.beginPath();
  ctx.arc(cx, height * 0.83, 34, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPortalVortexTexture(
  variant: 'enter' | 'return' | 'boss' = 'enter',
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createConfiguredCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Swirling dimensional core radial gradient
  const core = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
  if (variant === 'enter') {
    core.addColorStop(0.0, 'rgba(255, 245, 255, 0.95)');
    core.addColorStop(0.22, 'rgba(232, 121, 249, 0.82)');
    core.addColorStop(0.55, 'rgba(126, 34, 206, 0.62)');
    core.addColorStop(0.84, 'rgba(76, 29, 149, 0.28)');
    core.addColorStop(1.0, 'rgba(59, 7, 100, 0.0)');
  } else if (variant === 'boss') {
    core.addColorStop(0.0, 'rgba(255, 250, 224, 0.96)');
    core.addColorStop(0.22, 'rgba(251, 146, 60, 0.88)');
    core.addColorStop(0.52, 'rgba(220, 38, 38, 0.68)');
    core.addColorStop(0.82, 'rgba(127, 29, 29, 0.32)');
    core.addColorStop(1.0, 'rgba(69, 10, 10, 0.0)');
  } else {
    core.addColorStop(0.0, 'rgba(240, 255, 250, 0.95)');
    core.addColorStop(0.22, 'rgba(52, 211, 153, 0.82)');
    core.addColorStop(0.55, 'rgba(14, 165, 233, 0.58)');
    core.addColorStop(0.84, 'rgba(12, 74, 110, 0.25)');
    core.addColorStop(1.0, 'rgba(8, 47, 73, 0.0)');
  }
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Spiral energy ribbons
  const armCount = variant === 'boss' ? 9 : 7;
  for (let a = 0; a < armCount; a++) {
    const baseAngle = (a / armCount) * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    for (let step = 0; step <= 44; step++) {
      const t = step / 44;
      const r = 12 + t * (size * 0.44);
      const theta = baseAngle + t * Math.PI * (variant === 'boss' ? 2.45 : 2.15);
      const px = cx + Math.cos(theta) * r;
      const py = cy + Math.sin(theta) * r;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle =
      variant === 'enter'
        ? a % 2 === 0
          ? 'rgba(255, 214, 150, 0.72)'
          : 'rgba(240, 171, 252, 0.65)'
        : variant === 'boss'
          ? a % 2 === 0
            ? 'rgba(254, 240, 138, 0.85)'
            : 'rgba(248, 113, 113, 0.75)'
          : a % 2 === 0
            ? 'rgba(167, 243, 208, 0.75)'
            : 'rgba(186, 230, 253, 0.68)';
    ctx.lineWidth = a % 2 === 0 ? 7 : 4.5;
    ctx.lineCap = 'round';
    ctx.shadowColor =
      variant === 'enter' ? '#e879f9' : variant === 'boss' ? '#ef4444' : '#34d399';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }

  // Crisp outer glowing rune ring
  ctx.save();
  ctx.strokeStyle =
    variant === 'enter'
      ? 'rgba(253, 230, 138, 0.85)'
      : variant === 'boss'
        ? 'rgba(254, 215, 170, 0.92)'
        : 'rgba(167, 243, 208, 0.88)';
  ctx.lineWidth = 4;
  ctx.shadowColor =
    variant === 'enter' ? '#f59e0b' : variant === 'boss' ? '#f97316' : '#2dd4bf';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCarbonHexTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Deep obsidian-graphite tactical undersuit base
  ctx.fillStyle = '#12161f';
  ctx.fillRect(0, 0, size, size);

  // Subtle woven hexagonal tactical mesh cells (matches reference armor undersuit)
  const hexR = 9;
  const hexH = Math.sqrt(3) * hexR;
  const stepX = hexR * 1.5;

  for (let col = -1; col < size / stepX + 2; col++) {
    for (let row = -1; row < size / hexH + 2; row++) {
      const cx = col * stepX;
      const cy = row * hexH + (col % 2 === 0 ? 0 : hexH * 0.5);

      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        const px = cx + Math.cos(a) * (hexR - 1.1);
        const py = cy + Math.sin(a) * (hexR - 1.1);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(cx - hexR, cy - hexR, cx + hexR, cy + hexR);
      grad.addColorStop(0, '#222938');
      grad.addColorStop(0.55, '#171c26');
      grad.addColorStop(1, '#0e1118');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 152, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createFuturisticArmorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createConfiguredCanvas(size);

  // Matte brushed dark titanium-gunmetal gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#4a5568');
  grad.addColorStop(0.38, '#2d3544');
  grad.addColorStop(0.72, '#222834');
  grad.addColorStop(1, '#394354');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine directional brushed metal grain
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(226, 238, 255, 0.045)' : 'rgba(6, 10, 18, 0.09)';
    ctx.fillRect(0, y, size, 1);
  }

  // Angular tactical ceramic panel bevel seams (N7 / sci-fi hard-surface lines)
  ctx.strokeStyle = 'rgba(8, 12, 20, 0.68)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(84, 56);
  ctx.lineTo(116, 88);
  ctx.lineTo(256, 88);
  ctx.moveTo(0, 178);
  ctx.lineTo(140, 178);
  ctx.lineTo(174, 144);
  ctx.lineTo(256, 144);
  ctx.stroke();

  // Crisp subtle edge highlight beside panel seams
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 59);
  ctx.lineTo(82, 59);
  ctx.lineTo(114, 91);
  ctx.lineTo(256, 91);
  ctx.stroke();

  // Subtle recessed micro-vents
  ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(22 + i * 14, 112, 8, 2.5);
    ctx.fillRect(184 + i * 14, 208, 8, 2.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}
