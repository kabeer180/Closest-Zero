export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
