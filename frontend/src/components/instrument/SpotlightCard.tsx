"use client";

import { useCallback, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Hairline panel with a pointer-following radial highlight.
 *
 * The glow position is written straight to CSS custom properties on the
 * wrapper instead of React state: moving the pointer must never re-render the
 * (often chart-heavy) children.
 */
export function SpotlightCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    node.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
  }, []);

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      className={cn("panel group relative overflow-hidden", className)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 [background:radial-gradient(320px_circle_at_var(--spot-x,50%)_var(--spot-y,0%),rgba(76,141,255,0.10),transparent_70%)] group-hover:opacity-100"
      />
      <div className="relative">{children}</div>
    </div>
  );
}
