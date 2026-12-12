import { useEffect } from "react";
import { useTravel } from "../store";
import { speaks } from "../utils/voice";

/**
 * A button in the corner that turns the people's voices on and
 * off, and M does the same. Hidden where the browser can't speak.
 */
export function VoiceToggle() {
  const muted = useTravel((s) => s.muted);
  const toggleMute = useTravel((s) => s.toggleMute);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyM" || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMute]);

  if (!speaks()) return null;
  return (
    <button
      type="button"
      className="voice-toggle"
      aria-pressed={!muted}
      onClick={toggleMute}
      // Clicking it shouldn't leave it focused, or the game's keys
      // would go to the button.
      onMouseUp={(e) => e.currentTarget.blur()}
    >
      <span aria-hidden>{muted ? "🔇" : "🔊"}</span>
      {muted ? "Voices off" : "Voices on"}
      <kbd className="prompt-key">M</kbd>
    </button>
  );
}
