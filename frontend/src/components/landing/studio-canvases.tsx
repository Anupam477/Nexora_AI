"use client";

import { useEffect, useRef } from "react";
import { useScroll, useSpring } from "framer-motion";

/**
 * Scroll-driven 60fps crystalline lotus/prism bloom inspired by Dialedweb's
 * 3D flower sequence, rendered cleanly with pure HTML5 Canvas + Nexora palette.
 */
export function CrystalLatticeCanvas({
  containerRef,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 75,
    damping: 24,
    restDelta: 0.001,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, parent.clientWidth);
      const h = Math.max(240, parent.clientHeight);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      time += 0.012;

      const w = canvas.clientWidth || 380;
      const h = canvas.clientHeight || 380;
      const isDark = document.documentElement.classList.contains("dark");
      ctx.clearRect(0, 0, w, h);

      const bloom = 0.25 + smoothProgress.get() * 0.75;
      const cx = w * 0.52;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * 0.39 * (0.76 + bloom * 0.24);

      // Ambient central halo
      const halo = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR * 1.15);
      if (isDark) {
        halo.addColorStop(0, "rgba(141, 185, 240, 0.34)");
        halo.addColorStop(0.45, "rgba(233, 232, 248, 0.12)");
        halo.addColorStop(0.75, "rgba(245, 182, 158, 0.09)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        halo.addColorStop(0, "rgba(141, 185, 240, 0.28)");
        halo.addColorStop(0.55, "rgba(233, 232, 248, 0.2)");
        halo.addColorStop(0.8, "rgba(245, 182, 158, 0.14)");
        halo.addColorStop(1, "rgba(255, 255, 255, 0)");
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Layered blooming crystalline petals (3 concentric tiers)
      const layers = [
        { count: 12, radius: maxR, rot: time * 0.18 + bloom * 0.9, tint: isDark ? [141, 185, 240] : [59, 130, 246], alpha: 0.28 },
        { count: 9, radius: maxR * 0.72, rot: -time * 0.24 - bloom * 0.7, tint: isDark ? [233, 232, 248] : [99, 102, 241], alpha: 0.34 },
        { count: 6, radius: maxR * 0.44, rot: time * 0.32 + bloom * 1.2, tint: isDark ? [245, 182, 158] : [221, 114, 78], alpha: 0.38 },
      ];

      for (const layer of layers) {
        const [r, g, b] = layer.tint;
        for (let i = 0; i < layer.count; i++) {
          const angle = layer.rot + (i / layer.count) * Math.PI * 2;
          const petalLen = layer.radius * (0.78 + 0.16 * Math.sin(time * 1.4 + i));
          const spread = 0.26 + bloom * 0.12;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);

          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(
            petalLen * 0.55,
            -petalLen * spread,
            petalLen,
            0
          );
          ctx.quadraticCurveTo(
            petalLen * 0.55,
            petalLen * spread,
            0,
            0
          );
          ctx.closePath();

          const petalGrad = ctx.createLinearGradient(0, 0, petalLen, 0);
          petalGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${layer.alpha * 0.35})`);
          petalGrad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${layer.alpha * 0.75})`);
          petalGrad.addColorStop(1, isDark ? "rgba(255,255,255,0.45)" : `rgba(${r}, ${g}, ${b}, 0.5)`);

          ctx.fillStyle = petalGrad;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = isDark
            ? `rgba(255, 255, 255, ${0.22 + bloom * 0.18})`
            : `rgba(${r}, ${g}, ${b}, 0.45)`;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Inner luminous crystalline core node
      const coreR = maxR * (0.14 + bloom * 0.04);
      const coreGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreR);
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.55, "#8db9f0");
      coreGrad.addColorStop(1, "rgba(141, 185, 240, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [smoothProgress]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive crystalline knowledge bloom visualization"
      className="h-full w-full"
    />
  );
}

/**
 * Interactive 3D particle & meridian beacon globe inspired by Dialedweb's global CTA visual.
 */
export function EnterpriseBeaconGlobe() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let rot = 0.4;

    // Precompute Fibonacci sphere dots once (240 points -> smooth & crisp)
    const dotCount = 220;
    const points: Array<{ x: number; y: number; z: number; warm: boolean }> = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < dotCount; i++) {
      const y = 1 - (i / (dotCount - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      points.push({
        x: Math.cos(theta) * radiusAtY,
        y,
        z: Math.sin(theta) * radiusAtY,
        warm: i % 11 === 0,
      });
    }

    const beacons = [
      { lat: 0.32, lon: 1.35, label: "APAC · India", color: "#8db9f0" },
      { lat: 0.85, lon: 0.05, label: "EMEA · London", color: "#f5b69e" },
      { lat: 0.65, lon: -1.85, label: "NA · US East", color: "#e9e8f8" },
    ];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(220, parent.clientWidth);
      const h = Math.max(220, parent.clientHeight);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      rot += 0.0045;

      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 320;
      const isDark = document.documentElement.classList.contains("dark");
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.4;

      // Obsidian / porcelain sphere shell
      const shell = ctx.createRadialGradient(
        cx - R * 0.3,
        cy - R * 0.3,
        R * 0.1,
        cx,
        cy,
        R
      );
      if (isDark) {
        shell.addColorStop(0, "rgba(38, 56, 98, 0.55)");
        shell.addColorStop(0.6, "rgba(12, 18, 34, 0.88)");
        shell.addColorStop(1, "rgba(4, 7, 15, 0.96)");
      } else {
        shell.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        shell.addColorStop(0.65, "rgba(233, 232, 248, 0.72)");
        shell.addColorStop(1, "rgba(141, 185, 240, 0.38)");
      }
      ctx.fillStyle = shell;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 1;
      ctx.strokeStyle = isDark
        ? "rgba(141, 185, 240, 0.25)"
        : "rgba(37, 99, 235, 0.25)";
      ctx.stroke();

      // Rotate sphere dots & render back-to-front
      const cosY = Math.cos(rot);
      const sinY = Math.sin(rot);
      const tilt = 0.28;
      const cosX = Math.cos(tilt);
      const sinX = Math.sin(tilt);

      for (const p of points) {
        const x1 = p.x * cosY + p.z * sinY;
        const z1 = -p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;

        if (z2 < -0.2) continue;
        const alpha = Math.max(0.12, (z2 + 1) * 0.48);
        const dotR = z2 > 0 ? 1.85 : 1.1;

        ctx.fillStyle = p.warm
          ? `rgba(245, 182, 158, ${alpha})`
          : isDark
            ? `rgba(191, 219, 254, ${alpha})`
            : `rgba(37, 99, 235, ${alpha * 0.75})`;
        ctx.beginPath();
        ctx.arc(cx + x1 * R, cy - y2 * R, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Render glowing regional RAG beacons
      for (const b of beacons) {
        const bx0 = Math.cos(b.lat) * Math.cos(b.lon);
        const by0 = Math.sin(b.lat);
        const bz0 = Math.cos(b.lat) * Math.sin(b.lon);

        const x1 = bx0 * cosY + bz0 * sinY;
        const z1 = -bx0 * sinY + bz0 * cosY;
        const y2 = by0 * cosX - z1 * sinX;
        const z2 = by0 * sinX + z1 * cosX;

        if (z2 < 0.05) continue;
        const px = cx + x1 * R;
        const py = cy - y2 * R;

        // Concentric pulse halo
        const pulse = 7 + Math.sin(rot * 12 + b.lon) * 2.5;
        ctx.strokeStyle = isDark ? "rgba(141, 185, 240, 0.55)" : "rgba(37, 99, 235, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Global workspace availability globe"
      className="h-full w-full"
    />
  );
}
