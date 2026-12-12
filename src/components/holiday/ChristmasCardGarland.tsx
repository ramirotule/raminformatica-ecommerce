const HOLLY =
  "M0 7.2C3.4 5.2 5.6 2.1 7 0C7.1 3 8.8 4.5 12.2 3.6C9.6 5.7 9.8 7.6 13 9.1C8.8 9.3 6.2 10.8 5.1 14C3.4 10.1 1.2 9 0 7.2Z";

type Leaf = {
  x: number;
  y: number;
  rotate: number;
  fill: string;
  scale?: number;
};

const LEAVES: Leaf[] = [
  { x: 10, y: 20, rotate: -48, fill: "#166534" },
  { x: 26, y: 12, rotate: -18, fill: "#15803d", scale: 0.92 },
  { x: 44, y: 9, rotate: 8, fill: "#166534" },
  { x: 62, y: 12, rotate: 36, fill: "#15803d", scale: 0.9 },
  { x: 76, y: 26, rotate: 78, fill: "#166534" },
  { x: 78, y: 46, rotate: 108, fill: "#15803d", scale: 0.88 },
  { x: 72, y: 66, rotate: 142, fill: "#166534", scale: 0.82 },
];

const BERRIES: [number, number][][] = [
  [
    [36, 20],
    [41.2, 17.2],
    [39.4, 23.2],
  ],
  [
    [70, 34],
    [75.2, 36.6],
  ],
  [
    [74.5, 56],
    [79.2, 59.4],
    [72.6, 61.2],
  ],
];

const STAR =
  "M46 44.8L47.8 49.6L52.8 49.8L48.9 52.9L50.2 57.8L46 55L41.8 57.8L43.1 52.9L39.2 49.8L44.2 49.6Z";

/** Guirnalda de acebo en la esquina superior derecha de la tarjeta. */
export function ChristmasCardGarland({ compact = false }: { compact?: boolean }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-0 right-0 z-10 block ${
        compact ? "size-14" : "size-[68px] sm:size-[84px]"
      }`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" fill="none">
        <path
          d="M6 28C20 16 38 9 56 11C70 12.5 80 18 85 30C89 42 87 58 81 72C77 82 70 92 60 97"
          stroke="#1e293b"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M8 26.5C22 15.5 40 10 56 12.2"
          stroke="#1f3a2e"
          strokeWidth="0.85"
          strokeLinecap="round"
        />
        <path
          d="M52 13C56 22 62 27 56 36"
          stroke="#1e293b"
          strokeWidth="1.15"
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
              strokeWidth="1.15"
              strokeLinejoin="round"
              strokeLinecap="round"
              paintOrder="stroke fill"
            />
            <path
              d="M1.4 7.2H9.6"
              stroke="#14532d"
              strokeWidth="0.7"
              strokeLinecap="round"
            />
          </g>
        ))}
        {BERRIES.flat().map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle
              cx={x}
              cy={y}
              r="2.65"
              fill="#dc2626"
              stroke="#1e293b"
              strokeWidth="0.9"
              paintOrder="stroke fill"
            />
            <circle cx={x - 0.75} cy={y - 0.85} r="0.7" fill="#fecaca" />
          </g>
        ))}
        <path
          d="M58 20V38"
          stroke="#1e293b"
          strokeWidth="0.75"
          strokeLinecap="round"
        />
        <circle cx="58" cy="19.2" r="1.15" fill="#eab308" stroke="#1e293b" strokeWidth="0.6" />
        <path
          d={STAR}
          fill="#facc15"
          stroke="#1e293b"
          strokeWidth="0.95"
          strokeLinejoin="round"
          paintOrder="stroke fill"
        />
        <circle cx="44.6" cy="48.2" r="0.7" fill="#fff7c2" />
        <circle cx="55.5" cy="41.5" r="0.55" fill="#fef9c3" />
        <circle cx="37.5" cy="46" r="0.45" fill="#fde68a" />
      </svg>
    </span>
  );
}
