type Vec3 = [number, number, number];

/**
 * A pond: where it lies, as a direction from its planet's center,
 * and about how far its shore is from its middle, in units. The
 * shore wanders in and out around that.
 */
export type PondSpot = { direction: Vec3; size: number };

// Each spot is in a hollow in the hills, on open ground clear of
// the landmarks, people and the Launch Star, mostly on the side you
// see. The ground is dug deeper there, the hollow fills with water,
// and paths bend round it.
export const PONDS: Record<string, PondSpot[]> = {
  welcome: [
    { direction: [0.37, -0.48, 0.8], size: 5 },
    { direction: [-0.85, -0.18, -0.5], size: 4.5 },
  ],
  projects: [
    { direction: [-0.25, -0.34, 0.91], size: 4.8 },
    { direction: [-0.98, 0.15, 0.15], size: 4.8 },
  ],
  experience: [
    { direction: [0.27, -0.53, 0.81], size: 3.8 },
    { direction: [0.96, 0.28, 0.06], size: 3.8 },
  ],
  interests: [{ direction: [0.55, -0.76, 0.33], size: 4 }],
};
