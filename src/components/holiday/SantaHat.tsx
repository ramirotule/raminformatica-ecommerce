/** Gorrito chico apoyado en la cima de la R. El borde oscuro lo separa del header claro y del oscuro. */
export function SantaHat() {
  return (
    <span aria-hidden className="holiday-santa pointer-events-none absolute z-10 block">
      <svg viewBox="0 0 42 38" className="block h-auto w-full overflow-visible" fill="none">
        <path
          d="M7.6 28.4c.7-8.2 5.2-14.8 12-16.6 1.2 3.9 4.1 5.2 7.2 3.8 2-5.4 8.4-5.9 10.5-2.2-2.6 1.7-3.9 3.6-3.6 6 2.1 1.5 3 4 1.6 7-7.2 1.7-18.6 2.6-27.7 2z"
          fill="#d23d4a"
          stroke="#1e293b"
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d="M11 27.2c1.5-6.1 5.2-10.8 10.2-12.3"
          stroke="#f8c4c8"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <ellipse
          cx="18.4"
          cy="31.2"
          rx="12.4"
          ry="4.05"
          fill="#cbd5e1"
          stroke="#1e293b"
          strokeWidth="2.2"
        />
        <ellipse
          cx="18.4"
          cy="29.7"
          rx="12.4"
          ry="3.15"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="2.2"
        />
        <ellipse cx="18.4" cy="30.7" rx="8.6" ry="1.35" fill="#cbd5e1" />
        <circle cx="33.8" cy="11.5" r="4.55" fill="#cbd5e1" />
        <circle
          cx="33.2"
          cy="10.6"
          r="4.55"
          fill="#f8fafc"
          stroke="#1e293b"
          strokeWidth="2.4"
        />
        <circle cx="31.6" cy="9.1" r="1.35" fill="#ffffff" />
      </svg>
    </span>
  );
}
