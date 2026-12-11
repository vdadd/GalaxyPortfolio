import { CanvasTexture, SRGBColorSpace } from "three";

// Fonts every computer already has, so nothing extra downloads.
const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

export type SignStyle = {
  width: number; // canvas size, in pixels
  height: number;
  background: string;
  ink: string; // color of the words and the border
};

/**
 * Paint lines of words onto a canvas and turn it into a texture, so a
 * 3D sign can show text without loading a font file. The first line
 * is the big title; any others are smaller. A line too wide for the
 * sign shrinks until it fits.
 */
export function textTexture(lines: string[], style: SignStyle) {
  const { width, height } = style;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = style.background;
    ctx.fillRect(0, 0, width, height);
    // A thin border, like a frame carved into the wood.
    const edge = height * 0.06;
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = height * 0.03;
    ctx.strokeRect(edge, edge, width - edge * 2, height - edge * 2);

    // The title gets twice the room of each smaller line.
    const shares = lines.map((_, i) => (i === 0 ? 2 : 1));
    const total = shares.reduce((sum, share) => sum + share, 0);
    const room = height - edge * 4;
    let top = edge * 2;
    ctx.fillStyle = style.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => {
      const row = (room * shares[i]) / total;
      let size = row * 0.75;
      ctx.font = `bold ${size}px ${FONT}`;
      const fit = (width - edge * 6) / ctx.measureText(line).width;
      if (fit < 1) {
        size *= fit;
        ctx.font = `bold ${size}px ${FONT}`;
      }
      ctx.fillText(line, width / 2, top + row / 2);
      top += row;
    });
  }
  const texture = new CanvasTexture(canvas);
  // The canvas holds ordinary screen colors. Saying so keeps them
  // from looking washed out.
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4; // stays sharp when seen at an angle
  return texture;
}
