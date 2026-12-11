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
    { direction: [0.36, -0.48, 0.8], size: 3.8 },
    { direction: [0.03, 0.99, -0.13], size: 3.8 },
  ],
  about: [{ direction: [-0.79, 0.07, 0.61], size: 3 }],
  projects: [
    { direction: [-0.25, -0.34, 0.91], size: 3.8 },
    { direction: [-0.98, 0.15, 0.15], size: 3.8 },
  ],
  experience: [
    { direction: [0.27, -0.53, 0.81], size: 3 },
    { direction: [0.96, 0.28, 0.06], size: 3 },
  ],
  interests: [{ direction: [0.55, -0.76, 0.33], size: 3 }],
};
