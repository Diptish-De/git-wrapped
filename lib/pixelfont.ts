/**
 * A chunky 5×7 pixel font, so the squares can spell numbers.
 * '#' is a lit pixel. Glyphs may be narrower than 5.
 */
const GLYPHS: Record<string, string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "#.#..", "..#..", "..#..", "..#..", "#####"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  ",": ["..", "..", "..", "..", ".#", ".#", "#."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "!": ["#", "#", "#", "#", "#", ".", "#"],
};

export const GLYPH_HEIGHT = 7;

export type PixelText = {
  /** Lit pixels, ordered left to right (column-major) so a build reads like writing. */
  pixels: { x: number; y: number }[];
  width: number;
  height: number;
};

export function textPixels(text: string, spacing = 1): PixelText {
  const pixels: { x: number; y: number }[] = [];
  let x = 0;
  const chars = [...text].filter((c) => GLYPHS[c]);
  chars.forEach((ch, i) => {
    const g = GLYPHS[ch];
    const w = g[0].length;
    for (let gx = 0; gx < w; gx++) {
      for (let gy = 0; gy < GLYPH_HEIGHT; gy++) {
        if (g[gy][gx] === "#") pixels.push({ x: x + gx, y: gy });
      }
    }
    x += w + (i < chars.length - 1 ? spacing : 0);
  });
  return { pixels, width: x, height: GLYPH_HEIGHT };
}

export const hasGlyph = (ch: string) => ch in GLYPHS;
