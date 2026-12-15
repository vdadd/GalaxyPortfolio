import { create } from "zustand";

// Which star shards you've found, remembered between visits.
const KEY = "star-shards";

function readFound(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

type Shards = {
  found: string[];
  // When the last one was picked up (performance.now() / 1000), for
  // the counter's little hop.
  lastAt: number;
  collect: (id: string) => void;
};

export const useShards = create<Shards>()((set) => ({
  found: readFound(),
  lastAt: -Infinity,
  collect: (id) =>
    set((s) => {
      if (s.found.includes(id)) return s;
      const found = [...s.found, id];
      try {
        localStorage.setItem(KEY, JSON.stringify(found));
      } catch {
        // Storage can be off (private browsing): just don't remember.
      }
      return { found, lastAt: performance.now() / 1000 };
    }),
}));
