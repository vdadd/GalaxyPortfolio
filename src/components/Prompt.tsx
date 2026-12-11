import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

/** One thing you can do here: the key to press, and what it does. */
export type PromptAction = { key: string; label: string };

type PromptProps = {
  actions: PromptAction[]; // one row each, like E Talk, F Open
  shown: boolean; // fades in when this turns true, out when false
  position?: [number, number, number]; // where it floats
};

/**
 * A little card floating in the scene that shows which key to press
 * when you're close enough to use something, like "E Travel" by the
 * Launch Star. Anything you can walk up to and use can show one.
 */
export function Prompt({ actions, shown, position }: PromptProps) {
  // Same wait as the planet labels: <Html> needs R3F's mouse events
  // hooked up first, or it can rebuild and disappear.
  const eventsReady = useThree((s) => Boolean(s.events.connected));
  if (!eventsReady) return null;

  // It stays on the page while hidden, so it can fade out, not just
  // vanish. zIndexRange keeps it under the travel menu, like the
  // labels, and pointerEvents="none" lets clicks and drags through
  // to the scene behind it.
  return (
    <Html
      position={position}
      center
      zIndexRange={[100, 0]}
      pointerEvents="none"
    >
      <div className={shown ? "prompt shown" : "prompt"}>
        {actions.map((action) => (
          <div key={action.key} className="prompt-row">
            <kbd className="prompt-key">{action.key}</kbd>
            {action.label}
          </div>
        ))}
      </div>
    </Html>
  );
}
