"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Props = {
  originRef: RefObject<HTMLElement | null>;
  imageUrl?: string | null;
};

/** Llegada, carga y despegue. El carrito no espera esta animación. */
const FLIGHT_MS = 3100;
const LOAD_AT = 800;
const LOAD_MS = 900;
const TAKEOFF_AT = 1700;

/** Boca del saco, en fracción del dibujo (viewBox 460×200). */
const SACK_X = 0.12;
const SACK_Y = 0.58;

export function SantaSleighFlight({ originRef, imageUrl }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sleighRef = useRef<HTMLDivElement>(null);
  const giftRef = useRef<HTMLDivElement>(null);
  const sackRef = useRef<SVGGElement>(null);
  const [alive, setAlive] = useState(true);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sleigh = sleighRef.current;
    const gift = giftRef.current;
    const from = originRef.current?.getBoundingClientRect();
    const cart = document
      .querySelector("header a[href='/carrito']")
      ?.getBoundingClientRect();

    if (reduce || !sleigh || !gift || !from || !cart) {
      setAlive(false);
      return;
    }

    const width = sleigh.offsetWidth || 210;
    const height = sleigh.offsetHeight || 92;
    const photo = document.querySelector(
      "button[aria-label^='Ver fotos'], button[aria-label^='Sin imagen']",
    );
    const source = photo?.getBoundingClientRect() ?? from;

    const parkX = Math.max(8, from.left - width - 12);
    const parkY = Math.max(8, from.top - height - 28);
    const endX = Math.min(
      cart.left + cart.width / 2 - width * 0.62,
      window.innerWidth - width * 0.42,
    );
    const endY = Math.max(2, cart.top + cart.height / 2 - height * 0.42);
    const midX = parkX + (endX - parkX) * 0.48;
    const midY = Math.min(parkY, endY) - 36;

    const sleighAnim = sleigh.animate(
      [
        {
          transform: `translate(${parkX - 190}px, ${parkY + 54}px) rotate(6deg)`,
          opacity: 0,
        },
        {
          transform: `translate(${parkX}px, ${parkY}px) rotate(0deg)`,
          opacity: 1,
          offset: LOAD_AT / FLIGHT_MS,
        },
        {
          transform: `translate(${parkX}px, ${parkY - 5}px) rotate(0deg)`,
          opacity: 1,
          offset: 1.15 / 3.1,
        },
        {
          transform: `translate(${parkX}px, ${parkY + 4}px) rotate(0deg)`,
          opacity: 1,
          offset: 1.5 / 3.1,
        },
        {
          transform: `translate(${parkX}px, ${parkY}px) rotate(0deg)`,
          opacity: 1,
          offset: TAKEOFF_AT / FLIGHT_MS,
        },
        {
          transform: `translate(${midX}px, ${midY}px) rotate(-12deg) scale(0.86)`,
          opacity: 1,
          offset: 2.4 / 3.1,
        },
        {
          transform: `translate(${endX}px, ${endY}px) rotate(-8deg) scale(0.34)`,
          opacity: 0,
        },
      ],
      { duration: FLIGHT_MS, easing: "linear", fill: "forwards" },
    );

    const giftStartX = source.left + source.width * 0.62 - 18;
    const giftStartY = source.top + source.height * 0.46 - 18;
    const giftEndX = parkX + width * SACK_X;
    const giftEndY = parkY + height * SACK_Y;
    const liftX = giftStartX - 8;
    const liftY = giftStartY - 36;
    const arcX = (liftX + giftEndX) / 2 - 28;
    const arcY = Math.min(liftY, giftEndY) - 64;

    const giftAnim = gift.animate(
      [
        {
          transform: `translate(${giftStartX}px, ${giftStartY}px) scale(0.55)`,
          opacity: 0,
        },
        {
          transform: `translate(${liftX}px, ${liftY}px) scale(1) rotate(-8deg)`,
          opacity: 1,
          offset: 0.18,
        },
        {
          transform: `translate(${arcX}px, ${arcY}px) scale(0.92) rotate(-18deg)`,
          opacity: 1,
          offset: 0.55,
        },
        {
          transform: `translate(${giftEndX}px, ${giftEndY}px) scale(0.22) rotate(8deg)`,
          opacity: 0,
        },
      ],
      {
        duration: LOAD_MS,
        delay: LOAD_AT,
        easing: "cubic-bezier(0.22, 0.7, 0.24, 1)",
        fill: "forwards",
      },
    );

    const sackAnim = sackRef.current?.animate(
      [
        { transform: "translate(0px, 0px)" },
        { transform: "translate(0px, 3px)", offset: 0.35 },
        { transform: "translate(0px, -2px)", offset: 0.7 },
        { transform: "translate(0px, 0px)" },
      ],
      { duration: 460, delay: 1580, easing: "ease-out", fill: "forwards" },
    );

    const anims: Animation[] = [sleighAnim, giftAnim];
    if (sackAnim) anims.push(sackAnim);

    rootRef.current?.querySelectorAll<HTMLElement>("[data-burst]").forEach((el, index) => {
      const angle = (index / 6) * Math.PI * 2;
      const dx = Math.cos(angle) * (16 + index * 3);
      const dy = Math.sin(angle) * (14 + (index % 3) * 4);
      anims.push(
        el.animate(
          [
            {
              transform: `translate(${giftEndX}px, ${giftEndY}px) scale(0.2)`,
              opacity: 0,
            },
            {
              transform: `translate(${giftEndX + dx * 0.4}px, ${giftEndY + dy * 0.4}px) scale(1)`,
              opacity: 1,
              offset: 0.35,
            },
            {
              transform: `translate(${giftEndX + dx}px, ${giftEndY + dy}px) scale(0.4)`,
              opacity: 0,
            },
          ],
          { duration: 620, delay: 1580, easing: "ease-out", fill: "forwards" },
        ),
      );
    });

    rootRef.current?.querySelectorAll<HTMLElement>("[data-trail]").forEach((el, index) => {
      anims.push(
        el.animate(
          [
            {
              transform: `translate(${parkX + width * 0.35}px, ${parkY + height * 0.72}px) scale(0.3)`,
              opacity: 0,
            },
            {
              transform: `translate(${midX - index * 18}px, ${midY + 22 + index * 5}px) scale(1)`,
              opacity: 0.9,
              offset: 0.42,
            },
            {
              transform: `translate(${endX + 10}px, ${endY + 18}px) scale(0.25)`,
              opacity: 0,
            },
          ],
          {
            duration: 1400,
            delay: TAKEOFF_AT + index * 90,
            easing: "ease-out",
            fill: "forwards",
          },
        ),
      );
    });

    const timer = window.setTimeout(() => setAlive(false), FLIGHT_MS + 80);
    return () => {
      anims.forEach((anim) => anim.cancel());
      window.clearTimeout(timer);
    };
  }, [originRef]);

  if (!alive) return null;

  return (
    <div ref={rootRef} className="pointer-events-none fixed inset-0 z-[60]" aria-hidden>
      <div ref={sleighRef} className="absolute top-0 left-0 opacity-0">
        <SleighScene sackRef={sackRef} />
      </div>
      <div ref={giftRef} className="absolute top-0 left-0 opacity-0">
        <span className="relative block">
          {imageUrl ? (
            <span
              className="block size-10 rounded-md border border-[#3f2a1d] bg-white bg-cover bg-center shadow-md"
              style={{ backgroundImage: `url("${imageUrl.replaceAll('"', "")}")` }}
            />
          ) : (
            <GiftBox />
          )}
          <span className="holiday-gift-spark absolute -top-2 -right-2 block">
            <Spark />
          </span>
        </span>
      </div>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <span key={`burst-${index}`} data-burst className="absolute top-0 left-0 opacity-0">
          <Spark />
        </span>
      ))}
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <span key={`trail-${index}`} data-trail className="absolute top-0 left-0 opacity-0">
          <TrailStar />
        </span>
      ))}
    </div>
  );
}

function SleighScene({ sackRef }: { sackRef: RefObject<SVGGElement | null> }) {
  return (
    <svg viewBox="0 0 640 260" className="holiday-sleigh" fill="none" aria-hidden>
      <defs>
        <linearGradient id="sleigh-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b24a58" />
          <stop offset="0.4" stopColor="#7c2432" />
          <stop offset="1" stopColor="#3c121a" />
        </linearGradient>
        <linearGradient id="sleigh-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3cc" />
          <stop offset="0.45" stopColor="#e0b15a" />
          <stop offset="1" stopColor="#8a5814" />
        </linearGradient>
        <linearGradient id="coat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d25660" />
          <stop offset="0.5" stopColor="#92202c" />
          <stop offset="1" stopColor="#5c141c" />
        </linearGradient>
        <linearGradient id="fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d5dee8" />
        </linearGradient>
        <linearGradient id="deer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e0b07a" />
          <stop offset="0.45" stopColor="#9a6238" />
          <stop offset="1" stopColor="#4e301c" />
        </linearGradient>
        <linearGradient id="sack-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d2b48a" />
          <stop offset="0.4" stopColor="#8a4036" />
          <stop offset="1" stopColor="#4e261e" />
        </linearGradient>
        <radialGradient id="lantern" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset="0.3" stopColor="#f0b429" />
          <stop offset="1" stopColor="#f0b429" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="300" cy="236" rx="210" ry="9" fill="#0f172a" opacity="0.15" />

      <path
        d="M28 188c80 42 200 46 300 10 36-14 52-36 44-58-8-16-26-8-16 8"
        stroke="url(#sleigh-gold)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M54 206c40 22 120 26 186 8"
        stroke="#8a5814"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />

      <path
        d="M64 186c22-40 64-58 120-56h70c24 0 40 8 52 22 10-16 28-26 36-18 6 6 2 18-8 26-8 6-18 4-24-2-8 16-28 26-52 30-70 12-150 8-194-2z"
        fill="url(#sleigh-wood)"
        stroke="#3c121a"
        strokeWidth="1.3"
      />
      <path
        d="M92 140c52-18 120-14 186 20"
        stroke="url(#sleigh-gold)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M120 156c10 8 12 14 5 18M176 148c12 8 14 16 5 20M232 154c10 6 14 14 6 18"
        stroke="#f3d48a"
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      <g ref={sackRef}>
        <path
          d="M40 156c-22 8-30 36-16 58 10 18 34 26 52 18 20-8 30-30 22-50-8-18-34-30-58-26z"
          fill="url(#sack-fill)"
          stroke="#3f2418"
          strokeWidth="1.15"
        />
        <path
          d="M54 168c10 16 10 36 2 52M74 162c2 18-2 40-12 54"
          stroke="#efd3a8"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M52 148c12-12 34-12 46 0-10 8-36 8-46 0z"
          fill="#6d4630"
          stroke="#3f2418"
          strokeWidth="0.9"
        />
        <path d="M66 142c6-10 20-10 26 0" stroke="#e0b15a" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      <path
        d="M150 146c-6 28 2 52 22 64 30 16 64 10 80-8 8-10 10-22 2-40-16-6-48-14-68-16-14 0-28 0-36 0z"
        fill="url(#coat)"
        stroke="#4a141c"
        strokeWidth="1.05"
      />
      <path
        d="M172 180c16 10 36 12 52 4"
        stroke="#5c141c"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d="M146 164c26 6 60 12 84 22 2 12-6 24-16 28-34 10-74 2-90-14 2-14 10-26 22-36z"
        fill="url(#fur)"
        stroke="#b8c4d0"
        strokeWidth="0.6"
      />
      <path
        d="M196 96c6-26 26-36 36-22 6 8 4 20-2 30-10 2-26 0-34-8z"
        fill="#efc8b0"
        stroke="#8d684f"
        strokeWidth="0.7"
      />
      <path d="M214 92c4-2 10 0 11 4" stroke="#2c2118" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M226 102c5 1 7 4 5 6-5 1-9-2-5-6z" fill="#e2b094" />
      <path
        d="M184 116c6 20 16 40 18 58 14 8 34 10 46 2-4-20-2-40 6-56-20 4-48 4-70-4z"
        fill="#f7fafc"
        stroke="#d0dae4"
        strokeWidth="0.7"
      />
      <path
        d="M198 136c4 14 4 28 0 42M214 132c2 16 0 32-4 44M228 136c0 14-2 26-6 38"
        stroke="#c5d0dc"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M206 122c10 4 20 4 26-2-8 7-20 8-26 2z" fill="#fff" />
      <path
        d="M184 78c10-22 36-24 46-8 4 6-2 12-12 12-12 2-26 2-34-4z"
        fill="#c44750"
        stroke="#4a141c"
        strokeWidth="0.8"
      />
      <path d="M180 90c18 4 40 2 52-6" stroke="url(#fur)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="236" cy="62" r="6.5" fill="url(#fur)" stroke="#b8c4d0" strokeWidth="0.6" />
      <path d="M230 132c26 4 46 16 50 28" stroke="#2c2118" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M272 158c6 2 9 8 5 12-6 2-12-3-9-8z" fill="#2c2118" />
      <path d="M168 204c10 8 24 10 34 4 6-4 8-10 4-14" fill="#241c16" stroke="#1a140f" strokeWidth="0.8" />

      <circle cx="330" cy="156" r="18" fill="url(#lantern)" />
      <rect x="323" y="148" width="14" height="16" rx="2.5" fill="#fff3cc" stroke="#8a5814" strokeWidth="1" />
      <path d="M325 148h10l-1.5-6h-7z" fill="#e0b15a" />

      <path d="M248 150c46-10 96-6 146 12" stroke="url(#sleigh-gold)" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M250 160c48-2 100 6 150 18" stroke="#e0b15a" strokeWidth="0.9" strokeLinecap="round" />

      <g strokeLinejoin="round">
        <path d="M392 168 366 214 380 218 406 172Z" fill="#6b4328" />
        <path d="M418 174 398 226 414 228 436 176Z" fill="#54341e" />
        <path
          d="M390 156c18-28 70-40 118-22 18 6 24 20 14 30-24 16-78 18-112 4-8 10-16 8-20-12z"
          fill="url(#deer)"
          stroke="#3a2416"
          strokeWidth="1.1"
        />
        <path
          d="M500 128c16-22 34-26 48-12 6 6 6 14 0 20-14 8-32 4-42 12-4-6-8-14-6-20z"
          fill="url(#deer)"
          stroke="#3a2416"
          strokeWidth="1"
        />
        <path d="M540 118c14-2 26 4 30 12-10 2-22-2-30-12z" fill="#c9845a" stroke="#3a2416" strokeWidth="0.8" />
        <path d="M508 118 496 96 520 114Z" fill="#8d5a34" stroke="#3a2416" strokeWidth="0.8" />
        <path
          d="M500 100C478 62 452 36 430 18M486 78C462 52 444 40 422 28M508 86C534 52 556 36 578 22M516 70C540 48 558 40 576 30"
          stroke="#2c2118"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="532" cy="124" r="1.8" fill="#1c140f" />
        <path d="M470 158 504 210 518 204 486 154Z" fill="#6b4328" />
        <path d="M496 148 548 186 560 176 510 140Z" fill="#54341e" />
        <path d="M364 214h16M396 226h16M500 210h16M548 184h14" stroke="#1c140f" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M420 150c24 6 52 8 70 2" stroke="#3a2416" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="478" cy="148" r="3.4" fill="#e0b15a" stroke="#8a5814" strokeWidth="0.75" />
        <path d="M430 146c-8 2-14 8-8 12" fill="#6b442c" stroke="#3a2416" strokeWidth="0.7" />
      </g>
    </svg>
  );
}

function GiftBox() {
  return (
    <svg width="36" height="36" viewBox="0 0 28 28" fill="none" aria-hidden>
      <rect x="4" y="10" width="20" height="14" rx="2" fill="#8f1d28" stroke="#3f2a1d" strokeWidth="1.1" />
      <path d="M14 10v14M4 16h20" stroke="#e7c56a" strokeWidth="1.5" />
      <path d="M14 10c-3-5-8-4-7 0M14 10c3-5 8-4 7 0" stroke="#3f2a1d" strokeWidth="1" fill="#d4a24a" />
    </svg>
  );
}

function Spark() {
  return (
    <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path
        d="M6 0.5 7 4.2 10.8 5.2 7 6.2 6 10 5 6.2 1.2 5.2 5 4.2Z"
        fill="#f6d98a"
        stroke="#8a5a18"
        strokeWidth="0.45"
      />
    </svg>
  );
}

function TrailStar() {
  return (
    <svg width="11" height="11" viewBox="0 0 10 10" fill="none" aria-hidden>
      <path
        d="M5 0.4 6 3.4 9.2 3.6 6.7 5.6 7.5 8.6 5 6.9 2.5 8.6 3.3 5.6 0.8 3.6 4 3.4Z"
        fill="#f6d98a"
        stroke="#8a5a18"
        strokeWidth="0.35"
      />
    </svg>
  );
}
