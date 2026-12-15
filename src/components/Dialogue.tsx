import { useCallback, useEffect, useState } from "react";
import { LINK_KEYS, NPCS, type Npc } from "../data/npcs";
import { useTravel } from "../store";
import { hush, lettersPerSecond, say, speaks } from "../utils/voice";
import { Paper } from "./Paper";
import { blip } from "../utils/sfx";

/** What the person you're talking to says, a box at a time. */
export function Dialogue() {
  const talkingTo = useTravel((s) => s.talkingTo);
  const stopTalking = useTravel((s) => s.stopTalking);
  const npc = NPCS.find((n) => n.id === talkingTo);
  if (!npc) return null;
  // key: someone new starts again from their first line.
  return <Speech key={npc.id} npc={npc} onDone={stopTalking} />;
}

type SpeechProps = { npc: Npc; onDone: () => void };

// How fast a line types itself out, in letters per second, when
// nobody reads it aloud. Read aloud, it types about as fast as
// they talk.
const LETTERS_PER_SECOND = 45;

function Speech({ npc, onDone }: SpeechProps) {
  const [line, setLine] = useState(0);
  const text = npc.lines[line];
  const muted = useTravel((s) => s.muted);
  const voiced = !muted && speaks();
  const speed = voiced ? lettersPerSecond(npc) : LETTERS_PER_SECOND;
  const [shown, finish, reach] = useTyped(text, speed);

  // Each line is read aloud as it types. Where the voice says
  // where it's got to, the typing keeps up with it. A new line, or
  // closing the box, cuts it off.
  useEffect(() => {
    if (!voiced) return;
    say(npc, text, reach);
    return hush;
  }, [npc, text, voiced, reach]);
  const typing = shown < text.length;
  const last = line === npc.lines.length - 1;
  // While it's still typing, E or a click fills in the rest of the
  // line first; the next press moves on.
  const next = () => {
    blip();
    if (typing) finish();
    else if (last) onDone();
    else setLine(line + 1);
  };

  // E (or a click) shows the next line, and after the last one,
  // says goodbye. Escape leaves early. Like the travel menu, this
  // listens in the capture phase and stops the key there, so the
  // game never sees that E and starts the talk right up again.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onDone();
      } else if (e.code === "KeyE" && !e.repeat) {
        e.stopPropagation();
        next();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  return (
    <div
      className="speech"
      role="dialog"
      aria-live="polite"
      onClick={next}
    >
      <Paper />
      <div className="speech-name">
        {npc.name}
        <span className="speech-about">{npc.about}</span>
      </div>
      {/* The whole line is laid out from the start, with the part not
          typed yet hidden, so words never jump to the next row
          halfway through. Screen readers get the whole line. */}
      <p aria-label={text}>
        <span aria-hidden>{text.slice(0, shown)}</span>
        <span aria-hidden className="speech-untyped">
          {text.slice(shown)}
        </span>
      </p>
      <div className="speech-keys">
        {(npc.links ?? []).map((link, i) => (
          <span key={link.url}>
            <kbd className="prompt-key">{LINK_KEYS[i]}</kbd>
            {link.label}
          </span>
        ))}
        <span className="speech-count">
          {line + 1} / {npc.lines.length}
        </span>
        {/* The tab at the bottom right, like a button on the scroll. */}
        <span className="speech-next">
          <kbd className="prompt-key">E</kbd>
          {typing ? "Skip" : last ? "Done" : "Next"}
        </span>
      </div>
    </div>
  );
}

/**
 * How many letters of `text` are showing: it counts up from 0,
 * `speed` letters a second, and starts again whenever the text
 * changes. `finish` shows them all; `reach` shows at least the
 * first `at`.
 */
function useTyped(
  text: string,
  speed: number,
): [number, () => void, (at: number) => void] {
  const [typed, setTyped] = useState({ text, count: 0 });
  const reach = useCallback(
    (at: number) =>
      setTyped((t) =>
        t.text === text && t.count < at ? { text, count: at } : t,
      ),
    [text],
  );
  // A new line: start again from nothing, during this render.
  const count = typed.text === text ? typed.count : 0;
  if (typed.text !== text) setTyped({ text, count: 0 });

  useEffect(() => {
    if (count >= text.length) return;
    const t = setTimeout(
      () => setTyped({ text, count: count + 1 }),
      1000 / speed,
    );
    return () => clearTimeout(t);
  }, [text, count, speed]);

  return [count, () => setTyped({ text, count: text.length }), reach];
}
