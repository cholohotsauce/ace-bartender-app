import { useId } from "react";
import type { Band, GlassKind } from "@/lib/spec";

// The ratio glass: each measured ingredient is a band whose height matches its share of the pour.
// Shapes are drawn on a 100 × 120 grid; `top`/`bottom` is the part of the glass the liquid fills.
const SHAPES: Record<GlassKind, { outline: string; top: number; bottom: number; extra?: React.ReactNode }> = {
  rocks: {
    outline: "M10 14 L90 14 L86 104 Q85 111 78 111 L22 111 Q15 111 14 104 Z",
    top: 38,
    bottom: 99,
    extra: <rect x="31" y="44" width="38" height="32" rx="7" className="ice" />,
  },
  coupe: {
    outline: "M6 18 L94 18 Q92 58 50 64 Q8 58 6 18 Z",
    top: 26,
    bottom: 64,
    extra: (
      <>
        <line x1="50" y1="64" x2="50" y2="108" className="stem" />
        <ellipse cx="50" cy="110" rx="22" ry="4" className="foot" />
      </>
    ),
  },
  highball: {
    outline: "M24 4 L76 4 L73 108 Q72 114 66 114 L34 114 Q28 114 27 108 Z",
    top: 22,
    bottom: 104,
    extra: (
      <>
        <rect x="35" y="32" width="30" height="24" rx="6" className="ice" />
        <rect x="37" y="62" width="28" height="22" rx="6" className="ice" />
      </>
    ),
  },
  flute: {
    outline: "M36 4 L64 4 Q66 56 50 74 Q34 56 36 4 Z",
    top: 14,
    bottom: 74,
    extra: (
      <>
        <line x1="50" y1="74" x2="50" y2="108" className="stem" />
        <ellipse cx="50" cy="110" rx="16" ry="3.5" className="foot" />
      </>
    ),
  },
  wine: {
    outline: "M22 6 L78 6 Q86 54 50 70 Q14 54 22 6 Z",
    top: 30,
    bottom: 70,
    extra: (
      <>
        <line x1="50" y1="70" x2="50" y2="108" className="stem" />
        <ellipse cx="50" cy="110" rx="20" ry="4" className="foot" />
      </>
    ),
  },
};

export function Glass({ kind, bands, className }: { kind: GlassKind; bands: Band[]; className?: string }) {
  const id = useId().replace(/:/g, "");
  const shape = SHAPES[kind];
  const total = bands.reduce((a, b) => a + b.oz, 0);
  const span = shape.bottom - shape.top;

  let y = shape.top;
  const rects = total
    ? bands.map((b, i) => {
        const h = (span * b.oz) / total;
        const rect = <rect key={i} x="0" y={y} width="100" height={h + 0.5} fill={b.color} />;
        y += h;
        return rect;
      })
    : [<rect key="empty" x="0" y={shape.top} width="100" height={span} fill="#e9e4d6" opacity="0.35" />];

  return (
    <svg viewBox="0 0 100 120" className={`glass ${className ?? ""}`} aria-hidden="true">
      <defs>
        <clipPath id={`c${id}`}>
          <path d={shape.outline} />
        </clipPath>
        <linearGradient id={`s${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".3" />
          <stop offset=".22" stopColor="#fff" stopOpacity="0" />
          <stop offset=".82" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity=".2" />
        </linearGradient>
      </defs>
      <path d={shape.outline} className="bowl" />
      <g clipPath={`url(#c${id})`}>
        {rects}
        <rect x="0" y="0" width="100" height="120" fill={`url(#s${id})`} />
      </g>
      {shape.extra}
      <path d={shape.outline} className="rim" />
    </svg>
  );
}
