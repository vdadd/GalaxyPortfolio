import type { Look } from "./npcs";
import type { Shape } from "./solids";

/**
 * Places you walk into, each built for what happens there: a
 * hackathon tent, a council pavilion, a gazebo by a pickleball
 * court, a classroom, a senate hall and an outdoor gym. Each is laid
 * out in its own space like a den: the ground at y = 0, the way in
 * facing +z, and people already busy inside.
 */
export const VENUE_IDS = [
  "hackpsu",
  "ccsg",
  "pickleball",
  "math-ta",
  "behrend-sga",
  "gym",
] as const;
export type VenueId = (typeof VENUE_IDS)[number];

export function isVenueId(id: string): id is VenueId {
  return (VENUE_IDS as readonly string[]).includes(id);
}

/** What someone in the background is busy doing. */
export type Activity =
  | "type" // at a laptop
  | "discuss" // sitting at a table, talking it over
  | "write" // at a desk, taking notes
  | "clap" // sitting on a bench, now and then clapping
  | "curl" // a dumbbell in each hand
  | "pullup" // under a bar
  | "bench" // lying on a bench, pressing a bar
  | "rally"; // on a court, hitting a ball back and forth

/**
 * Someone in the background. You can't talk to them, but they're
 * solid. `turn` is which way they face, in radians round +y from
 * +z (as a three.js rotation-y); `end` is which end of the court a
 * player is at.
 */
export type Crew = {
  look: Look;
  activity: Activity;
  at: [number, number];
  turn: number;
  end?: -1 | 1;
  ground?: number; // what they stand on, if not the floor
};

export type Venue = {
  floor: number; // how high the floor you walk on is
  footprint: number; // how far it reaches from its middle
  // The foot of its front steps, along the ground (x, z): where the
  // trail comes in.
  door: [number, number];
  sign: [number, number]; // where its sign stands
  shapes: Shape[]; // the solid parts, people included
  crew: Crew[];
};

// Front steps, like a den's: each a little lower, so they reach the
// ground on a slope.
export const STEPS = { count: 5, depth: 0.32, drop: 0.25 };
// A person, seen as a solid. (Same as NPC_BODY in solids.ts.)
const BODY = { radius: 0.35, top: 1.9 };
// How far a sitter's seat and a pull-up bar are off the floor.
export const SEAT = 0.36;
export const PULLUP_BAR = 2.1;
// A pull-up bar is this far in front of the one hanging from it.
export const BAR_REACH = 0.42;

/** A flat floor `half` wide and deep, and steps up to its front. */
function deck(half: [number, number], floor: number, x = 0): Shape[] {
  return [{ at: [0, 0], half, top: floor }, ...steps(x, half[1], floor)];
}

/** Steps down from a floor's front edge at `z`, `x` across. */
function steps(x: number, z: number, floor: number): Shape[] {
  return Array.from({ length: STEPS.count }, (_, i) => ({
    at: [x, z + STEPS.depth * (i + 0.5)] as [number, number],
    half: [0.9, STEPS.depth / 2] as [number, number],
    top: floor - STEPS.drop * (i + 1),
  }));
}

/** Where the trail meets a floor's steps: just past the last one. */
const doorAt = (x: number, z: number): [number, number] => [
  x,
  z + STEPS.depth * STEPS.count,
];

/** Lift shapes measured from a floor onto it. */
const on = (floor: number, shapes: Shape[]) =>
  shapes.map((shape) => ({ ...shape, top: shape.top + floor }));

/** The solid bodies of the crew, standing (or sitting) there. */
const bodies = (floor: number, crew: Crew[]): Shape[] =>
  crew.map((c) => ({ at: c.at, ...BODY, top: BODY.top + (c.ground ?? floor) }));

// Sign posts: two thin legs either side of `at`.
const signPosts = (at: [number, number]): Shape[] =>
  [-0.6, 0.6].map((dx) => ({
    at: [at[0] + dx, at[1]] as [number, number],
    radius: 0.08,
    top: 2,
  }));

function venue(v: Omit<Venue, "shapes"> & { props: Shape[]; base: Shape[] }) {
  const { props, base, ...rest } = v;
  return {
    ...rest,
    shapes: [
      ...base,
      ...on(v.floor, props),
      ...bodies(v.floor, v.crew),
      ...signPosts(v.sign),
    ],
  };
}

// ---------- The tent where HackPSU's hackers build ----------
export const TENT = { half: [2.3, 1.9] as [number, number], floor: 0.15, pole: 2.6 };
const tentCrew: Crew[] = [
  { look: "hacker", activity: "type", at: [-0.75, -0.6], turn: Math.PI },
  { look: "hacker", activity: "type", at: [0.75, -0.6], turn: Math.PI },
];

// ---------- CCSG's round council pavilion ----------
export const PAVILION = { radius: 2.5, floor: 0.2, column: 2.7 };
// Columns all round, but for a gap at the front: the way in.
export const PAVILION_COLUMNS = [40, 85, 130, 180, 230, 275, 320].map(
  (deg) => (deg * Math.PI) / 180,
);
const pavilionCrew: Crew[] = [
  { look: "delegate", activity: "discuss", at: [-1.1, -0.45], turn: Math.PI / 2 },
  { look: "delegate", activity: "discuss", at: [1.1, -0.45], turn: -Math.PI / 2 },
  { look: "senator", activity: "discuss", at: [0, -1.45], turn: 0 },
];

// ---------- The pickleball gazebo, and its court ----------
export const GAZEBO = { x: -1.9, radius: 1.55, floor: 0.2, post: 2.4 };
export const COURT = { x: 1.6, half: [1.25, 2.6] as [number, number], net: 0.5 };
// The court's players stand this far from the net.
export const BASELINE = 2.15;
// The court's surface is a low step up off the ground.
export const COURT_TOP = 0.06;
const courtCrew: Crew[] = [-1, 1].map((end) => ({
  look: "athlete",
  activity: "rally",
  at: [COURT.x, end * BASELINE],
  turn: end < 0 ? 0 : Math.PI, // facing the net
  end: end as -1 | 1,
  ground: COURT_TOP,
}));

// The gazebo's posts stand at these angles round its middle (from
// +z, toward +x), out at POST_RING.
export const GAZEBO_POSTS = Array.from(
  { length: 8 },
  (_, k) => ((22.5 + 45 * k) * Math.PI) / 180,
);
export const POST_RING = GAZEBO.radius - 0.15;

/**
 * The gazebo's railing: a stretch between each pair of posts but
 * the front pair, where you walk in. `turn` lines it up between
 * them, as a three.js rotation-y.
 */
export function gazeboRails() {
  const reach = POST_RING * Math.cos(Math.PI / 8);
  // Stretch k runs from post k to post k + 1; the 8th, from the
  // last post round to the first, crosses the front.
  return GAZEBO_POSTS.slice(0, 7).map((a) => {
    const mid = a + Math.PI / 8;
    return {
      at: [GAZEBO.x + Math.sin(mid) * reach, Math.cos(mid) * reach] as [
        number,
        number,
      ],
      length: 2 * POST_RING * Math.sin(Math.PI / 8),
      turn: mid,
    };
  });
}

// ---------- The open-air classroom ----------
export const CLASSROOM = { half: [2.3, 1.9] as [number, number], floor: 0.15, wall: 2.5 };
const classCrew: Crew[] = [
  { look: "fan", activity: "write", at: [-0.85, 0.8], turn: Math.PI },
  { look: "gamer", activity: "write", at: [0.85, 0.8], turn: Math.PI },
];

// ---------- The senate hall ----------
export const HALL = { half: [2.4, 2] as [number, number], floor: 0.2, wall: 2.6 };
const hallCrew: Crew[] = [
  { look: "senator", activity: "clap", at: [-1.25, 0.3], turn: Math.PI },
  { look: "delegate", activity: "clap", at: [1.2, 0.3], turn: Math.PI },
  { look: "hacker", activity: "clap", at: [-0.95, 1.1], turn: Math.PI },
];

// ---------- The outdoor gym ----------
export const YARD = { half: [2.5, 2] as [number, number], floor: 0.12 };
// Where the equipment stands, from the yard's middle.
export const RIG = [-1.45, -1.15] as const; // the pull-up bar
export const BENCH = [0.45, -0.55] as const; // the bench's middle
const yardCrew: Crew[] = [
  { look: "lifter", activity: "pullup", at: [RIG[0], RIG[1] - BAR_REACH], turn: 0 },
  // Lying down, the bencher's feet are 0.55 past the bench's
  // middle, toward the front.
  { look: "athlete", activity: "bench", at: [BENCH[0], BENCH[1] + 0.55], turn: 0 },
  { look: "gymgoer", activity: "curl", at: [1.75, -1.15], turn: -0.3 },
];

export const VENUES: Record<VenueId, Venue> = {
  hackpsu: venue({
    floor: TENT.floor,
    footprint: 3.4,
    door: doorAt(0, TENT.half[1]),
    sign: [2.1, TENT.half[1] + 0.8],
    base: deck(TENT.half, TENT.floor),
    props: [
      // The tent's poles: at the corners, the front two clear of
      // the way in.
      ...[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => ({
          at: [x * 2.15, z * 1.75] as [number, number],
          radius: 0.08,
          top: TENT.pole,
        })),
      ),
      { at: [0, -1.25], half: [1.5, 0.35], top: 0.72 }, // the table
    ],
    crew: tentCrew,
  }),
  ccsg: venue({
    floor: PAVILION.floor,
    footprint: 3.4,
    door: doorAt(0, PAVILION.radius - 0.1),
    sign: [2, PAVILION.radius + 0.5],
    base: [
      { at: [0, 0], radius: PAVILION.radius, top: PAVILION.floor },
      ...steps(0, PAVILION.radius - 0.1, PAVILION.floor),
    ],
    props: [
      ...PAVILION_COLUMNS.map((a) => ({
        at: [Math.sin(a) * 2.2, Math.cos(a) * 2.2] as [number, number],
        radius: 0.2,
        top: PAVILION.column,
      })),
      { at: [0, -0.4], radius: 0.65, top: 0.72 }, // the round table
    ],
    crew: pavilionCrew,
  }),
  pickleball: venue({
    floor: GAZEBO.floor,
    footprint: 3.9,
    door: doorAt(GAZEBO.x, GAZEBO.radius - 0.1),
    sign: [-0.2, 3.4],
    base: [
      { at: [GAZEBO.x, 0], radius: GAZEBO.radius, top: GAZEBO.floor },
      ...steps(GAZEBO.x, GAZEBO.radius - 0.1, GAZEBO.floor).map((s) =>
        "half" in s ? { ...s, half: [0.6, s.half[1]] as [number, number] } : s,
      ),
      // The court, a low step up, and its net across the middle.
      { at: [COURT.x, 0], half: COURT.half, top: COURT_TOP },
      {
        at: [COURT.x, 0],
        half: [COURT.half[0] + 0.1, 0.04],
        top: COURT.net + COURT_TOP,
      },
    ],
    props: [
      ...GAZEBO_POSTS.map((a) => ({
        at: [GAZEBO.x + Math.sin(a) * POST_RING, Math.cos(a) * POST_RING] as [
          number,
          number,
        ],
        radius: 0.09,
        top: GAZEBO.post,
      })),
      ...gazeboRails().map((rail) => ({
        at: rail.at,
        half: [rail.length / 2, 0.05] as [number, number],
        turn: rail.turn,
        top: 0.85,
      })),
    ],
    crew: courtCrew,
  }),
  "math-ta": venue({
    floor: CLASSROOM.floor,
    footprint: 3.4,
    door: doorAt(0, CLASSROOM.half[1]),
    sign: [2.1, CLASSROOM.half[1] + 0.8],
    base: deck(CLASSROOM.half, CLASSROOM.floor),
    props: [
      // The back wall, with the chalkboard, and low side walls.
      { at: [0, 0.08 - CLASSROOM.half[1]], half: [CLASSROOM.half[0], 0.1], top: CLASSROOM.wall + 1.3 },
      { at: [0.07 - CLASSROOM.half[0], 0], half: [0.08, CLASSROOM.half[1]], top: 1.15 },
      { at: [CLASSROOM.half[0] - 0.07, 0], half: [0.08, CLASSROOM.half[1]], top: 1.15 },
      { at: [0.1 - CLASSROOM.half[0], CLASSROOM.half[1] - 0.1], radius: 0.12, top: CLASSROOM.wall },
      { at: [CLASSROOM.half[0] - 0.1, CLASSROOM.half[1] - 0.1], radius: 0.12, top: CLASSROOM.wall },
      // The students' desks, and the teacher's.
      { at: [-0.85, 0.3], half: [0.4, 0.25], top: 0.62 },
      { at: [0.85, 0.3], half: [0.4, 0.25], top: 0.62 },
      { at: [1.25, -1.15], half: [0.55, 0.3], top: 0.75 },
    ],
    crew: classCrew,
  }),
  "behrend-sga": venue({
    floor: HALL.floor,
    footprint: 3.4,
    door: doorAt(0, HALL.half[1]),
    sign: [2.2, HALL.half[1] + 0.8],
    base: deck(HALL.half, HALL.floor),
    props: [
      { at: [0, 0.08 - HALL.half[1]], half: [HALL.half[0], 0.1], top: HALL.wall + 1.3 },
      // Columns along the front, and down the sides.
      ...[-2.25, -1.0, 1.0, 2.25].map((x) => ({
        at: [x, HALL.half[1] - 0.2] as [number, number],
        radius: 0.17,
        top: HALL.wall,
      })),
      ...[-2.25, 2.25].map((x) => ({
        at: [x, -0.2] as [number, number],
        radius: 0.17,
        top: HALL.wall,
      })),
      { at: [0, -1.05], half: [0.4, 0.25], top: 1.05 }, // the podium
      // Two rows of benches, an aisle up the middle.
      ...[0.3, 1.1].flatMap((z) =>
        [-1.2, 1.2].map((x) => ({
          at: [x, z + 0.05] as [number, number],
          half: [0.7, 0.2] as [number, number],
          top: 0.42,
        })),
      ),
    ],
    crew: hallCrew,
  }),
  gym: venue({
    floor: YARD.floor,
    footprint: 3.4,
    door: doorAt(0, YARD.half[1]),
    sign: [2.2, YARD.half[1] + 0.8],
    base: deck(YARD.half, YARD.floor),
    props: [
      ...[-0.65, 0.65].map((dx) => ({
        at: [RIG[0] + dx, RIG[1]] as [number, number],
        radius: 0.08,
        top: PULLUP_BAR + 0.1,
      })),
      { at: [BENCH[0], BENCH[1] - 0.15], half: [0.62, 0.75], top: 1.2 },
      { at: [2.15, 0.5], half: [0.22, 0.55], top: 0.7 }, // dumbbells
    ],
    crew: yardCrew,
  }),
};
