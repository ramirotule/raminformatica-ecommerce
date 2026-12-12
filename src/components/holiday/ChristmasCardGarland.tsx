const HOLLY =
  "M0 7.2C3.4 5.2 5.6 2.1 7 0C7.1 3 8.8 4.5 12.2 3.6C9.6 5.7 9.8 7.6 13 9.1C8.8 9.3 6.2 10.8 5.1 14C3.4 10.1 1.2 9 0 7.2Z";

type Leaf = {
  x: number;
  y: number;
  rotate: number;
  fill: string;
  scale?: number;
};

/**
 * Rama abierta. El borde de la tarjeta cae cerca de y=22 y x=132
 * cuando el SVG se desplaza -top-3 -right-3: las hojas de arriba y
 * de la derecha quedan afuera, la estrella cuelga hacia adentro.
 */
const LEAVES: Leaf[] = [
  { x: 8, y: 4, rotate: -36, fill: "#166534" },
  { x: 34, y: 1, rotate: -14, fill: "#15803d", scale: 0.92 },
  { x: 62, y: 0, rotate: 6, fill: "#166534" },
  { x: 90, y: 3, rotate: 24, fill: "#15803d", scale: 0.9 },
  { x: 118, y: 10, rotate: 52, fill: "#166534", scale: 0.88 },
  { x: 132, y: 36, rotate: 84, fill: "#15803d" },
  { x: 128, y: 62, rotate: 112, fill: "#166534", scale: 0.86 },
];

const BERRIES: [number, number][][] = [
  [
    [28, 14],
    [33.4, 11.2],
    [31.2, 17.6],
  ],
  [
    [78, 12],
    [83.2, 15.4],
  ],
  [
    [136, 30],
    [141.2, 34.2],
    [134.4, 35.6],
  ],
];

const STAR =
  "M112 58.2L114.2 64.2L120.4 64.4L115.6 68.2L117.2 74.2L112 70.6L106.8 74.2L108.4 68.2L103.6 64.4L109.8 64.2Z";

const FRAME = {
  compact:
    "pointer-events-none absolute -top-2.5 -right-2.5 z-20 block h-[70px] w-[98px]",
  card: "pointer-events-none absolute -top-3 -right-3 z-20 block h-[90px] w-[124px]",
  gallery:
    "pointer-events-none absolute -top-3.5 -right-3.5 z-20 block h-[108px] w-[148px]",
} as const;

/** Guirnalda abierta que se apoya sobre la esquina, no dentro de la tarjeta. */
export function ChristmasCardGarland({
  size = "card",
}: {
  size?: keyof typeof FRAME;
}) {
  return (
    <span aria-hidden className={FRAME[size]}>
      <svg viewBox="0 0 156 112" className="h-full w-full overflow-visible" fill="none">
        <path
          d="M2 20C28 12 62 8 96 11C118 13 134 18 142 30C148 42 147 62 144 82"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M4 18.2C30 11 64 8.5 96 12"
          stroke="#1f3a2e"
          strokeWidth="0.8"
          strokeLinecap="round"
        />
        {LEAVES.map((leaf) => (
          <g
            key={`${leaf.x}-${leaf.y}`}
            transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rotate}) scale(${leaf.scale ?? 1})`}
          >
            <path
              d={HOLLY}
              fill={leaf.fill}
              stroke="#1e293b"
              strokeWidth="1.1"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path d="M1.4 7.2H9.4" stroke="#14532d" strokeWidth="0.65" strokeLinecap="round" />
          </g>
        ))}
        {BERRIES.flat().map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="2.55" fill="#dc2626" stroke="#1e293b" strokeWidth="0.85" />
            <circle cx={x - 0.7} cy={y - 0.8} r="0.65" fill="#fecaca" />
          </g>
        ))}
        <path d="M136 24V46" stroke="#1e293b" strokeWidth="0.7" strokeLinecap="round" />
        <circle cx="136" cy="23.2" r="1.15" fill="#eab308" stroke="#1e293b" strokeWidth="0.55" />
        <path d={STAR} fill="#facc15" stroke="#1e293b" strokeWidth="0.9" strokeLinejoin="round" />
        <circle cx="110.2" cy="62.2" r="0.7" fill="#fff7c2" />
        <circle cx="121" cy="54" r="0.5" fill="#fef9c3" />
        <circle cx="104" cy="68" r="0.45" fill="#fde68a" />
      </svg>
    </span>
  );
}
