"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

interface RotatedPoint {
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

function subscribeThemeClass(callback: () => void) {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getThemeDarkSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function getServerThemeDarkSnapshot(): boolean {
  return false;
}

function rotate3D(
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
  const x2 = x * cosY + z1 * sinY;
  const z2 = -x * sinY + z1 * cosY;

  return { x: x2, y: y1, z: z2 };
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

function getRoundedSquarePoints(
  halfSize: number,
  radius: number,
  yOffset: number,
  thickness: number,
  segmentsPerCorner = 8
): PlateVertex[] {
  const pts: PlateVertex[] = [];
  const corners = [
    {
      cx: halfSize - radius,
      cz: halfSize - radius,
      start: 0,
      end: Math.PI * 0.5,
    },
    {
      cx: -halfSize + radius,
      cz: halfSize - radius,
      start: Math.PI * 0.5,
      end: Math.PI,
    },
    {
      cx: -halfSize + radius,
      cz: -halfSize + radius,
      start: Math.PI,
      end: Math.PI * 1.5,
    },
    {
      cx: halfSize - radius,
      cz: -halfSize + radius,
      start: Math.PI * 1.5,
      end: Math.PI * 2,
    },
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
  clarity: number,
  isDark: boolean
) {
  const topProj: ProjectedPoint[] = [];
  const botProj: ProjectedPoint[] = [];

  for (let i = 0; i < platePts.length; i++) {
    const p = platePts[i];
    const rTop = rotate3D(p.x, p.yTop, p.z, rx, ry);
    const rBot = rotate3D(p.x, p.yBot, p.z, rx, ry);
    topProj.push(project3D(rTop, cx, cy, scale));
    botProj.push(project3D(rBot, cx, cy, scale));
  }

  ctx.save();
  // Extruded glass bevel edge strip
  for (let i = 0; i < topProj.length; i++) {
    const next = (i + 1) % topProj.length;
    ctx.beginPath();
    ctx.moveTo(topProj[i].x, topProj[i].y);
    ctx.lineTo(topProj[next].x, topProj[next].y);
    ctx.lineTo(botProj[next].x, botProj[next].y);
    ctx.lineTo(botProj[i].x, botProj[i].y);
    ctx.closePath();

    const edgeAlpha = (0.16 + 0.12 * Math.sin(i * 0.35)) * clarity;
    ctx.fillStyle = isDark
      ? `rgba(186, 214, 255, ${Math.min(0.42, edgeAlpha)})`
      : `rgba(155, 184, 232, ${Math.min(0.38, edgeAlpha)})`;
    ctx.fill();
  }

  // Main glass plate face
  ctx.beginPath();
  topProj.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();

  const faceGrad = ctx.createLinearGradient(
    cx - scale * 0.7,
    cy - scale * 0.5,
    cx + scale * 0.7,
    cy + scale * 0.5
  );
  if (isDark) {
    faceGrad.addColorStop(0, `rgba(224, 242, 254, ${0.14 * clarity})`);
    faceGrad.addColorStop(0.5, `rgba(165, 180, 252, ${0.07 * clarity})`);
    faceGrad.addColorStop(1, `rgba(255, 255, 255, ${0.18 * clarity})`);
  } else {
    faceGrad.addColorStop(0, `rgba(255, 255, 255, ${0.34 * clarity})`);
    faceGrad.addColorStop(0.5, `rgba(219, 234, 254, ${0.14 * clarity})`);
    faceGrad.addColorStop(1, `rgba(191, 219, 254, ${0.3 * clarity})`);
  }
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Crisp bevelled outer & inner rim stroke
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = isDark
    ? `rgba(219, 234, 254, ${Math.min(0.85, 0.58 * clarity)})`
    : `rgba(130, 158, 208, ${Math.min(0.85, 0.62 * clarity)})`;
  ctx.stroke();

  // Inner specular bevel highlight
  ctx.beginPath();
  botProj.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.9, 0.65 * clarity)})`;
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
  ry: number,
  clarity: number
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
    ctx.fillRect(
      cx - coreR * 1.2,
      cy - coreR * 1.2,
      coreR * 2.4,
      coreR * 2.4
    );
  }

  // Specular liquid-mercury highlight arcs
  ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.85, 0.55 * clarity)})`;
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
  clarity: number,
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

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineWidth = tubeWidth;
    ctx.strokeStyle = isDark
      ? `rgba(186, 214, 255, ${0.14 * clarity})`
      : `rgba(165, 192, 236, ${0.22 * clarity})`;
    ctx.stroke();

    const prismHue = Math.sin(p0.u * 2.0 + midZ * 2.2);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineWidth = tubeWidth * 0.76;
    ctx.strokeStyle =
      prismHue > 0
        ? `rgba(165, 243, 252, ${0.14 * clarity})`
        : `rgba(216, 180, 254, ${0.14 * clarity})`;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineWidth = tubeWidth * 0.92;
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.45, 0.24 * clarity)})`;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.x - tubeWidth * 0.14, p0.y - tubeWidth * 0.14);
    ctx.lineTo(p1.x - tubeWidth * 0.14, p1.y - tubeWidth * 0.14);
    ctx.lineWidth = tubeWidth * 0.22;
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.88, 0.58 * clarity)})`;
    ctx.stroke();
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
  clarity: number,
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
  ctx.fillRect(
    cx - radius * 1.1,
    cy - radius * 1.1,
    radius * 2.2,
    radius * 2.2
  );

  // Top-left studio softbox glossy reflection crescent
  ctx.save();
  ctx.translate(cx - radius * 0.34, cy - radius * 0.36);
  ctx.rotate(-0.62);
  const topHighlight = ctx.createRadialGradient(
    0,
    0,
    radius * 0.02,
    0,
    0,
    radius * 0.48
  );
  topHighlight.addColorStop(
    0,
    `rgba(255, 255, 255, ${Math.min(0.92, 0.72 * clarity)})`
  );
  topHighlight.addColorStop(
    0.55,
    `rgba(255, 255, 255, ${Math.min(0.45, 0.26 * clarity)})`
  );
  topHighlight.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = topHighlight;
  ctx.scale(1.45, 0.58);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bottom-right chromatic prism bounce reflection
  ctx.save();
  ctx.translate(cx + radius * 0.32, cy + radius * 0.42);
  ctx.rotate(-0.55);
  const botRefl = ctx.createRadialGradient(
    0,
    0,
    radius * 0.02,
    0,
    0,
    radius * 0.42
  );
  botRefl.addColorStop(
    0,
    `rgba(196, 224, 255, ${Math.min(0.65, 0.44 * clarity)})`
  );
  botRefl.addColorStop(
    0.5,
    `rgba(221, 214, 254, ${Math.min(0.4, 0.24 * clarity)})`
  );
  botRefl.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = botRefl;
  ctx.scale(1.5, 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner Fresnel chromatic rim ring
  ctx.lineWidth = radius * 0.055;
  const rimGrad = ctx.createLinearGradient(
    cx - radius,
    cy - radius,
    cx + radius,
    cy + radius
  );
  rimGrad.addColorStop(
    0,
    `rgba(255, 255, 255, ${Math.min(0.85, 0.62 * clarity)})`
  );
  rimGrad.addColorStop(
    0.35,
    `rgba(147, 197, 253, ${Math.min(0.48, 0.32 * clarity)})`
  );
  rimGrad.addColorStop(
    0.7,
    `rgba(196, 181, 253, ${Math.min(0.45, 0.3 * clarity)})`
  );
  rimGrad.addColorStop(
    1,
    `rgba(255, 255, 255, ${Math.min(0.85, 0.58 * clarity)})`
  );
  ctx.strokeStyle = rimGrad;
  ctx.stroke();

  ctx.restore();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = isDark
    ? `rgba(219, 234, 254, ${Math.min(0.75, 0.48 * clarity)})`
    : `rgba(148, 175, 222, ${Math.min(0.78, 0.54 * clarity)})`;
  ctx.stroke();

  ctx.restore();
}

const PLATE_Y_OFFSETS = [-0.3, -0.1, 0.1, 0.3];

/**
 * Interactive Optical Crystal Jelly Orb featuring 4 bevelled glass plates,
 * diagonal crystal ribbon, iridescent liquid-crystal core, spring bounce, and 3D drag.
 */
export function CrystalJellyOrb() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDark = useSyncExternalStore(
    subscribeThemeClass,
    getThemeDarkSnapshot,
    getServerThemeDarkSnapshot
  );
  const darkRef = useRef(isDark);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = {
      rotX: 0.36,
      rotY: -0.68,
      velX: 0,
      velY: 0.004,
      squash: 0,
      squashVel: 0,
      bounceY: 0,
      bounceVel: 0,
      wobblePower: 1.0,
      clarity: 1.05,
      impulse: 0,
      isDragging: false,
      isHovering: false,
      lastX: 0,
      lastY: 0,
      pointerX: 0,
      pointerY: 0,
    };

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cw = 440;
    let ch = 440;
    let time = 0;
    let rafId = 0;

    const resizeCanvas = () => {
      const rect = stage.getBoundingClientRect();
      cw = Math.max(260, Math.floor(rect.width));
      ch = Math.max(260, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const triggerBounce = (strength = 1.0) => {
      state.bounceVel += 0.14 * strength;
      state.squashVel += 0.24 * strength;
      state.impulse = Math.min(1.6, state.impulse + 0.85 * strength);
    };

    const onPointerDown = (e: PointerEvent) => {
      state.isDragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {}
      triggerBounce(0.65);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        state.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        state.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      }
      state.isHovering = true;

      if (state.isDragging) {
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        state.rotY += dx * 0.0085;
        state.rotX = Math.max(-1.05, Math.min(1.05, state.rotX + dy * 0.0085));
        state.velY = dx * 0.0014;
        state.velX = dy * 0.0014;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      state.isDragging = false;
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {}
    };

    const onPointerLeave = () => {
      state.isHovering = false;
      state.isDragging = false;
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(stage);
    window.addEventListener("resize", resizeCanvas);
    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointerleave", onPointerLeave);
    stage.addEventListener("pointercancel", onPointerLeave);

    stage.dataset.orbReady = "true";

    const render = () => {
      rafId = requestAnimationFrame(render);
      time += 0.016;

      const k = 0.075;
      const damp = 0.87;

      state.bounceVel += -state.bounceY * k;
      state.bounceVel *= damp;
      state.bounceY += state.bounceVel;

      state.squashVel += -state.squash * k;
      state.squashVel *= damp;
      state.squash += state.squashVel;

      state.impulse *= 0.92;

      if (!state.isDragging) {
        state.rotY += state.velY + 0.0022;
        state.rotX += state.velX;
        state.rotX = Math.max(-0.95, Math.min(0.95, state.rotX));
        state.velX *= 0.93;
        state.velY *= 0.94;
      }

      const darkMode = darkRef.current;
      ctx.clearRect(0, 0, cw, ch);

      const cx = cw * 0.5 + state.pointerX * (state.isHovering ? 6 : 0);
      const floatY = Math.sin(time * 1.6) * 7 + state.bounceY * 45;
      const cy = ch * 0.47 + floatY;
      const baseRadius = Math.min(cw, ch) * 0.365;
      const innerScale = baseRadius * 0.78;

      // 1. Soft studio caustic shadow beneath orb
      const shadowY = ch * 0.47 + baseRadius * 1.24;
      const shadowScale = 1 - floatY * 0.003;
      ctx.save();
      ctx.translate(cx, shadowY);
      ctx.scale(1.18 * shadowScale, 0.24 * shadowScale);
      const shGrad = ctx.createRadialGradient(
        0,
        0,
        baseRadius * 0.05,
        0,
        0,
        baseRadius * 0.95
      );
      if (darkMode) {
        shGrad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
        shGrad.addColorStop(0.45, "rgba(15, 23, 42, 0.45)");
        shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        shGrad.addColorStop(0, "rgba(115, 138, 185, 0.34)");
        shGrad.addColorStop(0.42, "rgba(148, 163, 198, 0.16)");
        shGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      }
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Apply squash & stretch transform to orb assembly
      const sx = 1 + state.squash * 0.28;
      const sy = 1 - state.squash * 0.24;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -cy);

      const activeRx =
        state.rotX + (state.isHovering ? -state.pointerY * 0.14 : 0);
      const activeRy =
        state.rotY + (state.isHovering ? state.pointerX * 0.18 : 0);

      const ribbonPts = sampleRibbonPoints(
        activeRx,
        activeRy,
        cx,
        cy,
        innerScale,
        time
      );

      // 2. Back half of diagonal crystal ribbon
      drawRibbonHalf(ctx, ribbonPts, false, innerScale, state.clarity, darkMode);

      // 3. Lower 2 bevelled glass plates (z-sorted by tilt)
      const sortedOffsets = PLATE_Y_OFFSETS.map((y, idx) => ({
        y: y + Math.sin(time * 2.0 + idx * 0.7) * 0.012,
        depth: rotate3D(0, y, 0, activeRx, activeRy).z,
      })).sort((a, b) => a.depth - b.depth);

      for (let i = 0; i < 2; i++) {
        const pts = getRoundedSquarePoints(
          0.54,
          0.085,
          sortedOffsets[i].y,
          0.024,
          7
        );
        drawGlassPlate(
          ctx,
          pts,
          cx,
          cy,
          innerScale,
          activeRx,
          activeRy,
          state.clarity,
          darkMode
        );
      }

      // 4. Sculpted iridescent liquid-crystal core in center
      drawIridescentCore(
        ctx,
        cx,
        cy,
        baseRadius * 0.42,
        time,
        activeRx,
        activeRy,
        state.clarity
      );

      // Draw top two bevelled glass plates in front of core
      for (let i = 2; i < 4; i++) {
        const pts = getRoundedSquarePoints(
          0.54,
          0.085,
          sortedOffsets[i].y,
          0.024,
          7
        );
        drawGlassPlate(
          ctx,
          pts,
          cx,
          cy,
          innerScale,
          activeRx,
          activeRy,
          state.clarity,
          darkMode
        );
      }

      // 5. Front half of diagonal crystal ribbon wrapping over the stack
      drawRibbonHalf(ctx, ribbonPts, true, innerScale, state.clarity, darkMode);

      // 6. Outer ultra-clear optical crystal sphere with elastic jelly wobble
      const wobbleAmp =
        (0.008 + state.impulse * 0.032 + (state.isHovering ? 0.01 : 0)) *
        state.wobblePower;
      drawOuterCrystalSphere(
        ctx,
        cx,
        cy,
        baseRadius,
        time,
        wobbleAmp,
        state.clarity,
        darkMode
      );

      ctx.restore();

      stage.dataset.hovered = state.isHovering ? "true" : "false";
      stage.dataset.rotX = activeRx.toFixed(3);
      stage.dataset.rotY = activeRy.toFixed(3);
      stage.dataset.impulse = state.impulse.toFixed(3);
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", resizeCanvas);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointerleave", onPointerLeave);
      stage.removeEventListener("pointercancel", onPointerLeave);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      data-testid="jelly-crystal-stage"
      data-orb-ready="false"
      data-hovered="false"
      role="img"
      aria-label="Interactive Crystal Jelly Orb containing four stacked glass plates and iridescent core — drag to rotate or click to bounce"
      title="Drag to rotate, click to bounce"
      className="relative mx-auto h-[340px] w-full max-w-[480px] cursor-grab touch-none select-none active:cursor-grabbing sm:h-[420px] lg:h-[440px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
