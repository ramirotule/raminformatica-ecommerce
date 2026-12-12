/** Gorrito chico apoyado en la cima de la R del logo. */
export function SantaHat() {
  return (
    <span aria-hidden className="holiday-santa pointer-events-none absolute z-10 block">
      <svg viewBox="0 0 36 32" className="block h-auto w-full" fill="none">
        <path
          d="M6.2 24.2c.6-7.4 4.6-13.4 10.6-15.2 1.1 3.5 3.7 4.7 6.5 3.5 1.8-4.8 7.6-5.3 9.4-2-2.3 1.5-3.5 3.2-3.2 5.3 1.9 1.3 2.7 3.6 1.5 6.3-6.4 1.5-16.6 2.3-24.8 2.1z"
          fill="#d23d4a"
        />
        <path
          d="M9.2 23.4c1.3-5.5 4.6-9.8 9-11.2"
          stroke="#f6c3c6"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <ellipse cx="16.2" cy="26.1" rx="11" ry="3.35" fill="#f3eee6" />
        <ellipse cx="16.2" cy="25.15" rx="11" ry="2.35" fill="#fffdf8" />
        <circle cx="29.4" cy="9.1" r="4" fill="#fffdf8" />
        <circle cx="28" cy="7.7" r="1.15" fill="#ffffff" />
      </svg>
    </span>
  );
}
