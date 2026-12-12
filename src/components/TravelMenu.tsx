import { useEffect } from "react";
import { PLANETS } from "../data/planets";
import { useTravel } from "../store";
import { Paper } from "./Paper";

export function TravelMenu() {
  const menuOpen = useTravel((s) => s.menuOpen);
  const currentPlanetId = useTravel((s) => s.currentPlanetId);
  const closeMenu = useTravel((s) => s.closeMenu);
  const travelTo = useTravel((s) => s.travelTo);

  // While the menu is open, Escape or E (the key that opened it)
  // closes it. This listens in the capture phase, which runs before
  // the game's own key listener, and stops the key there: otherwise
  // the game would see that same E and open the menu right back up.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      // Holding E down repeats it. Only a fresh press counts.
      const isE = e.code === "KeyE" && !e.repeat;
      if (e.key !== "Escape" && !isE) return;
      e.stopPropagation();
      closeMenu();
    };
    // true: listen in the capture phase.
    window.addEventListener("keydown", onKey, true);
    // Stop listening when the menu closes.
    return () => window.removeEventListener("keydown", onKey, true);
  }, [menuOpen, closeMenu]);

  if (!menuOpen) return null;

  const here = PLANETS.find((p) => p.id === currentPlanetId);
  const destinations = PLANETS.filter((p) => p.id !== currentPlanetId);

  return (
    // Clicking the dark backdrop closes the menu; clicks inside the
    // panel don't.
    <div className="travel-backdrop" onClick={closeMenu}>
      <div
        className="travel-menu"
        role="dialog"
        aria-modal="true"
        aria-labelledby="travel-title"
        onClick={(e) => e.stopPropagation()}
      >
        <Paper />
        <h2 id="travel-title">
          Where to?
          <span className="speech-about">
            Launching from {here?.name}
          </span>
        </h2>
        <ul>
          {destinations.map((p, i) => (
            <li key={p.id}>
              <button
                autoFocus={i === 0}
                onClick={() => travelTo(p.id)}
              >
                <span
                  className="travel-dot"
                  style={{ background: p.color }}
                />
                {p.name}
              </button>
            </li>
          ))}
        </ul>
        <button className="travel-cancel" onClick={closeMenu}>
          Cancel
        </button>
      </div>
    </div>
  );
}
