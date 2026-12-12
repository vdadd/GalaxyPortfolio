import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { useTravel } from "../store";

const TITLE = "Vivek's Galaxy";
const SUBTITLE = "A portfolio you can walk around";

// The top word: each letter its own shiny colour, light on top and
// deep underneath. (The apostrophe is plain white.)
const TOP: [string, string, string][] = [
  // letter, colour, the deeper colour of its sides
  ["V", "#3d8cf0", "#174f9c"],
  ["I", "#f2443a", "#9a1a16"],
  ["V", "#ffd02a", "#b88400"],
  ["E", "#43c158", "#1d7a2e"],
  ["K", "#3d8cf0", "#174f9c"],
  ["'", "#ffffff", "#8a93a6"],
  ["S", "#f2443a", "#9a1a16"],
];
// The bottom word is filled with a starry sky instead.
const BOTTOM = "GALAXY";

// Each letter leans its own way, so the words look hand-cut. Fixed
// numbers, not random ones, so it looks the same every visit.
const TILTS = [-8, 5, -4, 7, -6, 3, 0, -5, 8, -3, 6, -7, 4, -2];

// Phones and tablets have no Enter key: they tap instead.
const TAPS = window.matchMedia("(hover: none)").matches;

/**
 * The title screen: the big bouncy logo over the galaxy, until you
 * press Enter (or click, or tap). Then it zooms away and you fly in.
 */
export function TitleCard() {
  const started = useTravel((s) => s.started);
  const start = useTravel((s) => s.start);
  // Once started, the logo zooms off ("leaving"), then goes for good.
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (started) {
      const t = setTimeout(() => setGone(true), 900);
      return () => clearTimeout(t);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.repeat) start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, start]);
  if (gone) return null;

  return (
    <div
      className={started ? "title-card leaving" : "title-card waiting"}
      onClick={started ? undefined : start}
    >
      <h1 aria-label={TITLE}>
        <span className="title-row title-top" aria-hidden>
          {TOP.map(([ch, colour, deep], i) => (
            <Letter key={i} ch={ch} i={i} of={TOP.length} vars={{
              "--face": colour,
              "--deep": deep,
            }} />
          ))}
        </span>
        <span className="title-row title-bottom" aria-hidden>
          {[...BOTTOM].map((ch, i) => (
            <Letter key={i} ch={ch} i={TOP.length + i} of={BOTTOM.length} at={i} />
          ))}
          {/* Little stars glinting off the letters. */}
          <i className="title-glint" style={{ left: "12%", top: "8%" }} />
          <i className="title-glint" style={{ left: "64%", top: "-6%", animationDelay: "0.9s" }} />
          <i className="title-glint" style={{ left: "93%", top: "60%", animationDelay: "1.7s" }} />
        </span>
      </h1>
      <p>{SUBTITLE}</p>
      <button type="button" className="title-start" onClick={start}>
        {TAPS ? "Tap to start" : "Press Enter to start"}
      </button>
    </div>
  );
}

type LetterProps = {
  ch: string;
  i: number; // its place in the whole title, for when it drops in
  of: number; // how many letters in its row
  at?: number; // its place in its row (defaults to i)
  vars?: Record<string, string>;
};

/**
 * One letter, in two layers: underneath, its dark outline and deep
 * sides (the 3D part); on top, its shiny face.
 */
function Letter({ ch, i, of, at = i, vars }: LetterProps) {
  // The row bows up in the middle, like it's printed on a curve.
  const across = (at / Math.max(of - 1, 1)) * 2 - 1;
  const style = {
    ...vars,
    animationDelay: `${300 + i * 70}ms`,
    rotate: `${TILTS[i % TILTS.length]}deg`,
    translate: `0 ${(across * across * 0.12).toFixed(3)}em`,
  } as CSSProperties;
  return (
    <span className="title-letter" data-ch={ch} style={style}>
      {ch}
    </span>
  );
}
