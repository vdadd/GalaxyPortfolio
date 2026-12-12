import { useEffect, useState } from "react";
import { useTravel } from "../store";

const TITLE = "Vivek's Galaxy";
const SUBTITLE = "A portfolio you can walk around";

// Each letter leans its own way, so the word looks hand-cut. Fixed
// numbers, not random ones, so it looks the same every visit.
const TILTS = [-8, 5, -4, 7, -6, 3, 0, -5, 8, -3, 6, -7, 4, -2];

/** The big bouncy title shown while the camera flies in at the start. */
export function TitleCard() {
  const flying = useTravel((s) => s.flying);
  // Only the first flight gets the title: once it lands, it's gone.
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (flying) return;
    // Let it fade out (the "leaving" style) before it goes.
    const t = setTimeout(() => setLanded(true), 700);
    return () => clearTimeout(t);
  }, [flying]);
  if (landed) return null;

  return (
    <div className={flying ? "title-card" : "title-card leaving"}>
      <h1 aria-label={TITLE}>
        {[...TITLE].map((ch, i) => (
          <span
            key={i}
            aria-hidden
            style={{
              animationDelay: `${300 + i * 70}ms`,
              rotate: `${TILTS[i % TILTS.length]}deg`,
            }}
          >
            {ch === " " ? " " : ch}
          </span>
        ))}
      </h1>
      <p>{SUBTITLE}</p>
    </div>
  );
}
