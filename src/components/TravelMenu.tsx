import { useEffect } from "react";
import { PLANETS } from "../data/planets";
import { useTravel } from "../store";

export function TravelMenu() {
  const menuOpen = useTravel((s) => s.menuOpen);
  const currentPlanetId = useTravel((s) => s.currentPlanetId);
  const closeMenu = useTravel((s) => s.closeMenu);
  const travelTo = useTravel((s) => s.travelTo);

  // While the menu is open, the Escape key closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey); // clean up on close
  }, [menuOpen, closeMenu]);

  if (!menuOpen) return null;

  const here = PLANETS.find((p) => p.id === currentPlanetId);
  const destinations = PLANETS.filter((p) => p.id !== currentPlanetId);

  return (
    // Clicking the dark backdrop closes the menu; clicks inside the panel don't.
    <div className="travel-backdrop" onClick={closeMenu}>
      <div
        className="travel-menu"
        role="dialog"
        aria-modal="true"
        aria-labelledby="travel-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="travel-title">Where to?</h2>
        <p className="travel-from">Launching from {here?.name}</p>
        <ul>
          {destinations.map((p, i) => (
            <li key={p.id}>
              <button autoFocus={i === 0} onClick={() => travelTo(p.id)}>
                <span className="travel-dot" style={{ background: p.color }} />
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
