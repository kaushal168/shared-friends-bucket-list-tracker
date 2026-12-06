"use client";

import { useEffect, useRef } from "react";

export type SeasonPreset =
  | "auto"
  | "snow"
  | "petals"
  | "fireflies"
  | "rain"
  | "leaves"
  | "off";

export type ResolvedSeason = Exclude<SeasonPreset, "auto" | "off">;

export function resolveSeason(
  preset: SeasonPreset,
  date = new Date()
): ResolvedSeason | "off" {
  if (preset !== "auto") return preset;
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  if (month === 11 || month <= 1) return "snow";
  if (month >= 2 && month <= 4) return "petals";
  if (month >= 5 && month <= 7) return "fireflies";
  return "leaves";
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  spin: number;
  angle: number;
  color: string;
}

const SEASON_COLORS: Record<ResolvedSeason, string[]> = {
  snow: ["#FFFFFF", "#E0F2FE", "#F5F3FF"],
  petals: ["#FDA4AF", "#F9A8D4", "#FBCFE8", "#FECDD3"],
  fireflies: ["#FDE047", "#34D399", "#FBBF24"],
  rain: ["#7DD3FC", "#A5B4FC", "#BAE6FD"],
  leaves: ["#FB7185", "#F59E0B", "#F97316", "#FBBF24"],
};

function createParticle(
  season: ResolvedSeason,
  width: number,
  height: number,
  randomY = false
): Particle {
  const palette = SEASON_COLORS[season];
  const color = palette[Math.floor(Math.random() * palette.length)];

  if (season === "fireflies") {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 16,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -(0.25 + Math.random() * 0.45),
      size: 2 + Math.random() * 2.6,
      alpha: 0.35 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      spin: 0,
      angle: 0,
      color,
    };
  }

  if (season === "rain") {
    return {
      x: Math.random() * (width + 120) - 60,
      y: randomY ? Math.random() * height : -24,
      vx: 1.1 + Math.random() * 0.6,
      vy: 5.5 + Math.random() * 3.5,
      size: 9 + Math.random() * 9,
      alpha: 0.22 + Math.random() * 0.28,
      phase: 0,
      spin: 0,
      angle: 0,
      color,
    };
  }

  const baseSize =
    season === "snow" ? 1.6 + Math.random() * 3 : 4 + Math.random() * 4.5;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -16,
    vx: (Math.random() - 0.5) * 0.45,
    vy:
      season === "snow"
        ? 0.45 + Math.random() * 0.85
        : 0.7 + Math.random() * 0.9,
    size: baseSize,
    alpha: season === "snow" ? 0.45 + Math.random() * 0.45 : 0.4 + Math.random() * 0.35,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.03,
    angle: Math.random() * Math.PI * 2,
    color,
  };
}

interface SeasonalParticlesProps {
  preset: SeasonPreset;
}

export function SeasonalParticles({ preset }: SeasonalParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const resolved = resolveSeason(preset);
    if (resolved === "off") return;

    // Respect OS reduced-motion on automatic defaults, but honor explicit manual preset picks
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preset === "auto" && motionQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const isMobile = width < 640;
    const targetCount =
      resolved === "fireflies"
        ? isMobile
          ? 16
          : 28
        : resolved === "rain"
          ? isMobile
            ? 24
            : 40
          : isMobile
            ? 22
            : 44;

    const particles: Particle[] = Array.from({ length: targetCount }, () =>
      createParticle(resolved, width, height, true)
    );

    let rafId = 0;
    let paused = document.hidden;
    let tickCount = 0;

    const draw = () => {
      if (!paused) {
        tickCount += 1;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.phase += 0.02;
          p.angle += p.spin;

          if (resolved === "rain") {
            p.x += p.vx;
            p.y += p.vy;
            ctx.globalAlpha = p.alpha;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + 2.5, p.y + p.size);
            ctx.stroke();
            if (p.y > height + 20) {
              particles[i] = createParticle(resolved, width, height, false);
            }
            continue;
          }

          if (resolved === "fireflies") {
            p.x += p.vx + Math.sin(p.phase) * 0.35;
            p.y += p.vy;
            const pulse = 0.55 + 0.45 * Math.sin(tickCount * 0.04 + p.phase);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha * pulse * 0.22;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = p.alpha * pulse;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            if (p.y < -20) {
              particles[i] = createParticle(resolved, width, height, false);
            }
            continue;
          }

          p.x += p.vx + Math.sin(p.phase) * 0.4;
          p.y += p.vy;

          ctx.fillStyle = p.color;

          if (resolved === "snow") {
            ctx.globalAlpha = p.alpha * 0.25;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 1.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = p.alpha;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          if (p.y > height + 20 || p.x < -40 || p.x > width + 40) {
            particles[i] = createParticle(resolved, width, height, false);
          }
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      paused = document.hidden;
    };

    rafId = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [preset]);

  if (resolveSeason(preset) === "off") return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5]"
    />
  );
}
