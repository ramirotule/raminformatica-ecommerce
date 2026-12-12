"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Props = {
  originRef: RefObject<HTMLElement | null>;
  imageUrl?: string | null;
};

const FLIGHT_MS = 1400;

/** Overlay festejo. No intercepta clicks y no espera al carrito. */
export function SantaSleighFlight({ originRef, imageUrl }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sleighRef = useRef<HTMLDivElement>(null);
  const giftRef = useRef<HTMLDivElement>(null);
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

    const parkX = Math.max(8, from.left - 118);
    const parkY = Math.max(8, from.top - 72);
    const endX = Math.min(
      cart.left + cart.width / 2 - 52,
      window.innerWidth - 78,
    );
    const endY = Math.max(4, cart.top + cart.height / 2 - 16);
    const midX = parkX + (endX - parkX) * 0.55;
    const midY = Math.min(parkY, endY) - 48;

    const sleighAnim = sleigh.animate(
      [
        {
          transform: `translate(${parkX - 64}px, ${parkY + 16}px) rotate(0deg)`,
          opacity: 0,
        },
        {
          transform: `translate(${parkX}px, ${parkY}px) rotate(-5deg)`,
          opacity: 1,
          offset: 0.14,
        },
        {
          transform: `translate(${parkX + 4}px, ${parkY - 2}px) rotate(-6deg)`,
          opacity: 1,
          offset: 0.4,
        },
        {
          transform: `translate(${midX}px, ${midY}px) rotate(-14deg) scale(0.9)`,
          opacity: 1,
          offset: 0.72,
        },
        {
          transform: `translate(${endX}px, ${endY}px) rotate(-8deg) scale(0.42)`,
          opacity: 0,
        },
      ],
      { duration: FLIGHT_MS, easing: "linear", fill: "forwards" },
    );

    const giftStartX = from.left + from.width / 2 - 14;
    const giftStartY = from.top + from.height / 2 - 14;
    const giftEndX = parkX + 14;
    const giftEndY = parkY + 10;
    const giftMidX = (giftStartX + giftEndX) / 2 - 10;
    const giftMidY = Math.min(giftStartY, giftEndY) - 42;

    const giftAnim = gift.animate(
      [
        {
          transform: `translate(${giftStartX}px, ${giftStartY}px) scale(1) rotate(0deg)`,
          opacity: 1,
        },
        {
          transform: `translate(${giftMidX}px, ${giftMidY}px) scale(0.8) rotate(-16deg)`,
          opacity: 1,
          offset: 0.5,
        },
        {
          transform: `translate(${giftEndX}px, ${giftEndY}px) scale(0.28) rotate(10deg)`,
          opacity: 0,
        },
      ],
      { duration: 560, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "forwards" },
    );

    const trailAnims: Animation[] = [];
    rootRef.current?.querySelectorAll<HTMLElement>("[data-trail]").forEach((el, index) => {
      trailAnims.push(
        el.animate(
          [
            {
              transform: `translate(${parkX + 24}px, ${parkY + 22}px) scale(0.35)`,
              opacity: 0,
            },
            {
              transform: `translate(${midX - index * 16}px, ${midY + 18 + index * 6}px) scale(1)`,
              opacity: 0.95,
              offset: 0.55,
            },
            {
              transform: `translate(${endX + 6}px, ${endY + 14}px) scale(0.3)`,
              opacity: 0,
            },
          ],
          {
            duration: 980,
            delay: 460 + index * 70,
            easing: "ease-out",
            fill: "forwards",
          },
        ),
      );
    });

    const timer = window.setTimeout(() => setAlive(false), FLIGHT_MS + 40);
    return () => {
      sleighAnim.cancel();
      giftAnim.cancel();
      trailAnims.forEach((anim) => anim.cancel());
      window.clearTimeout(timer);
    };
  }, [originRef]);

  if (!alive) return null;

  return (
    <div ref={rootRef} className="pointer-events-none fixed inset-0 z-[60]" aria-hidden>
      <div ref={sleighRef} className="absolute top-0 left-0 opacity-0">
        <Sleigh />
      </div>
      <div ref={giftRef} className="absolute top-0 left-0 opacity-0">
        <span className="relative block">
          {imageUrl ? (
            <span
              className="block size-8 rounded-md border border-[#1e293b] bg-white bg-cover bg-center shadow-md"
              style={{ backgroundImage: `url("${imageUrl.replaceAll('"', "")}")` }}
            />
          ) : (
            <GiftBox />
          )}
          <span className="holiday-gift-spark absolute -top-1.5 -right-1.5 block">
            <Spark />
          </span>
        </span>
      </div>
      {[0, 1, 2, 3].map((index) => (
        <span key={index} data-trail className="absolute top-0 left-0 opacity-0">
          <TrailStar />
        </span>
      ))}
    </div>
  );
}

function Sleigh() {
  return (
    <svg width="96" height="58" viewBox="0 0 96 58" fill="none" aria-hidden>
      <path
        d="M8 40c8 8 22 10 36 8 10-1 16-4 22-8"
        stroke="#1e293b"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M14 40c2 6 1 10-4 12M62 36c3 6 2 10-2 13"
        stroke="#eab308"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18 38c6-8 16-12 28-12h16c6 0 10 3 12 8v6H22c-4 0-6-1-4-2z"
        fill="#b45309"
        stroke="#1e293b"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M22 30h34c2 0 4 2 4 4v4H20v-4c0-2 1-4 2-4z"
        fill="#dc2626"
        stroke="#1e293b"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <ellipse cx="20" cy="34" rx="9" ry="7.5" fill="#dc2626" stroke="#1e293b" strokeWidth="1.3" />
      <path d="M14 30c2-4 6-6 8-4" stroke="#fecaca" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="46" cy="22" r="6.2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.2" />
      <path
        d="M40 20c1-7 6-10 10-8 3 1 4 4 3 7"
        fill="#dc2626"
        stroke="#1e293b"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <ellipse cx="44" cy="16.5" rx="3.2" ry="1.5" fill="#f8fafc" stroke="#1e293b" strokeWidth="0.9" />
      <circle cx="52.5" cy="12.5" r="2.1" fill="#f8fafc" stroke="#1e293b" strokeWidth="0.9" />
      <circle cx="44.4" cy="21.6" r="0.6" fill="#1e293b" />
      <circle cx="47.6" cy="21.6" r="0.6" fill="#1e293b" />
      <path d="M44.6 24.2c1 .8 2.4.8 3.4 0" stroke="#1e293b" strokeWidth="0.7" strokeLinecap="round" />
      <path
        d="M42 26c1 3 3 4 5 4s3-1 4-3"
        fill="#f8fafc"
        stroke="#1e293b"
        strokeWidth="0.8"
      />
      <path
        d="M40 28c2 6 6 8 10 8h8c2 0 3-2 2-4l-2-6H42c-2 0-3 1-2 2z"
        fill="#dc2626"
        stroke="#1e293b"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GiftBox() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden>
      <rect x="4" y="10" width="20" height="14" rx="2" fill="#dc2626" stroke="#1e293b" strokeWidth="1.3" />
      <path d="M14 10v14M4 16h20" stroke="#facc15" strokeWidth="1.6" />
      <path d="M14 10c-3-5-8-4-7 0M14 10c3-5 8-4 7 0" stroke="#1e293b" strokeWidth="1.2" fill="#facc15" />
    </svg>
  );
}

function Spark() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path d="M6 0.5 7 4.2 10.8 5.2 7 6.2 6 10 5 6.2 1.2 5.2 5 4.2Z" fill="#facc15" stroke="#1e293b" strokeWidth="0.6" />
    </svg>
  );
}

function TrailStar() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
      <path d="M5 0.4 6 3.4 9.2 3.6 6.7 5.6 7.5 8.6 5 6.9 2.5 8.6 3.3 5.6 0.8 3.6 4 3.4Z" fill="#facc15" stroke="#1e293b" strokeWidth="0.45" />
    </svg>
  );
}
