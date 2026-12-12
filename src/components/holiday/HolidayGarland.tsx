const BULB_COLORS = [
  "#f0c56a",
  "#3cba8b",
  "#e06b78",
  "#f7e7c3",
  "#d4a24e",
  "#2f9d74",
] as const;

const BULBS = Array.from({ length: 28 }, (_, index) => ({
  color: BULB_COLORS[index % BULB_COLORS.length],
  delay: `${((index * 0.23) % 2.6).toFixed(2)}s`,
}));

/** Hilo fino de luces sobre el borde superior. No suma alto al header. */
export function HolidayGarland() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-3.5" aria-hidden>
      <div className="holiday-wire absolute inset-x-3 top-[7px] h-px" />
      <div className="absolute inset-x-2 top-1 flex items-center justify-between">
        {BULBS.map((bulb, index) => (
          <span
            key={index}
            className="holiday-bulb size-[5px] rounded-full sm:size-[6px]"
            style={{
              backgroundColor: bulb.color,
              color: bulb.color,
              animationDelay: bulb.delay,
            }}
          />
        ))}
      </div>
    </div>
  );
}
