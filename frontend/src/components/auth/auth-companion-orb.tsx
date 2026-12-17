"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export type CompanionMood =
  | "idle"
  | "typing"
  | "thinking"
  | "secret"
  | "peek"
  | "loading"
  | "error"
  | "verified";

interface AuthCompanionOrbProps {
  mood?: CompanionMood;
  /** Normalized horizontal look direction from -1 (left) to +1 (right) */
  lookX?: number;
  /** Visual scale preset (sm for chat headers/bubbles, md for auth, lg for chat hero) */
  size?: "sm" | "md" | "lg";
}

const THINKING_EXPRESSIONS = [
  { gazeX: 3.4, gazeY: -2.2, leftY: 1, rightY: 0.72, tilt: 4 },
  { gazeX: 0, gazeY: -1.6, leftY: 0.42, rightY: 0.42, tilt: -2 },
  { gazeX: -3.4, gazeY: -2.2, leftY: 0.72, rightY: 1, tilt: -4 },
  { gazeX: 2.0, gazeY: -0.6, leftY: 1.06, rightY: 1.06, tilt: 2 },
] as const;

const SIZE_CLASSES = {
  sm: {
    container: "h-9 w-9",
    sphere: "h-8 w-8",
    gap: "gap-1.5",
    eye: "h-2 w-1",
    highlight: "top-1 left-1.5 h-2 w-3.5",
    rim: "right-1 bottom-0.5 h-1.5 w-4",
    gazeScale: 0.55,
  },
  md: {
    container: "h-20 w-20",
    sphere: "h-14 w-14",
    gap: "gap-2.5",
    eye: "h-3.5 w-1.5",
    highlight: "top-1.5 left-2.5 h-3.5 w-6",
    rim: "right-2 bottom-1 h-2 w-7",
    gazeScale: 1,
  },
  lg: {
    container: "h-24 w-24",
    sphere: "h-16 w-16",
    gap: "gap-3",
    eye: "h-4 w-[7px]",
    highlight: "top-2 left-3 h-4 w-7",
    rim: "right-2.5 bottom-1.5 h-2.5 w-8",
    gazeScale: 1.15,
  },
} as const;

/**
 * Interactive floating Crystal Core Companion shared across Auth screens & AI Chat.
 * Reacts smoothly to typing eye tracking, cycling thinking expressions while answers
 * generate, privacy modes, verification states, and errors.
 */
export function AuthCompanionOrb({
  mood = "idle",
  lookX = 0,
  size = "md",
}: AuthCompanionOrbProps) {
  const [blinking, setBlinking] = useState(false);
  const [thinkingIdx, setThinkingIdx] = useState(0);

  useEffect(() => {
    if (mood === "secret" || mood === "loading" || mood === "thinking") return;
    let blinkResetId: ReturnType<typeof setTimeout> | undefined;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      timeoutId = setTimeout(() => {
        setBlinking(true);
        blinkResetId = setTimeout(() => setBlinking(false), 150);
        scheduleBlink();
      }, 3600);
    };

    scheduleBlink();
    return () => {
      clearTimeout(timeoutId);
      if (blinkResetId) clearTimeout(blinkResetId);
    };
  }, [mood]);

  useEffect(() => {
    if (mood !== "thinking") return;
    const intervalId = setInterval(() => {
      setThinkingIdx((prev) => (prev + 1) % THINKING_EXPRESSIONS.length);
    }, 1250);
    return () => clearInterval(intervalId);
  }, [mood]);

  const dims = SIZE_CLASSES[size];
  const clampedLookX = Math.max(-1, Math.min(1, lookX));
  const activeThinking = mood === "thinking" ? THINKING_EXPRESSIONS[thinkingIdx] : null;

  const gazeX =
    mood === "secret" || mood === "loading"
      ? 0
      : (activeThinking ? activeThinking.gazeX : clampedLookX * 4.5) * dims.gazeScale;
  const gazeY =
    (activeThinking
      ? activeThinking.gazeY
      : mood === "typing"
        ? 2.5
        : mood === "peek"
          ? 1.5
          : 0) * dims.gazeScale;

  const leftEyeScaleY = activeThinking
    ? activeThinking.leftY
    : mood === "secret" || mood === "peek"
      ? 0.22
      : blinking
        ? 0.15
        : 1;
  const rightEyeScaleY = activeThinking
    ? activeThinking.rightY
    : mood === "secret"
      ? 0.22
      : blinking
        ? 0.15
        : 1;
  const sphereRotate = activeThinking
    ? activeThinking.tilt
    : mood === "secret"
      ? -4
      : clampedLookX * 5;

  return (
    <div
      data-testid="auth-companion-orb"
      data-mood={mood}
      className={`relative flex shrink-0 items-center justify-center select-none ${size === "sm" ? "" : "mx-auto"} ${dims.container}`}
    >
      {/* Ambient Breathing Glow Halo */}
      <motion.div
        animate={{
          scale: mood === "loading" ? [1, 1.24, 1] : [1, 1.1, 1],
          opacity: mood === "error" ? 0.75 : [0.45, 0.7, 0.45],
        }}
        transition={{
          duration: mood === "loading" || mood === "thinking" ? 1.5 : 3.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute inset-0 rounded-full blur-xl"
        style={{
          background:
            mood === "error"
              ? "radial-gradient(circle, rgba(245,182,158,0.85) 0%, rgba(239,68,68,0.35) 70%, transparent 100%)"
              : mood === "verified"
                ? "radial-gradient(circle, rgba(16,185,129,0.75) 0%, rgba(52,211,153,0.4) 65%, transparent 100%)"
                : mood === "secret"
                  ? "radial-gradient(circle, rgba(245,182,158,0.65) 0%, rgba(141,185,240,0.45) 70%, transparent 100%)"
                  : "radial-gradient(circle, rgba(141,185,240,0.7) 0%, rgba(233,232,248,0.55) 55%, rgba(245,182,158,0.4) 100%)",
        }}
      />

      {/* Orbiting Optical Ring during auth verification only */}
      {mood === "loading" ? (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
          className="pointer-events-none absolute inset-0.5 rounded-full border-2 border-transparent border-t-[#8db9f0] border-r-[#f5b69e]"
        />
      ) : null}

      {/* Floating Glass Core Sphere */}
      <motion.div
        animate={
          mood === "error"
            ? { x: [0, -6, 6, -4, 4, 0], y: 0 }
            : {
                y: mood === "loading" || mood === "thinking" ? [0, -2.5, 0] : [0, -5, 0],
                scale: mood === "loading" ? [1, 1.04, 1] : 1,
                rotate: sphereRotate,
              }
        }
        transition={
          mood === "error"
            ? { duration: 0.45, ease: "easeInOut" }
            : {
                y: {
                  duration: mood === "thinking" ? 1.8 : 3.4,
                  repeat: Infinity,
                  ease: "easeInOut",
                },
                scale: { duration: 1.1, repeat: Infinity, ease: "easeInOut" },
                rotate: { type: "spring", stiffness: 220, damping: 20 },
              }
        }
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/60 shadow-[0_12px_28px_-6px_rgba(37,99,235,0.45),inset_0_2px_6px_rgba(255,255,255,0.75)] ${dims.sphere}`}
        style={{
          background:
            mood === "error"
              ? "radial-gradient(circle at 32% 28%, #fde2d8 0%, #f5b69e 35%, #d96b4d 85%, #8b2e1a 100%)"
              : mood === "verified"
                ? "radial-gradient(circle at 32% 28%, #ecfdf5 0%, #6ee7b7 32%, #10b981 74%, #065f46 100%)"
                : "radial-gradient(circle at 32% 28%, #eef6ff 0%, #8db9f0 32%, #597de2 70%, #3748a6 100%)",
        }}
      >
        {/* Top-left Glossy Softbox Highlight */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -rotate-25 rounded-full bg-white/60 blur-[1px] ${dims.highlight}`}
        />

        {/* Expressive Minimal Eyes */}
        <motion.div
          animate={{ x: gazeX, y: gazeY }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className={`relative z-10 flex items-center ${dims.gap}`}
        >
          {/* Left Eye */}
          <motion.span
            animate={{
              scaleY: leftEyeScaleY,
              scaleX: mood === "secret" || mood === "peek" ? 1.2 : 1,
              rotate: mood === "secret" ? 8 : 0,
            }}
            transition={{ duration: 0.22 }}
            className={`block rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] ${dims.eye}`}
          />

          {/* Right Eye */}
          <motion.span
            animate={{
              scaleY: rightEyeScaleY,
              scaleX: mood === "secret" ? 1.2 : mood === "peek" ? 1.15 : 1,
              rotate: mood === "secret" ? -8 : 0,
            }}
            transition={{ duration: 0.22 }}
            className={`block rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] ${dims.eye}`}
          />
        </motion.div>

        {/* Bottom Warm Rim Bounce */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full bg-[#f5b69e]/50 blur-[2px] ${dims.rim}`}
        />
      </motion.div>
    </div>
  );
}

/** Compact pulsing mini orb spinner displayed inside Auth submit buttons while loading */
export function AuthMiniOrb() {
  return (
    <motion.span
      animate={{ scale: [1, 1.18, 1], rotate: [0, 180, 360] }}
      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
      aria-hidden="true"
      className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full shadow-[0_0_10px_rgba(141,185,240,0.8)]"
      style={{
        background:
          "radial-gradient(circle at 35% 30%, #ffffff 0%, #8db9f0 42%, #6366f1 80%, #f5b69e 100%)",
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
    </motion.span>
  );
}
