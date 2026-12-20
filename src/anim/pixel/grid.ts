// Tiny pixel-art toolkit shared by the sprites: draw on a W x H grid of palette
// indices (0 = transparent), add a 1-px outline, and turn a grid into one
// run-length SVG path per palette index. Pure and deterministic.

export interface PixelGrid {
  w: number; h: number; g: Uint8Array;
  px(x: number, y: number, c: number): void;
  rect(x0: number, y0: number, x1: number, y1: number, c: number): void;
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, yMin?: number): void;
  line(x0: number, y0: number, x1: number, y1: number, c: number, w?: number): void;
  /** Transparent pixels touching a filled one (4-neighbourhood) become `c`. */
  outline(c: number): void;
}

export function pixelGrid(w: number, h: number): PixelGrid {
  const g = new Uint8Array(w * h);
  const px = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = c;
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, c: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(x, y, c);
  };
  return {
    w, h, g, px, rect,
    ellipse(cx, cy, rx, ry, c, yMin = -1) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        if (y < yMin) continue;
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x - cx) / (rx + 0.35), ny = (y - cy) / (ry + 0.35);
          if (nx * nx + ny * ny <= 1) px(x, y, c);
        }
      }
    },
    line(x0, y0, x1, y1, c, lw = 1) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
        rect(x, y, x + lw - 1, y, c);
      }
    },
    outline(c) {
      const src = g.slice();
      const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x] !== 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!src[y * w + x] && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g[y * w + x] = c;
      }
    },
  };
}

/** One run-length path per palette index ("M x y h n v1 h-n z" per run); index 0 is left empty. */
export function gridPaths(g: Uint8Array, w: number, h: number, nColors: number): string[] {
  const out: string[] = Array.from({ length: nColors }, () => '');
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const c = g[y * w + x];
      let e = x + 1;
      while (e < w && g[y * w + e] === c) e++;
      if (c) out[c] += `M${x} ${y}h${e - x}v1h${x - e}z`;
      x = e;
    }
  }
  return out;
}

/** A still as standalone SVG markup, crisp at any integer scale. */
export function gridSvg(paths: string[], colors: string[], w: number, h: number, opts: { title?: string; cls?: string } = {}): string {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"${opts.cls ? ` class="${opts.cls}"` : ''}${opts.title ? ` role="img" aria-label="${opts.title}"` : ' aria-hidden="true"'}>`;
  paths.forEach((d, i) => { if (d) s += `<path fill="${colors[i]}" d="${d}"/>`; });
  return s + '</svg>';
}
