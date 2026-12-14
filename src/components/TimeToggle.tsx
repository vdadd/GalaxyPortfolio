import { useEffect } from "react";
import { skipDayNight, useDaytime } from "../utils/dayNight";

/**
 * A button in the corner that skips ahead to night (or to morning),
 * as a quick time-lapse; N does the same.
 */
export function TimeToggle() {
  const isNight = useDaytime((s) => s.isNight);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyN" || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Not while typing in a box.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      skipDayNight();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <button
      type="button"
      className="voice-toggle time-toggle"
      onClick={skipDayNight}
      // Clicking it shouldn't leave it focused, or the game's keys
      // would go to the button.
      onMouseUp={(e) => e.currentTarget.blur()}
      aria-label={isNight ? "Skip to morning" : "Skip to night"}
    >
      <span aria-hidden>{isNight ? "☀️" : "🌙"}</span>
      {isNight ? "To day" : "To night"}
      <kbd className="prompt-key">N</kbd>
    </button>
  );
}
