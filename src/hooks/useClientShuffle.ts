"use client";

import { useId, useSyncExternalStore } from "react";
import { shuffle } from "@/lib/shuffle";

const permutations = new Map<string, number[]>();
const clientResults = new Map<
  string,
  { source: readonly unknown[]; items: readonly unknown[] }
>();

function subscribe() {
  return () => {};
}

function useIsClient() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

function permutation(key: string, length: number): number[] {
  const cached = permutations.get(key);
  if (cached && cached.length === length) return cached;
  const order = shuffle(Array.from({ length }, (_, index) => index));
  permutations.set(key, order);
  return order;
}

function clientItems<T>(key: string, items: readonly T[]): readonly T[] {
  const cached = clientResults.get(key);
  if (cached && cached.source === items) return cached.items as readonly T[];
  const next =
    items.length < 2
      ? items.slice()
      : permutation(key, items.length).map((index) => items[index]!);
  clientResults.set(key, { source: items, items: next });
  return next;
}

/**
 * Hidrata con el orden original y reordena en el cliente.
 * El servidor y la hidratación ven el mismo orden; el shuffle
 * entra en el render siguiente, con una caché por componente.
 */
export function useClientShuffle<T>(items: readonly T[], signature: string) {
  const isClient = useIsClient();
  const id = useId();
  const value = isClient ? clientItems(`${id}::${signature}`, items) : items;
  return {
    items: value as T[],
    ready: isClient,
  };
}
