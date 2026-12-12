import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import { LINK_KEYS, NPCS, spotOf, type Npc } from "../data/npcs";
import type { Planet } from "../data/planets";
import { isCloseUp, player, useTravel } from "../store";
import { inReach } from "../utils/interact";
import { Prompt } from "./Prompt";
import { Villager, type Mood } from "./Villager";

// Close enough to talk, measured to their feet.
const RANGE = 2.6;
// From this far away they notice you: they turn to face you, and
// wave until you're close.
const WAKE = 8;
// How quickly they turn and start or stop waving. Bigger is faster.
const EASE = 4;

// Reused every frame.
const local = new Vector3();

/** Everyone you can talk to on one planet. */
export function Npcs({ planet }: { planet: Planet }) {
  const here = NPCS.filter((npc) => npc.planet === planet.id);
  return (
    <>
      {here.map((npc) => (
        <Person key={npc.id} npc={npc} planet={planet} />
      ))}
    </>
  );
}

type PersonProps = { npc: Npc; planet: Planet };

/**
 * One person, standing on the planet. Walk up and their prompt
 * shows: E to talk (Dialogue.tsx shows what they say), and the
 * number keys to open their links (a project's code, say), if any.
 */
function Person({ npc, planet }: PersonProps) {
  const isHere = useTravel((s) => s.currentPlanetId === planet.id);
  const talking = useTravel((s) => s.talkingTo === npc.id);
  const talk = useTravel((s) => s.talk);
  // Is their prompt up? Changes only when you come and go.
  const [prompting, setPrompting] = useState(false);
  const turn = useRef<Group>(null);
  const mood = useRef<Mood>({ hello: 0, talking: false });

  const spot = spotOf(npc);
  // Their feet in world space, where you're measured from, and the
  // turn that takes world directions into their own.
  const feet = useMemo(
    () => new Vector3(...planet.position).add(spot.position),
    [planet, spot],
  );
  const inverse = useMemo(
    () => spot.quaternion.clone().invert(),
    [spot],
  );
  const actions = useMemo(
    () => [
      { key: "E", label: `Talk to ${npc.name}` },
      ...(npc.links ?? []).map((link, i) => ({
        key: LINK_KEYS[i],
        label: link.label,
      })),
    ],
    [npc],
  );

  useFrame((_, delta) => {
    // Can you talk to them? Only on this planet, close by, with
    // the camera behind you, and nothing else going on.
    const distance = player.position.distanceTo(feet);
    const { menuOpen, talkingTo } = useTravel.getState();
    const free =
      isHere && distance < RANGE && isCloseUp() && !menuOpen;
    // If something else is nearer, it gets the prompt and the E.
    const reach =
      free && !talkingTo ? inReach(npc.id, distance) : null;
    const ready = reach?.chosen ?? false;
    if (ready !== prompting) setPrompting(ready);
    if (reach?.used) talk(npc.id);

    // Turn to face you when you're near, else back toward the view.
    const ease = 1 - Math.exp(-EASE * delta);
    const near = isHere && distance < WAKE;
    let want = 0;
    if (near) {
      local.copy(player.position).sub(feet).applyQuaternion(inverse);
      want = Math.atan2(local.x, local.z);
    }
    const body = turn.current;
    if (body) {
      // The short way round: the gap, kept between -PI and PI.
      const gap = want - body.rotation.y;
      const short = Math.atan2(Math.sin(gap), Math.cos(gap));
      body.rotation.y += short * ease;
    }
    // Wave on the way over; stop once you're close enough to talk.
    const wave = near && distance > RANGE && !talkingTo ? 1 : 0;
    mood.current.hello += (wave - mood.current.hello) * ease;
    mood.current.talking = talkingTo === npc.id;
  });

  // A number key opens a link while their prompt is up or you're
  // talking.
  // It's handled right in the key press, not in the next frame:
  // browsers only let a page open a tab straight from something
  // you did.
  useEffect(() => {
    const links = npc.links ?? [];
    if (!links.length || !(prompting || talking)) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      // The keys along the top or on the number pad both work.
      const key = e.code.replace(/^(Digit|Numpad)/, "");
      const link = links[LINK_KEYS.indexOf(key)];
      if (!link) return;
      // An email link opens the mail app, not an empty tab.
      if (link.url.startsWith("mailto:")) window.location.href = link.url;
      else window.open(link.url, "_blank", "noopener,noreferrer");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [npc.links, prompting, talking]);

  return (
    <group position={spot.position} quaternion={spot.quaternion}>
      <group ref={turn}>
        <Villager look={npc.look} mood={mood} />
      </group>
      <Prompt
        actions={actions}
        shown={prompting}
        position={[0, 2.4, 0]}
      />
    </group>
  );
}
