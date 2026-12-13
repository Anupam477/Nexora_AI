/**
 * Pure 3D optical glass crystal ray-projection and Canvas 2D rendering helpers
 * for the interactive CrystalJellyOrb component.
 */

export interface RotatedPoint {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  f: number;
}

interface PlateVertex {
  x: number;
  y: number;
  z: number;
  yTop: number;
  yBot: number;
}

interface RibbonSample {
  x: number;
  y: number;
  z: number;
  u: number;
}

export interface OrbPhysicsState {
  rotX: number;
  rotY: number;
  velX: number;
  velY: number;
  squash: number;
  squashVel: number;
  bounceY: number;
  bounceVel: number;
  impulse: number;
  isDragging: boolean;
  isHovering: boolean;
  lastX: number;
  lastY: number;
  pointerX: number;
  pointerY: number;
}

const CLARITY = 1.05;
const WOBBLE_POWER = 1.0;
const PLATE_Y_OFFSETS = [-0.3, -0.1, 0.1, 0.3];

export function rotate3D(
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number
): RotatedPoint {
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = y * cosX - z * sinX;
  const z1 = y * sinX + z * cosX;

  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  return {
    x: x * cosY + z1 * sinY,
    y: y1,
    z: -x * sinY + z1 * cosY,
  };
}

function project3D(
  p: RotatedPoint,
  cx: number,
  cy: number,
  scale: number
): ProjectedPoint {
  const fov = 4.2;
  const factor = fov / (fov - p.z * 0.65);
  return {
    x: cx + p.x * scale * factor,
    y: cy - p.y * scale * factor,
    z: p.z,
    f: factor,
  };
}

function traceClosedPoly(ctx: CanvasRenderingContext2D, pts: ProjectedPoint[]) {
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
}

function strokeSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  style: string
) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.stroke();
}

function drawGlossEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rotation: number,
  radius: number,
  scaleX: number,
  scaleY: number,
  stops: Array<[number, string]>
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  const grad = ctx.createRadialGradient(0, 0, radius * 0.045, 0, 0, radius);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.scale(scaleX, scaleY);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getRoundedSquarePoints(
  halfSize: number,
  radius: number,
  yOffset: number,
  thickness: number,
  segmentsPerCorner = 8
): PlateVertex[] {
  const pts: PlateVertex[] = [];
  const corners = [
    { cx: halfSize - radius, cz: halfSize - radius, start: 0, end: Math.PI * 0.5 },
    { cx: -halfSize + radius, cz: halfSize - radius, start: Math.PI * 0.5, end: Math.PI },
    { cx: -halfSize + radius, cz: -halfSize + radius, start: Math.PI, end: Math.PI * 1.5 },
    { cx: halfSize - radius, cz: -halfSize + radius, start: Math.PI * 1.5, end: Math.PI * 2 },
  ];

  for (const c of corners) {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = c.start + (i / segmentsPerCorner) * (c.end - c.start);
      pts.push({
        x: c.cx + Math.cos(a) * radius,
        y: yOffset,
        z: c.cz + Math.sin(a) * radius,
        yTop: yOffset + thickness * 0.5,
        yBot: yOffset - thickness * 0.5,
      });
    }
  }
  return pts;
}

function drawGlassPlate(
  ctx: CanvasRenderingContext2D,
  platePts: PlateVertex[],
  cx: number,
  cy: number,
  scale: number,
  rx: number,
  ry: number,
  isDark: boolean
) {
  const topProj: ProjectedPoint[] = [];
  const botProj: ProjectedPoint[] = [];

  for (const p of platePts) {
    topProj.push(project3D(rotate3D(p.x, p.yTop, p.z, rx, ry), cx, cy, scale));
    botProj.push(project3D(rotate3D(p.x, p.yBot, p.z, rx, ry), cx, cy, scale));
  }

  ctx.save();
  for (let i = 0; i < topProj.length; i++) {
    const next = (i + 1) % topProj.length;
    traceClosedPoly(ctx, [topProj[i], topProj[next], botProj[next], botProj[i]]);
    const edgeAlpha = (0.16 + 0.12 * Math.sin(i * 0.35)) * CLARITY;
    ctx.fillStyle = isDark
      ? `rgba(186, 214, 255, ${Math.min(0.42, edgeAlpha)})`
      : `rgba(155, 184, 232, ${Math.min(0.38, edgeAlpha)})`;
    ctx.fill();
  }

  traceClosedPoly(ctx, topProj);
  const faceGrad = ctx.createLinearGradient(
    cx - scale * 0.7,
    cy - scale * 0.5,
    cx + scale * 0.7,
    cy + scale * 0.5
  );
  if (isDark) {
    faceGrad.addColorStop(0, `rgba(224, 242, 254, ${0.14 * CLARITY})`);
    faceGrad.addColorStop(0.5, `rgba(165, 180, 252, ${0.07 * CLARITY})`);
    faceGrad.addColorStop(1, `rgba(255, 255, 255, ${0.18 * CLARITY})`);
  } else {
    faceGrad.addColorStop(0, `rgba(255, 255, 255, ${0.34 * CLARITY})`);
    faceGrad.addColorStop(0.5, `rgba(219, 234, 254, ${0.14 * CLARITY})`);
    faceGrad.addColorStop(1, `rgba(191, 219, 254, ${0.3 * CLARITY})`);
  }
  ctx.fillStyle = faceGrad;
  ctx.fill();

  ctx.lineWidth = 1.35;
  ctx.strokeStyle = isDark
    ? `rgba(219, 234, 254, ${Math.min(0.85, 0.58 * CLARITY)})`
    : `rgba(130, 158, 208, ${Math.min(0.85, 0.62 * CLARITY)})`;
  ctx.stroke();

  traceClosedPoly(ctx, botProj);
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.9, 0.65 * CLARITY)})`;
  ctx.stroke();
  ctx.restore();
}

function drawIridescentCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  coreR: number,
  t: number,
  rx: number,
  ry: number
) {
  ctx.save();
  ctx.beginPath();
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const lobe =
      1 +
      0.065 * Math.sin(a * 3 + t * 1.4 + ry * 2.0) +
      0.042 * Math.cos(a * 5 - t * 1.1 + rx * 2.5);
    const r = coreR * lobe;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.clip();

  const baseGrad = ctx.createRadialGradient(
    cx - coreR * 0.28,
    cy - coreR * 0.3,
    coreR * 0.08,
    cx,
    cy,
    coreR * 1.08
  );
  baseGrad.addColorStop(0, "#c7d8ff");
  baseGrad.addColorStop(0.32, "#7c9ce8");
  baseGrad.addColorStop(0.68, "#5b6ec9");
  baseGrad.addColorStop(1, "#3b4999");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(cx - coreR * 1.2, cy - coreR * 1.2, coreR * 2.4, coreR * 2.4);

  const folds = [
    {
      ox: Math.cos(t * 0.9 + ry) * 0.28,
      oy: Math.sin(t * 0.8 + rx) * 0.24,
      r: 0.72,
      c0: "rgba(103, 232, 249, 0.72)",
      c1: "rgba(129, 140, 248, 0.25)",
      c2: "rgba(59, 130, 246, 0)",
    },
    {
      ox: Math.sin(t * 0.75 - ry) * 0.32,
      oy: -Math.cos(t * 0.85 + rx) * 0.26,
      r: 0.68,
      c0: "rgba(192, 132, 252, 0.68)",
      c1: "rgba(167, 139, 250, 0.22)",
      c2: "rgba(139, 92, 246, 0)",
    },
    {
      ox: -0.18 + Math.sin(t * 1.1) * 0.14,
      oy: -0.22 + Math.cos(t * 0.95) * 0.14,
      r: 0.54,
      c0: "rgba(240, 249, 255, 0.85)",
      c1: "rgba(165, 243, 252, 0.35)",
      c2: "rgba(255, 255, 255, 0)",
    },
    {
      ox: 0.22 * Math.cos(t * 0.65),
      oy: 0.28 * Math.sin(t * 0.7),
      r: 0.62,
      c0: "rgba(94, 234, 212, 0.55)",
      c1: "rgba(96, 165, 250, 0.18)",
      c2: "rgba(56, 189, 248, 0)",
    },
  ];

  for (const f of folds) {
    const fg = ctx.createRadialGradient(
      cx + f.ox * coreR,
      cy + f.oy * coreR,
      coreR * 0.04,
      cx + f.ox * coreR,
      cy + f.oy * coreR,
      coreR * f.r
    );
    fg.addColorStop(0, f.c0);
    fg.addColorStop(0.55, f.c1);
    fg.addColorStop(1, f.c2);
    ctx.fillStyle = fg;
    ctx.fillRect(cx - coreR * 1.2, cy - coreR * 1.2, coreR * 2.4, coreR * 2.4);
  }

  ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.85, 0.55 * CLARITY)})`;
  ctx.lineWidth = coreR * 0.11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - coreR * 0.1, cy - coreR * 0.1, coreR * 0.55, -2.4, -1.15);
  ctx.stroke();

  ctx.strokeStyle = "rgba(165, 243, 252, 0.45)";
  ctx.lineWidth = coreR * 0.07;
  ctx.beginPath();
  ctx.arc(cx + coreR * 0.12, cy + coreR * 0.14, coreR * 0.62, 0.3, 1.55);
  ctx.stroke();

  ctx.restore();
}

function sampleRibbonPoints(
  rx: number,
  ry: number,
  cx: number,
  cy: number,
  scale: number,
  t: number
): RibbonSample[] {
  const pts: RibbonSample[] = [];
  const count = 130;
  for (let i = 0; i <= count; i++) {
    const u = (i / count) * Math.PI * 2;
    const lx = 0.72 * Math.sin(u) + 0.16 * Math.sin(2 * u + t * 0.35);
    const ly = 0.62 * Math.cos(u) + 0.14 * Math.sin(2 * u);
    const lz = 0.62 * Math.sin(2 * u) * 0.74 + 0.28 * Math.cos(u);

    const rot = rotate3D(lx, ly, lz, rx, ry);
    const proj = project3D(rot, cx, cy, scale);
    pts.push({ x: proj.x, y: proj.y, z: rot.z, u });
  }
  return pts;
}

function drawRibbonHalf(
  ctx: CanvasRenderingContext2D,
  ribbonPts: RibbonSample[],
  isFront: boolean,
  scale: number,
  isDark: boolean
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < ribbonPts.length - 1; i++) {
    const p0 = ribbonPts[i];
    const p1 = ribbonPts[i + 1];
    const midZ = (p0.z + p1.z) * 0.5;
    if ((isFront && midZ < 0) || (!isFront && midZ >= 0)) continue;

    const depthFactor = 0.85 + 0.25 * ((midZ + 1) * 0.5);
    const tubeWidth = scale * 0.215 * depthFactor;
    const prismHue = Math.sin(p0.u * 2.0 + midZ * 2.2);

    strokeSegment(
      ctx,
      p0.x,
      p0.y,
      p1.x,
      p1.y,
      tubeWidth,
      isDark
        ? `rgba(186, 214, 255, ${0.14 * CLARITY})`
        : `rgba(165, 192, 236, ${0.22 * CLARITY})`
    );
    strokeSegment(
      ctx,
      p0.x,
      p0.y,
      p1.x,
      p1.y,
      tubeWidth * 0.76,
      prismHue > 0
        ? `rgba(165, 243, 252, ${0.14 * CLARITY})`
        : `rgba(216, 180, 254, ${0.14 * CLARITY})`
    );
    strokeSegment(
      ctx,
      p0.x,
      p0.y,
      p1.x,
      p1.y,
      tubeWidth * 0.92,
      `rgba(255, 255, 255, ${Math.min(0.45, 0.24 * CLARITY)})`
    );
    strokeSegment(
      ctx,
      p0.x - tubeWidth * 0.14,
      p0.y - tubeWidth * 0.14,
      p1.x - tubeWidth * 0.14,
      p1.y - tubeWidth * 0.14,
      tubeWidth * 0.22,
      `rgba(255, 255, 255, ${Math.min(0.88, 0.58 * CLARITY)})`
    );
  }
  ctx.restore();
}

function drawOuterCrystalSphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  t: number,
  wobbleAmp: number,
  isDark: boolean
) {
  ctx.save();
  ctx.beginPath();
  const segs = 120;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const wave =
      Math.sin(a * 3 + t * 3.2) * 0.55 + Math.cos(a * 2 - t * 2.5) * 0.45;
    const r = radius * (1 + wave * wobbleAmp);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.save();
  ctx.clip();

  const volGrad = ctx.createRadialGradient(
    cx - radius * 0.25,
    cy - radius * 0.28,
    radius * 0.15,
    cx,
    cy,
    radius
  );
  if (isDark) {
    volGrad.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    volGrad.addColorStop(0.72, "rgba(147, 197, 253, 0.05)");
    volGrad.addColorStop(0.92, "rgba(196, 181, 253, 0.18)");
    volGrad.addColorStop(1, "rgba(255, 255, 255, 0.36)");
  } else {
    volGrad.addColorStop(0, "rgba(255, 255, 255, 0.12)");
    volGrad.addColorStop(0.74, "rgba(219, 234, 254, 0.06)");
    volGrad.addColorStop(0.91, "rgba(180, 204, 248, 0.22)");
    volGrad.addColorStop(1, "rgba(255, 255, 255, 0.55)");
  }
  ctx.fillStyle = volGrad;
  ctx.fillRect(cx - radius * 1.1, cy - radius * 1.1, radius * 2.2, radius * 2.2);

  drawGlossEllipse(
    ctx,
    cx - radius * 0.34,
    cy - radius * 0.36,
    -0.62,
    radius * 0.45,
    1.45,
    0.58,
    [
      [0, `rgba(255, 255, 255, ${Math.min(0.92, 0.72 * CLARITY)})`],
      [0.55, `rgba(255, 255, 255, ${Math.min(0.45, 0.26 * CLARITY)})`],
      [1, "rgba(255, 255, 255, 0)"],
    ]
  );

  drawGlossEllipse(
    ctx,
    cx + radius * 0.32,
    cy + radius * 0.42,
    -0.55,
    radius * 0.42,
    1.5,
    0.5,
    [
      [0, `rgba(196, 224, 255, ${Math.min(0.65, 0.44 * CLARITY)})`],
      [0.5, `rgba(221, 214, 254, ${Math.min(0.4, 0.24 * CLARITY)})`],
      [1, "rgba(255, 255, 255, 0)"],
    ]
  );

  ctx.lineWidth = radius * 0.055;
  const rimGrad = ctx.createLinearGradient(
    cx - radius,
    cy - radius,
    cx + radius,
    cy + radius
  );
  rimGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.85, 0.62 * CLARITY)})`);
  rimGrad.addColorStop(0.35, `rgba(147, 197, 253, ${Math.min(0.48, 0.32 * CLARITY)})`);
  rimGrad.addColorStop(0.7, `rgba(196, 181, 253, ${Math.min(0.45, 0.3 * CLARITY)})`);
  rimGrad.addColorStop(1, `rgba(255, 255, 255, ${Math.min(0.85, 0.58 * CLARITY)})`);
  ctx.strokeStyle = rimGrad;
  ctx.stroke();

  ctx.restore();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = isDark
    ? `rgba(219, 234, 254, ${Math.min(0.75, 0.48 * CLARITY)})`
    : `rgba(148, 175, 222, ${Math.min(0.78, 0.54 * CLARITY)})`;
  ctx.stroke();
  ctx.restore();
}

/** Advance spring physics and render one complete interactive Crystal Jelly Orb frame. */
export function renderCrystalOrbFrame(
  ctx: CanvasRenderingContext2D,
  state: OrbPhysicsState,
  cw: number,
  ch: number,
  time: number,
  darkMode: boolean
): { activeRx: number; activeRy: number } {
  const k = 0.075;
  const damp = 0.87;

  state.bounceVel = (state.bounceVel - state.bounceY * k) * damp;
  state.bounceY += state.bounceVel;

  state.squashVel = (state.squashVel - state.squash * k) * damp;
  state.squash += state.squashVel;

  state.impulse *= 0.92;

  if (!state.isDragging) {
    state.rotY += state.velY + 0.0022;
    state.rotX = Math.max(-0.95, Math.min(0.95, state.rotX + state.velX));
    state.velX *= 0.93;
    state.velY *= 0.94;
  }

  ctx.clearRect(0, 0, cw, ch);

  const cx = cw * 0.5 + state.pointerX * (state.isHovering ? 6 : 0);
  const floatY = Math.sin(time * 1.6) * 7 + state.bounceY * 45;
  const cy = ch * 0.47 + floatY;
  const baseRadius = Math.min(cw, ch) * 0.365;
  const innerScale = baseRadius * 0.78;

  const shadowY = ch * 0.47 + baseRadius * 1.24;
  const shadowScale = 1 - floatY * 0.003;
  drawGlossEllipse(
    ctx,
    cx,
    shadowY,
    0,
    baseRadius * 0.95,
    1.18 * shadowScale,
    0.24 * shadowScale,
    darkMode
      ? [
          [0, "rgba(56, 189, 248, 0.22)"],
          [0.45, "rgba(15, 23, 42, 0.45)"],
          [1, "rgba(0, 0, 0, 0)"],
        ]
      : [
          [0, "rgba(115, 138, 185, 0.34)"],
          [0.42, "rgba(148, 163, 198, 0.16)"],
          [1, "rgba(255, 255, 255, 0)"],
        ]
  );

  const sx = 1 + state.squash * 0.28;
  const sy = 1 - state.squash * 0.24;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);
  ctx.translate(-cx, -cy);

  const activeRx = state.rotX + (state.isHovering ? -state.pointerY * 0.14 : 0);
  const activeRy = state.rotY + (state.isHovering ? state.pointerX * 0.18 : 0);
  const ribbonPts = sampleRibbonPoints(activeRx, activeRy, cx, cy, innerScale, time);

  drawRibbonHalf(ctx, ribbonPts, false, innerScale, darkMode);

  const sortedPlates = PLATE_Y_OFFSETS.map((y, idx) => ({
    y: y + Math.sin(time * 2.0 + idx * 0.7) * 0.012,
    depth: rotate3D(0, y, 0, activeRx, activeRy).z,
  })).sort((a, b) => a.depth - b.depth);

  const drawPlatesRange = (start: number, end: number) => {
    for (let i = start; i < end; i++) {
      const pts = getRoundedSquarePoints(0.54, 0.085, sortedPlates[i].y, 0.024, 7);
      drawGlassPlate(ctx, pts, cx, cy, innerScale, activeRx, activeRy, darkMode);
    }
  };

  drawPlatesRange(0, 2);
  drawIridescentCore(ctx, cx, cy, baseRadius * 0.42, time, activeRx, activeRy);
  drawPlatesRange(2, 4);

  drawRibbonHalf(ctx, ribbonPts, true, innerScale, darkMode);

  const wobbleAmp =
    (0.008 + state.impulse * 0.032 + (state.isHovering ? 0.01 : 0)) * WOBBLE_POWER;
  drawOuterCrystalSphere(ctx, cx, cy, baseRadius, time, wobbleAmp, darkMode);

  ctx.restore();
  return { activeRx, activeRy };
}
