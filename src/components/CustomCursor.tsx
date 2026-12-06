"use client";

import { useEffect, useRef, useState } from "react";
import type { AppUser } from "@/lib/types";

interface CustomCursorProps {
  variant: "cover" | AppUser;
  enabled?: boolean;
}

const PALETTE: Record<
  "cover" | AppUser,
  { start: string; end: string; ring: string; glow: string }
> = {
  cover: {
    start: "#FB7185",
    end: "#8B5CF6",
    ring: "rgba(139, 92, 246, 0.35)",
    glow: "rgba(251, 113, 133, 0.28)",
  },
  user1: {
    start: "#38BDF8",
    end: "#20C997",
    ring: "rgba(56, 189, 248, 0.42)",
    glow: "rgba(32, 201, 151, 0.32)",
  },
  user2: {
    start: "#E879F9",
    end: "#845EF7",
    ring: "rgba(232, 121, 249, 0.42)",
    glow: "rgba(132, 94, 247, 0.32)",
  },
};

export function CustomCursor({ variant, enabled = true }: CustomCursorProps) {
  const [active, setActive] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);
  const [ripplePos, setRipplePos] = useState({ x: -100, y: -100 });

  const pointerRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);
  const targetPos = useRef({ x: -100, y: -100 });
  const auraPos = useRef({ x: -100, y: -100 });
  const visibleRef = useRef(false);
  const hoveringRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      setActive(false);
      visibleRef.current = false;
      setVisible(false);
      document.documentElement.classList.remove("custom-cursor-active");
      return;
    }

    const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      const shouldEnable = fineQuery.matches && !motionQuery.matches;
      setActive(shouldEnable);
      document.documentElement.classList.toggle(
        "custom-cursor-active",
        shouldEnable
      );
    };

    sync();
    fineQuery.addEventListener("change", sync);
    motionQuery.addEventListener("change", sync);

    return () => {
      fineQuery.removeEventListener("change", sync);
      motionQuery.removeEventListener("change", sync);
      document.documentElement.classList.remove("custom-cursor-active");
    };
  }, [enabled]);

  useEffect(() => {
    if (!active) return;

    let rafId = 0;

    const tickAura = () => {
      const dx = targetPos.current.x - auraPos.current.x;
      const dy = targetPos.current.y - auraPos.current.y;

      auraPos.current.x += dx * 0.24;
      auraPos.current.y += dy * 0.24;

      if (auraRef.current) {
        auraRef.current.style.transform = `translate3d(${auraPos.current.x}px, ${auraPos.current.y}px, 0)`;
      }

      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        rafId = window.requestAnimationFrame(tickAura);
      } else {
        auraPos.current.x = targetPos.current.x;
        auraPos.current.y = targetPos.current.y;
        if (auraRef.current) {
          auraRef.current.style.transform = `translate3d(${targetPos.current.x}px, ${targetPos.current.y}px, 0)`;
        }
        rafId = 0;
      }
    };

    const scheduleAura = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tickAura);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const x = e.clientX;
      const y = e.clientY;
      targetPos.current.x = x;
      targetPos.current.y = y;

      // Update arrow pointer synchronously in event handler to avoid 1-frame rAF lag
      if (pointerRef.current) {
        pointerRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }

      if (!visibleRef.current) {
        visibleRef.current = true;
        auraPos.current.x = x;
        auraPos.current.y = y;
        if (auraRef.current) {
          auraRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
        setVisible(true);
      } else {
        scheduleAura();
      }

      const targetEl = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        targetEl?.closest?.(
          'a, button, input, textarea, select, [role="button"]'
        )
      );
      if (isInteractive !== hoveringRef.current) {
        hoveringRef.current = isInteractive;
        setHovering(isInteractive);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      setRipplePos({ x: e.clientX, y: e.clientY });
      setRippleKey((k) => k + 1);
    };

    const onLeave = () => {
      visibleRef.current = false;
      setVisible(false);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [active]);

  if (!active) return null;

  const colors = PALETTE[variant];
  const gradId = `orbit-cursor-${variant}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden transition-opacity duration-100"
      style={{ opacity: visible ? 1 : 0 }}
    >
      {/* Click ripple burst */}
      {rippleKey > 0 && (
        <span
          key={rippleKey}
          className="cursor-ripple fixed -ml-4 -mt-4 h-8 w-8 rounded-full border-2"
          style={{
            left: ripplePos.x,
            top: ripplePos.y,
            borderColor: colors.start,
          }}
        />
      )}

      {/* Soft lagging aura ring */}
      <div
        ref={auraRef}
        className="fixed left-0 top-0 will-change-transform"
      >
        <div
          className="-ml-4 -mt-4 rounded-full border transition-all duration-150"
          style={{
            width: hovering ? 40 : 28,
            height: hovering ? 40 : 28,
            marginLeft: hovering ? -20 : -14,
            marginTop: hovering ? -20 : -14,
            borderColor: colors.ring,
            backgroundColor: hovering ? colors.glow : "transparent",
          }}
        />
      </div>

      {/* Crisp colored SVG arrow pointer */}
      <div
        ref={pointerRef}
        className="fixed left-0 top-0 will-change-transform"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          className="drop-shadow-sm transition-transform duration-100"
          style={{
            transform: hovering ? "scale(1.12)" : "scale(1)",
          }}
        >
          <defs>
            <linearGradient id={gradId} x1="2" y1="2" x2="20" y2="20">
              <stop offset="0%" stopColor={colors.start} />
              <stop offset="100%" stopColor={colors.end} />
            </linearGradient>
          </defs>
          <path
            d="M4.2 2.8L19.4 10.6C20.3 11.1 20.1 12.4 19.1 12.7L12.7 14.3L9.8 20.2C9.3 21.1 8 20.9 7.8 19.9L3.2 4C3 3.2 3.5 2.4 4.2 2.8Z"
            fill={`url(#${gradId})`}
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
