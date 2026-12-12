"use client";

import { useEffect, useState, type CSSProperties } from "react";

const FLAKE_COUNT = 20;

type FlakeStyle = CSSProperties & { "--flake-drift": string };

const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, index) => {
  const n = index + 1;
  return {
    left: ((n * 37) % 94) + 3,
    delay: -((n * 1.65) % 16),
    duration: 15 + (n % 6) * 1.7,
    size: [3, 4, 5, 3, 4, 6][n % 6] ?? 4,
    drift: ((n % 7) - 3) * 12,
    opacity: 0.32 + (n % 5) * 0.06,
  };
});

/**
 * Capa fija, sin pointer events. Arranca recién en el cliente y
 * no se monta si el usuario pide menos movimiento.
 * En mobile se ocultan los copos 13+ vía CSS.
 */
export function Snowfall() {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setAllowed(!media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  if (!allowed) return null;

  return (
    <div className="holiday-snow" aria-hidden>
      {FLAKES.map((flake, index) => {
        const style: FlakeStyle = {
          left: `${flake.left}%`,
          width: flake.size,
          height: flake.size,
          opacity: flake.opacity,
          animationDuration: `${flake.duration}s`,
          animationDelay: `${flake.delay}s`,
          "--flake-drift": `${flake.drift}px`,
        };
        return <span key={index} className="holiday-flake" style={style} />;
      })}
    </div>
  );
}
