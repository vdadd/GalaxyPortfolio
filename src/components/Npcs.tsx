import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Vector3, type Group } from "three";
import {
  LINK_KEYS,
  NPCS,
  spotOf,
  walkers,
  type Npc,
  type Wander,
} from "../data/npcs";
import type { Planet } from "../data/planets";
import { besideRoad, roadsOn } from "../data/town";
import { isCloseUp, player, useTravel } from "../store";
import { groundProbe } from "../utils/ground";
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

// People out walking stroll at WALK units a second, stop for REST
// seconds at each end of their walk, and stop to chat once you're
// close enough to talk.
const WALK = 1.1;
const REST = 2.5;
const STOP = RANGE;
// Their walk is worked out in steps this many units apart.
const STRIDE = 0.25;

// Reused every frame.
const local = new Vector3();
const forward = new Vector3();
const across = new Vector3();
const basis = new Matrix4();

// One ground probe per planet, for people out walking.
const probes = new Map<string, ReturnType<typeof groundProbe>>();

/**
 * The ground a walker steps on, every STRIDE units from one end of
 * their walk to the other, from the planet's center.
 */
function walkOf(planet: Planet, wander: Wander) {
  let groundAt = probes.get(planet.id);
  if (!groundAt) {
    groundAt = groundProbe(planet);
    probes.set(planet.id, groundAt);
  }
  const road = roadsOn(planet)[wander.road];
  const count = Math.ceil(Math.abs(wander.to - wander.from) / STRIDE);
  const points: Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const along = wander.from + ((wander.to - wander.from) * i) / count;
    const dir = besideRoad(planet, road, along, wander.side).beside;
    points.push(dir.multiplyScalar(groundAt(dir)));
  }
  return points;
}

/** Someone's progress on their walk. */
type Walking = {
  at: number; // how far along it, in steps (see walkOf)
  way: 1 | -1; // out, or back
  rest: number; // seconds left to stand at this end
  stride: number; // how far through a stride, in radians
};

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
  const stand = useRef<Group>(null);
  const mood = useRef<Mood>({ hello: 0, talking: false });

  const spot = spotOf(npc);
  // Their feet in world space, where you're measured from, and the
  // turn that takes world directions into their own. Both change
  // as someone out walking moves along.
  const feet = useMemo(
    () => new Vector3(...planet.position).add(spot.position),
    [planet, spot],
  );
  const inverse = useMemo(
    () => spot.quaternion.clone().invert(),
    [spot],
  );
  // For someone out walking: where they step, and how far they've
  // got.
  const walk = useMemo(
    () => ("wander" in npc ? walkOf(planet, npc.wander) : null),
    [npc, planet],
  );
  const walking = useRef<Walking>({ at: 0, way: 1, rest: 0, stride: 0 });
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
    if (walk && isHere) stroll(delta);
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

  /**
   * Walk on along the road, or stand still while you're close or
   * talking, or for a moment at each end.
   */
  function stroll(delta: number) {
    const points = walk;
    const group = stand.current;
    if (!points || !group) return;
    const w = walking.current;
    const dt = Math.min(delta, 0.05);
    const near = player.position.distanceTo(feet) < STOP;
    const busy = near || useTravel.getState().talkingTo === npc.id;
    const last = points.length - 1;
    let moving = 0;
    if (!busy && w.rest > 0) {
      w.rest -= dt;
    } else if (!busy) {
      w.at += (w.way * WALK * dt) / STRIDE;
      if (w.at >= last || w.at <= 0) {
        w.at = Math.min(Math.max(w.at, 0), last);
        w.way = w.way === 1 ? -1 : 1;
        w.rest = REST;
      }
      moving = 1;
      w.stride += WALK * dt * 5.5;
    }
    const m = mood.current;
    const was = m.walk ?? 0;
    m.walk = was + (moving - was) * Math.min(dt * 8, 1);
    m.stride = w.stride;
    // Between the two steps either side of where they are.
    const i = Math.min(Math.floor(w.at), last - 1);
    const a = points[i];
    const b = points[i + 1];
    group.position.lerpVectors(a, b, w.at - i);
    // Stand up along the planet's up, facing the way they walk.
    const up = local.copy(group.position).normalize();
    forward.subVectors(b, a).multiplyScalar(w.way);
    forward.addScaledVector(up, -forward.dot(up));
    // (Two steps in the same spot give no way to face: then keep
    // facing the way they were.)
    if (forward.lengthSq() > 1e-10) {
      forward.normalize();
      across.crossVectors(up, forward);
      basis.makeBasis(across, up, forward);
      group.quaternion.setFromRotationMatrix(basis);
    }
    inverse.copy(group.quaternion).invert();
    feet.set(...planet.position).add(group.position);
    walkers.set(npc.id, group.position);
  }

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
    <group
      ref={stand}
      position={spot.position}
      quaternion={spot.quaternion}
    >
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
