import { MeshStandardMaterial } from "three";

// One material per color, shared by every landmark that uses it.
const cache = new Map<string, MeshStandardMaterial>();

/** The shared flat-shaded (low-poly look, no shine) material. */
export function paint(color: string) {
  let material = cache.get(color);
  if (!material) {
    material = new MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.85,
    });
    cache.set(color, material);
  }
  return material;
}

export const PLASTER = paint("#f8ecd4"); // creamy walls
export const TIMBER = paint("#6e4528"); // dark beams and posts
export const WOOD = paint("#c08a52"); // boards and planks
export const STONE = paint("#b5aea2"); // bases and chimneys
export const THATCH = paint("#e8bb5c"); // straw roofs
export const DOOR = paint("#8d5a30");
export const IRON = paint("#3b3940"); // dark metal
export const METAL = paint("#a2a9b4"); // light metal: bars, posts
export const GOLD = paint("#f4c44e");

// Windows glow a little, as if a lamp is lit inside.
export const GLASS = new MeshStandardMaterial({
  color: "#ffe9a8",
  emissive: "#ffc94d",
  emissiveIntensity: 0.4,
  flatShading: true,
});
