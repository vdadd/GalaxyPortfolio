import { useFrame } from "@react-three/fiber";
import { updateAmbience } from "../utils/ambience";
import { updateMusic } from "../utils/music";

/**
 * The outdoor sounds all around you: wind, leaves and birds (see
 * ambience.ts), and the soundtrack (music.ts). Draws nothing; it just keeps them going every frame.
 * Player shows it, so it's always there while the game runs.
 */
export function Soundscape() {
  useFrame((_, delta) => {
    updateAmbience(delta);
    updateMusic();
  });
  return null;
}
