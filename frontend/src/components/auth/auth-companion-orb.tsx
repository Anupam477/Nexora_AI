"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export type CompanionMood =
  | "idle"
  | "typing"
  | "secret"
  | "peek"
  | "loading"
  | "error"
  | "verified";

interface AuthCompanionOrbProps {
  mood?: CompanionMood;
  /** Normalized horizontal look direction from -1 (left) to +1 (right) */
  lookX?: number;
}

/**
 * Interactive floating Crystal Core Companion for Nexora AI Auth screens.
 * Reacts smoothly to email typing, hidden password privacy mode, peek toggle,
 * login verification pulse, and validation errors.
 */
export function AuthCompanionOrb({
  mood = "idle",
  lookX = 0,
}: AuthCompanionOrbProps) {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (mood === "secret" || mood === "loading") return;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      timeoutId = setTimeout(() => {
        setBlinking(true);
        setTimeout(() => setBlinking(false), 150);
        scheduleBlink();
      }, 3600);
    };

    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, [mood]);

  const clampedLookX = Math.max(-1, Math.min(1, lookX));
  const gazeX = mood === "secret" || mood === "loading" ? 0 : clampedLookX * 4.5;
  const gazeY = mood === "typing" ? 2.5 : mood === "peek" ? 1.5 : 0;

  return (
    <div
      data-testid="auth-companion-orb"
      data-mood={mood}
      className="relative mx-auto flex h-20 w-20 items-center justify-center select-none"
    >
      {/* Ambient Breathing Glow Halo */}
      <motion.div
        animate={{
          scale: mood === "loading" ? [1, 1.24, 1] : [1, 1.1, 1],
          opacity: mood === "error" ? 0.75 : [0.45, 0.7, 0.45],
        }}
        transition={{
          duration: mood === "loading" ? 1.2 : 3.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute inset-0 rounded-full blur-xl"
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

      {/* Orbiting Optical Ring during active authentication */}
      {mood === "loading" ? (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0.5 rounded-full border-2 border-transparent border-t-[#8db9f0] border-r-[#f5b69e]"
        />
      ) : null}

      {/* Floating Glass Core Sphere */}
      <motion.div
        animate={
          mood === "error"
            ? { x: [0, -6, 6, -4, 4, 0], y: 0 }
            : {
                y: mood === "loading" ? [0, -2, 0] : [0, -5, 0],
                scale: mood === "loading" ? [1, 1.04, 1] : 1,
                rotate: mood === "secret" ? -4 : clampedLookX * 5,
              }
        }
        transition={
          mood === "error"
            ? { duration: 0.45, ease: "easeInOut" }
            : {
                y: { duration: 3.4, repeat: Infinity, ease: "easeInOut" },
                scale: { duration: 1.1, repeat: Infinity, ease: "easeInOut" },
                rotate: { type: "spring", stiffness: 220, damping: 20 },
              }
        }
        className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-white/60 shadow-[0_12px_28px_-6px_rgba(37,99,235,0.45),inset_0_2px_6px_rgba(255,255,255,0.75)]"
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
          className="pointer-events-none absolute top-1.5 left-2.5 h-3.5 w-6 -rotate-25 rounded-full bg-white/60 blur-[1px]"
        />

        {/* Expressive Minimal Eyes */}
        <motion.div
          animate={{ x: gazeX, y: gazeY }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="relative z-10 flex items-center gap-2.5"
        >
          {/* Left Eye */}
          <motion.span
            animate={{
              scaleY:
                mood === "secret" || mood === "peek"
                  ? 0.22
                  : blinking
                    ? 0.15
                    : 1,
              scaleX: mood === "secret" || mood === "peek" ? 1.2 : 1,
              rotate: mood === "secret" ? 8 : 0,
            }}
            transition={{ duration: 0.14 }}
            className="block h-3.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
          />

          {/* Right Eye */}
          <motion.span
            animate={{
              scaleY: mood === "secret" ? 0.22 : blinking ? 0.15 : 1,
              scaleX: mood === "secret" ? 1.2 : mood === "peek" ? 1.15 : 1,
              rotate: mood === "secret" ? -8 : 0,
            }}
            transition={{ duration: 0.14 }}
            className="block h-3.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
          />
        </motion.div>

        {/* Bottom Warm Rim Bounce */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 bottom-1 h-2 w-7 rounded-full bg-[#f5b69e]/50 blur-[2px]"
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
