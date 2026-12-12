"use client";

import Link from "next/link";
import { useHolidayTheme } from "@/components/holiday/HolidayProvider";

export function HolidayRibbon() {
  const { dismissRibbon } = useHolidayTheme();

  return (
    <div className="holiday-ribbon relative flex h-10 items-center px-3 pt-3 pb-2 sm:px-4">
      <Link
        href="/catalogo"
        aria-label="Especial Navidad en RAM Informática. Regalá tecnología con envío a todo el país"
        className="mx-auto flex min-w-0 max-w-full items-center gap-1.5 px-8 text-[12px] leading-none text-white/90 no-underline hover:!no-underline sm:gap-2 sm:px-10 sm:text-[12.5px]"
      >
        <HolidayMark />
        <span className="truncate">
          <span className="font-semibold text-[#f3d7a2]">Especial Navidad</span>
          <span className="hidden sm:inline"> en RAM Informática</span>
          <span className="font-medium">
            <span className="sm:hidden"> — envío a todo el país</span>
            <span className="hidden sm:inline">
              {" "}
              — Regalá tecnología con envío a todo el país
            </span>
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={dismissRibbon}
        aria-label="Cerrar aviso de Navidad"
        className="absolute right-2 bottom-1.5 flex size-7 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3d7a2]"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          className="size-3.5"
          aria-hidden
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

function HolidayMark() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3.5 shrink-0"
      aria-hidden
    >
      <path
        d="M8 1.15 9.05 3.85h2.15L9.55 5.55l.75 2.35L8 6.55 5.7 7.9l.75-2.35L4.8 3.85h2.15L8 1.15Z"
        fill="#f3d7a2"
      />
      <path d="M8 5.15 11.15 8.9H4.85L8 5.15Z" fill="#49c48f" />
      <path d="M8 7.35 12.05 12.15H3.95L8 7.35Z" fill="#2f9d74" />
      <rect x="7.2" y="12.15" width="1.6" height="2.05" rx="0.3" fill="#e4c27a" />
    </svg>
  );
}
