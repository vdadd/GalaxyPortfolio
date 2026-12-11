import { create } from "zustand";
import { START_PLANET_ID } from "./data/planets";

type TravelState = {
  currentPlanetId: string; // the planet the visitor is on right now
  menuOpen: boolean;       // is the "where to?" menu showing
  openMenu: () => void;
  closeMenu: () => void;
  travelTo: (id: string) => void;
};

// create<T>()(...) has an extra () so TypeScript can infer the rest of the types.
// useTravel is a hook: components call useTravel((s) => s.menuOpen) and
// re-render only when that piece of state changes.
export const useTravel = create<TravelState>()((set) => ({
  currentPlanetId: START_PLANET_ID,
  menuOpen: false,
  openMenu: () => set({ menuOpen: true }),
  closeMenu: () => set({ menuOpen: false }),
  travelTo: (id) => set({ currentPlanetId: id, menuOpen: false }),
}));
