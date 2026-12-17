import type { SyntheticEvent } from "react";
import { flushSync } from "react-dom";

export type ThemeMode = "light" | "dark";

export interface InkOrigin {
  x: number;
  y: number;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

const INK_DURATION_MS = 1550;
const INK_EASING = "cubic-bezier(0.42, 0, 0.2, 1)";
const INK_VERTICES = 720;
const INK_KEYFRAME_STEPS = 12;
const RING_BOX_SIZE = 600;
const RING_BASE_RADIUS = 235;

let activeCleanup: (() => void) | null = null;

/**
 * Extract viewport pixel coordinates from a mouse click or keyboard activation
 * so the ink bloom always originates from the pressed control.
 */
export function getEventOrigin(
  event?: SyntheticEvent<HTMLElement> | MouseEvent
): InkOrigin | undefined {
  if (typeof window === "undefined" || !event) {
    return undefined;
  }

  const native =
    "nativeEvent" in event ? (event.nativeEvent as MouseEvent) : event;
  if (
    typeof native.clientX === "number" &&
    typeof native.clientY === "number" &&
    (native.clientX !== 0 || native.clientY !== 0)
  ) {
    return { x: native.clientX, y: native.clientY };
  }

  const target =
    "currentTarget" in event && event.currentTarget instanceof HTMLElement
      ? event.currentTarget
      : null;
  if (target) {
    const rect = target.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  }
  return undefined;
}

function inkRadiusAtAngle(
  angle: number,
  baseRadius: number,
  progress: number,
  seed: number
): number {
  // Smooth multi-harmonic capillary waves that glide organically across the screen.
  const lobeStrength = Math.sin(Math.min(progress, 1) * Math.PI) * 0.13 + 0.025;
  const modulation =
    1 +
    lobeStrength *
    (0.56 * Math.sin(4 * angle + seed + progress * 1.45) +
      0.3 * Math.cos(7 * angle - seed * 0.7 - progress * 1.05) +
      0.14 * Math.sin(11 * angle + seed * 1.25));
  return Math.max(2, baseRadius * modulation);
}

function inkScaleAtProgress(progress: number): number {
  return 0.004 + 1.236 * Math.min(1, Math.max(0, progress));
}

function buildInkPolygon(
  ox: number,
  oy: number,
  baseRadius: number,
  progress: number,
  seed: number
): string {
  const points: string[] = [];
  for (let i = 0; i < INK_VERTICES; i++) {
    const angle = (i / INK_VERTICES) * Math.PI * 2;
    const r = inkRadiusAtAngle(angle, baseRadius, progress, seed);
    const px = (ox + Math.cos(angle) * r).toFixed(1);
    const py = (oy + Math.sin(angle) * r).toFixed(1);
    points.push(`${px}px ${py}px`);
  }
  return `polygon(${points.join(", ")})`;
}

function buildInkKeyframes(
  ox: number,
  oy: number,
  maxRadius: number,
  seed: number
): string[] {
  return Array.from({ length: INK_KEYFRAME_STEPS + 1 }, (_, idx) => {
    const progress = idx / INK_KEYFRAME_STEPS;
    return buildInkPolygon(
      ox,
      oy,
      maxRadius * inkScaleAtProgress(progress),
      progress,
      seed
    );
  });
}

/** Build an organic SVG wet-ink fringe + splash droplets centered on (ox, oy). */
function createInkRingElement(
  next: ThemeMode,
  ox: number,
  oy: number,
  seed: number
): HTMLDivElement {
  const cx = RING_BOX_SIZE / 2;
  const cy = RING_BOX_SIZE / 2;
  const pathPoints: string[] = [];

  for (let i = 0; i < INK_VERTICES; i++) {
    const angle = (i / INK_VERTICES) * Math.PI * 2;
    const r = inkRadiusAtAngle(angle, RING_BASE_RADIUS, 0.45, seed);
    const px = (cx + Math.cos(angle) * r).toFixed(1);
    const py = (cy + Math.sin(angle) * r).toFixed(1);
    pathPoints.push(`${i === 0 ? "M" : "L"}${px},${py}`);
  }
  pathPoints.push("Z");

  const droplets = Array.from({ length: 14 }, (_, idx) => {
    const angle = (idx / 14) * Math.PI * 2 + seed * 0.45 + ((idx % 3) - 1) * 0.16;
    const r = inkRadiusAtAngle(
      angle,
      RING_BASE_RADIUS * (1.05 + (idx % 4) * 0.025),
      0.45,
      seed
    );
    const dx = (cx + Math.cos(angle) * r).toFixed(1);
    const dy = (cy + Math.sin(angle) * r).toFixed(1);
    const dr = (2.2 + (idx % 4) * 1.4).toFixed(1);
    return `<circle cx="${dx}" cy="${dy}" r="${dr}" fill="${next === "dark" ? "rgba(8, 13, 30, 0.68)" : "rgba(141, 185, 240, 0.58)"
      }" />`;
  }).join("");

  const softOuterStroke =
    next === "dark" ? "rgba(3, 6, 16, 0.22)" : "rgba(233, 232, 248, 0.35)";
  const midOuterStroke =
    next === "dark" ? "rgba(5, 10, 26, 0.42)" : "rgba(220, 228, 248, 0.55)";
  const accentStroke =
    next === "dark" ? "rgba(141, 185, 240, 0.44)" : "rgba(141, 185, 240, 0.55)";

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = [
    "position:fixed",
    `left:${ox - cx}px`,
    `top:${oy - cy}px`,
    `width:${RING_BOX_SIZE}px`,
    `height:${RING_BOX_SIZE}px`,
    "pointer-events:none",
    "z-index:2147483647",
    "view-transition-name:nexora-ink-ring",
  ].join(";");

  // Multi-layered semi-transparent strokes stay 120fps on GPU without expensive SVG blur re-rasterization.
  host.innerHTML = `<svg viewBox="0 0 ${RING_BOX_SIZE} ${RING_BOX_SIZE}" width="${RING_BOX_SIZE}" height="${RING_BOX_SIZE}" overflow="visible" xmlns="http://www.w3.org/2000/svg">
    <path d="${pathPoints.join(" ")}" fill="none" stroke="${softOuterStroke}" stroke-width="22" stroke-linejoin="round" />
    <path d="${pathPoints.join(" ")}" fill="none" stroke="${midOuterStroke}" stroke-width="10" stroke-linejoin="round" />
    <path d="${pathPoints.join(" ")}" fill="none" stroke="${accentStroke}" stroke-width="2.6" stroke-linejoin="round" />
    ${droplets}
  </svg>`;

  document.body.appendChild(host);
  return host;
}

/** Fallback ink-wash animation when browser does not support View Transitions API. */
function runFallbackInkWash(
  next: ThemeMode,
  ox: number,
  oy: number,
  maxRadius: number,
  seed: number
): () => void {
  const ring = createInkRingElement(next, ox, oy, seed);
  ring.style.viewTransitionName = "";
  const finalScale = (maxRadius * 1.24) / RING_BASE_RADIUS;
  const anim = ring.animate(
    [
      { transform: "scale(0.02)", opacity: 0.95 },
      { transform: `scale(${(finalScale * 0.45).toFixed(3)})`, opacity: 0.72 },
      { transform: `scale(${finalScale.toFixed(3)})`, opacity: 0 },
    ],
    {
      duration: INK_DURATION_MS,
      easing: INK_EASING,
      fill: "forwards",
    }
  );
  const cleanup = () => {
    anim.cancel();
    ring.remove();
  };
  anim.finished.then(cleanup).catch(cleanup);
  return cleanup;
}

/**
 * Trigger an organic ink-spread View Transition from the click coordinate,
 * falling back cleanly for reduced-motion preferences or older browsers.
 */
export function runInkThemeTransition(
  next: ThemeMode,
  origin: InkOrigin | undefined,
  applyThemeSync: () => void
): void {
  if (typeof window === "undefined") {
    applyThemeSync();
    return;
  }

  activeCleanup?.();
  activeCleanup = null;

  const prefersReduced =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  if (prefersReduced) {
    applyThemeSync();
    return;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const ox = origin ? Math.max(0, Math.min(vw, origin.x)) : vw * 0.85;
  const oy = origin ? Math.max(0, Math.min(vh, origin.y)) : 32;
  const maxRadius = Math.hypot(Math.max(ox, vw - ox), Math.max(oy, vh - oy));
  const seed = ((ox * 0.017 + oy * 0.023) % (Math.PI * 2)) + 0.45;

  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => ViewTransitionLike;
  };

  if (typeof doc.startViewTransition !== "function") {
    applyThemeSync();
    activeCleanup = runFallbackInkWash(next, ox, oy, maxRadius, seed);
    return;
  }

  const root = document.documentElement;
  root.classList.add("nexora-ink-active");

  let ringEl: HTMLDivElement | null = null;
  let clipAnim: Animation | null = null;
  let ringAnim: Animation | null = null;

  const finishCleanup = () => {
    root.classList.remove("nexora-ink-active");
    clipAnim?.cancel();
    ringAnim?.cancel();
    ringEl?.remove();
    ringEl = null;
    activeCleanup = null;
  };
  activeCleanup = finishCleanup;

  let transition: ViewTransitionLike;
  try {
    transition = doc.startViewTransition(() => {
      ringEl = createInkRingElement(next, ox, oy, seed);
      flushSync(() => {
        applyThemeSync();
      });
    });
  } catch {
    finishCleanup();
    applyThemeSync();
    return;
  }

  transition.ready
    .then(() => {
      const frames = buildInkKeyframes(ox, oy, maxRadius, seed);
      clipAnim = root.animate(
        { clipPath: frames },
        {
          duration: INK_DURATION_MS,
          easing: INK_EASING,
          fill: "both",
          pseudoElement: "::view-transition-new(root)",
        }
      );

      const startScale = ((maxRadius * inkScaleAtProgress(0)) / RING_BASE_RADIUS).toFixed(4);
      const swellScale = ((maxRadius * inkScaleAtProgress(0.14)) / RING_BASE_RADIUS).toFixed(4);
      const mid1Scale = ((maxRadius * inkScaleAtProgress(0.45)) / RING_BASE_RADIUS).toFixed(4);
      const mid2Scale = ((maxRadius * inkScaleAtProgress(0.78)) / RING_BASE_RADIUS).toFixed(4);
      const endScale = ((maxRadius * inkScaleAtProgress(1)) / RING_BASE_RADIUS).toFixed(4);

      ringAnim = root.animate(
        [
          { transform: `scale(${startScale})`, opacity: 0.2, offset: 0 },
          { transform: `scale(${swellScale})`, opacity: 0.88, offset: 0.14 },
          { transform: `scale(${mid1Scale})`, opacity: 0.72, offset: 0.45 },
          { transform: `scale(${mid2Scale})`, opacity: 0.28, offset: 0.78 },
          { transform: `scale(${endScale})`, opacity: 0, offset: 1 },
        ],
        {
          duration: INK_DURATION_MS,
          easing: INK_EASING,
          fill: "both",
          pseudoElement: "::view-transition-new(nexora-ink-ring)",
        }
      );
    })
    .catch(() => {
      finishCleanup();
    });

  transition.finished.finally(finishCleanup);
}
