import { useEffect, type CSSProperties } from "react";
import { useTravel } from "../store";

/**
 * The sound controls in the corner: a button that turns all sound
 * on and off (M does the same), and a slider for how loud it is.
 */
export function VoiceToggle() {
  const muted = useTravel((s) => s.muted);
  const toggleMute = useTravel((s) => s.toggleMute);
  const volume = useTravel((s) => s.volume);
  const setVolume = useTravel((s) => s.setVolume);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyM" || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMute]);

  return (
    <div className="sound-panel">
      <button
        type="button"
        className="voice-toggle"
        aria-pressed={!muted}
        onClick={toggleMute}
        // Clicking it shouldn't leave it focused, or the game's keys
        // would go to the button.
        onMouseUp={(e) => e.currentTarget.blur()}
      >
        <span aria-hidden>{muted || volume === 0 ? "🔇" : volume < 0.4 ? "🔈" : "🔊"}</span>
        {muted ? "Sound off" : "Sound on"}
        <kbd className="prompt-key">M</kbd>
      </button>
      {/* How loud everything is: voices, footsteps, wind and birds.
          Dragging it turns the sound back on if it was off. */}
      <input
        type="range"
        className="volume-slider"
        min={0}
        max={1}
        step={0.01}
        value={muted ? 0 : volume}
        aria-label="Volume"
        style={{ "--fill": `${(muted ? 0 : volume) * 100}%` } as CSSProperties}
        onChange={(e) => {
          const next = Number(e.target.value);
          setVolume(next);
          if (muted && next > 0) toggleMute();
        }}
        // Let go: hand the keys back to the game (the arrow keys
        // would otherwise move the slider instead of you).
        onPointerUp={(e) => e.currentTarget.blur()}
      />
    </div>
  );
}
