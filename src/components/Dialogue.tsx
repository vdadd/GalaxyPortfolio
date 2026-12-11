import { useEffect, useState } from "react";
import { LINK_KEYS, NPCS, type Npc } from "../data/npcs";
import { useTravel } from "../store";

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

function Speech({ npc, onDone }: SpeechProps) {
  const [line, setLine] = useState(0);
  const last = line === npc.lines.length - 1;
  const next = () => (last ? onDone() : setLine(line + 1));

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
        if (last) onDone();
        else setLine(line + 1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [line, last, onDone]);

  return (
    <div
      className="speech"
      role="dialog"
      aria-live="polite"
      onClick={next}
    >
      <div className="speech-name">
        {npc.name}
        <span className="speech-about">{npc.about}</span>
      </div>
      <p>{npc.lines[line]}</p>
      <div className="speech-keys">
        <span>
          <kbd className="prompt-key">E</kbd>
          {last ? "Bye!" : "Next"}
        </span>
        {(npc.links ?? []).map((link, i) => (
          <span key={link.url}>
            <kbd className="prompt-key">{LINK_KEYS[i]}</kbd>
            {link.label}
          </span>
        ))}
        <span className="speech-count">
          {line + 1} / {npc.lines.length}
        </span>
      </div>
    </div>
  );
}
