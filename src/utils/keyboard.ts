import { useEffect } from "react";

// Which keys do what. event.code names a key by where it sits on
// the keyboard, not by its letter, so WASD is in the same place on
// every keyboard layout.
const BINDINGS = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  run: ["ShiftLeft", "ShiftRight"],
  jump: ["Space"],
  talk: ["KeyE"],
  open: ["KeyF"],
  view: ["KeyC"],
};

export type Action = keyof typeof BINDINGS;

const BOUND = new Set(Object.values(BINDINGS).flat());

// Keys held down right now, and keys pressed since the game last
// asked about them. These are plain variables, not React state:
// they change many times a second and nothing needs to re-render
// when they do. The game reads them every frame instead.
const held = new Set<string>();
const pressed = new Set<string>();

/** Is a key for this action held down right now? */
export function isHeld(action: Action) {
  return BINDINGS[action].some((code) => held.has(code));
}

/**
 * Was a key for this action pressed since the last time anyone
 * asked? It says yes once per press, so holding E down talks once
 * instead of every frame.
 */
export function wasPressed(action: Action) {
  let hit = false;
  for (const code of BINDINGS[action]) {
    if (pressed.delete(code)) hit = true;
  }
  return hit;
}

function letGoOfEverything() {
  held.clear();
  pressed.clear();
}

// Keys typed while one of these has focus belong to it: Space on a
// travel menu button should press the button, not jump.
const CONTROLS = "button, input, textarea, select, a";

/** Listens to the keyboard while the calling component is shown. */
export function useKeyboard() {
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      // Leave browser shortcuts like Cmd+R alone.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest(CONTROLS)) {
        return;
      }
      // Stop Space and the arrow keys from scrolling the page.
      if (BOUND.has(event.code)) event.preventDefault();
      held.add(event.code);
      // A held key keeps sending keydown. Only the first is a press.
      if (!event.repeat) pressed.add(event.code);
    };
    const up = (event: KeyboardEvent) => {
      held.delete(event.code);
      // While Cmd is down, a Mac never says when other keys come
      // up, so they could stay "held" forever. Reset when Cmd lifts.
      if (event.key === "Meta") letGoOfEverything();
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    // Switching tabs or windows hides the keyup of a held key.
    window.addEventListener("blur", letGoOfEverything);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", letGoOfEverything);
      letGoOfEverything();
    };
  }, []);
}
