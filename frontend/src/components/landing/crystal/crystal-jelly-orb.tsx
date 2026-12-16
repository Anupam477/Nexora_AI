"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";
import {
  type OrbPhysicsState,
  renderCrystalOrbFrame,
} from "@/components/landing/crystal/orb-renderer";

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

/**
 * Interactive Optical Crystal Jelly Orb featuring 4 bevelled glass plates,
 * diagonal crystal ribbon, iridescent liquid-crystal core, spring bounce, and 3D drag.
 */
export function CrystalJellyOrb({ className }: { className?: string }) {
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

    const state: OrbPhysicsState = {
      rotX: 0.36,
      rotY: -0.68,
      velX: 0,
      velY: 0.004,
      squash: 0,
      squashVel: 0,
      bounceY: 0,
      bounceVel: 0,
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
      const { activeRx, activeRy } = renderCrystalOrbFrame(
        ctx,
        state,
        cw,
        ch,
        time,
        darkRef.current
      );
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
      className={cn(
        "relative mx-auto h-[340px] w-full max-w-[480px] cursor-grab touch-none select-none active:cursor-grabbing sm:h-[420px] lg:h-[440px]",
        className
      )}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
