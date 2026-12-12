import { useEffect, useState } from "react";
import { LINK_KEYS, NPCS, type Npc } from "../data/npcs";
import { useTravel } from "../store";
import { Paper } from "./Paper";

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

// How fast a line types itself out, in letters per second.
const LETTERS_PER_SECOND = 45;

function Speech({ npc, onDone }: SpeechProps) {
  const [line, setLine] = useState(0);
  const text = npc.lines[line];
  const [shown, finish] = useTyped(text);
  const typing = shown < text.length;
  const last = line === npc.lines.length - 1;
  // While it's still typing, E or a click fills in the rest of the
  // line first; the next press moves on.
  const next = () => {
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
 * How many letters of `text` are showing: it counts up from 0, and
 * starts again whenever the text changes. `finish` shows them all.
 * (This is also where a voice could start speaking the line later.)
 */
function useTyped(text: string): [number, () => void] {
  const [typed, setTyped] = useState({ text, count: 0 });
  // A new line: start again from nothing, during this render.
  const count = typed.text === text ? typed.count : 0;
  if (typed.text !== text) setTyped({ text, count: 0 });

  useEffect(() => {
    if (count >= text.length) return;
    const t = setTimeout(
      () => setTyped({ text, count: count + 1 }),
      1000 / LETTERS_PER_SECOND,
    );
    return () => clearTimeout(t);
  }, [text, count]);

  return [count, () => setTyped({ text, count: text.length })];
}
