import { useFrame } from "@react-three/fiber";
import { updateAmbience } from "../utils/ambience";

/**
 * The outdoor sounds all around you: wind, leaves and birds (see
 * ambience.ts). Draws nothing; it just keeps them going every frame.
 * Player shows it, so it's always there while the game runs.
 */
export function Soundscape() {
  useFrame((_, delta) => updateAmbience(delta));
  return null;
}
