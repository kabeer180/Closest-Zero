import { describe, expect, it } from 'vitest';
import { LM, type Pt, type V2 } from './landmarks';
import { brightnessOf, checkFrame, measure, movement } from './checks';
import { affine3, alphaBox, applyAffine, bodyFrame, placeGarment, placeOutfit, type Box } from './warp';
import { fakeItem } from '../engine/testing';

/**
 * A made-up person standing in a frame: `top` and `height` are fractions of
 * the frame height, `turn` is how far they have turned to their own left
 * (radians). Proportions are a rough adult average.
 */
function person({ cx = 0.5, top = 0.08, height = 0.84, aspect = 0.75, turn = 0, vis = 1 } = {}): Pt[] {
  const lm: Pt[] = Array.from({ length: 33 }, () => ({ x: cx, y: top, z: 0, v: vis }));
  const H = height;
  const c = Math.cos(turn);
  const set = (i: number, half: number, yFrac: number, side: 1 | -1) => {
    // Person's left (side 1) is on the viewer's right: larger x.
    lm[i] = { x: cx + (side * half * H * c) / aspect, y: top + yFrac * H, z: -side * Math.sin(turn) * 0.1, v: vis };
  };
  lm[LM.nose] = { x: cx + (Math.sin(turn) * 0.06 * H) / aspect, y: top + 0.09 * H, z: -0.2, v: vis };
  set(LM.lShoulder, 0.115, 0.18, 1);
  set(LM.rShoulder, 0.115, 0.18, -1);
  set(LM.lElbow, 0.15, 0.33, 1);
  set(LM.rElbow, 0.15, 0.33, -1);
  set(LM.lWrist, 0.16, 0.47, 1);
  set(LM.rWrist, 0.16, 0.47, -1);
  set(LM.lHip, 0.08, 0.48, 1);
  set(LM.rHip, 0.08, 0.48, -1);
  set(LM.lKnee, 0.06, 0.72, 1);
  set(LM.rKnee, 0.06, 0.72, -1);
  set(LM.lAnkle, 0.06, 0.95, 1);
  set(LM.rAnkle, 0.06, 0.95, -1);
  set(LM.lHeel, 0.06, 0.98, 1);
  set(LM.rHeel, 0.06, 0.98, -1);
  set(LM.lFoot, 0.07, 1.0, 1);
  set(LM.rFoot, 0.07, 1.0, -1);
  return lm;
}

const OK_LIGHT = 140;

describe('Me-Model live checks', () => {
  it('passes a well-framed person facing the camera', () => {
    expect(checkFrame(person(), OK_LIGHT, 0.75, 'front')).toBe('ok');
  });

  it('asks for light first', () => {
    expect(checkFrame(person(), 30, 0.75, 'front')).toBe('tooDark');
    expect(checkFrame(person(), 240, 0.75, 'front')).toBe('tooBright');
  });

  it('notices when nobody (or only part of a body) is in view', () => {
    expect(checkFrame(null, OK_LIGHT, 0.75, 'front')).toBe('noPerson');
    expect(checkFrame(person({ vis: 0.2 }), OK_LIGHT, 0.75, 'front')).toBe('noPerson');
  });

  it('guides framing: head, feet, distance, centre', () => {
    expect(checkFrame(person({ top: -0.1 }), OK_LIGHT, 0.75, 'front')).toBe('showHead');
    expect(checkFrame(person({ top: 0.3 }), OK_LIGHT, 0.75, 'front')).toBe('showFeet');
    expect(checkFrame(person({ top: -0.2, height: 1.4 }), OK_LIGHT, 0.75, 'front')).toBe('stepBack');
    expect(checkFrame(person({ top: 0.3, height: 0.4 }), OK_LIGHT, 0.75, 'front')).toBe('comeCloser');
    expect(checkFrame(person({ cx: 0.85 }), OK_LIGHT, 0.75, 'front')).toBe('centre');
  });

  it('wants the front photo square on', () => {
    expect(checkFrame(person({ turn: Math.PI / 4 }), OK_LIGHT, 0.75, 'front')).toBe('faceFront');
  });

  it('wants the second photo turned a little to the left, judged against the front photo', () => {
    const front = measure(person(), 0.75).ratio;
    expect(front).toBeCloseTo(0.767, 2);
    expect(checkFrame(person({ turn: Math.PI / 4 }), OK_LIGHT, 0.75, 'side', front)).toBe('ok');
    expect(checkFrame(person({ turn: 0.2 }), OK_LIGHT, 0.75, 'side', front)).toBe('turnLeft');
    // Turning to the right instead doesn't count: the prompt asked for left.
    expect(checkFrame(person({ turn: -Math.PI / 4 }), OK_LIGHT, 0.75, 'side', front)).toBe('turnLeft');
    expect(checkFrame(person({ turn: 1.5 }), OK_LIGHT, 0.75, 'side', front)).toBe('turnLess');
  });

  it('measures movement between frames', () => {
    expect(movement(person(), person())).toBe(0);
    expect(movement(person(), person({ cx: 0.55 }))).toBeCloseTo(0.05, 6);
    expect(movement(null, person())).toBe(1);
  });

  it('measures brightness', () => {
    expect(brightnessOf(new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]))).toBeCloseTo(255);
    expect(brightnessOf(new Uint8ClampedArray([0, 0, 0, 255]))).toBe(0);
  });
});

const close = (a: V2, b: V2, tol = 1e-6) => {
  expect(a[0]).toBeCloseTo(b[0], -Math.log10(tol));
  expect(a[1]).toBeCloseTo(b[1], -Math.log10(tol));
};

describe('affine3', () => {
  it('moves three points exactly onto three others', () => {
    const src = [[0, 0], [10, 0], [0, 20]] as const;
    const dst = [[5, 5], [25, 15], [-5, 45]] as const;
    const m = affine3(src, dst)!;
    src.forEach((p, i) => close(applyAffine(m, p), dst[i]!));
  });

  it('recovers a known transform', () => {
    const m0 = [1.3, 0.2, -0.4, 0.9, 12, -7] as const;
    const src = [[3, 4], [50, 9], [17, 60]] as const;
    const m = affine3(src, [applyAffine(m0, src[0]), applyAffine(m0, src[1]), applyAffine(m0, src[2])])!;
    m.forEach((v, i) => expect(v).toBeCloseTo(m0[i]!, 6));
  });

  it('refuses points in a line', () => {
    expect(affine3([[0, 0], [1, 1], [2, 2]], [[0, 0], [1, 0], [0, 1]])).toBeNull();
  });
});

describe('garment placement on the body', () => {
  const W = 750;
  const H = 1000;
  const body = bodyFrame(person(), W, H);
  const box: Box = { x: 10, y: 10, w: 400, h: 500 };

  it('reads the body directions', () => {
    close(body.across, [1, 0]);
    close(body.down, [0, 1]);
    expect(body.torso).toBeCloseTo(0.3 * 0.84 * H, 6);
  });

  it('puts a T-shirt on the shoulders with the hem just below the hips', () => {
    const [s] = placeGarment(fakeItem('t', 'tshirt', 'navy'), box, body);
    const rSeam = applyAffine(s!.m, [box.x + 0.27 * box.w, box.y + 0.06 * box.h]);
    const lSeam = applyAffine(s!.m, [box.x + 0.73 * box.w, box.y + 0.06 * box.h]);
    const hem = applyAffine(s!.m, [box.x + 0.5 * box.w, box.y + box.h]);
    // The wearer's right seam is on the viewer's left, a little outside and above the joint.
    expect(rSeam[0]).toBeLessThan(body.rShoulder[0]);
    expect(lSeam[0]).toBeGreaterThan(body.lShoulder[0]);
    expect(rSeam[1]).toBeLessThan(body.rShoulder[1]);
    close(hem, body.at(1.15));
  });

  it('gives a kurta a longer hem than a T-shirt', () => {
    const hemOf = (sub: string) => applyAffine(placeGarment(fakeItem('x', sub, 'white'), box, body)[0]!.m, [box.x + box.w / 2, box.y + box.h])[1];
    expect(hemOf('kurta')).toBeGreaterThan(hemOf('tshirt') + 0.15 * body.torso * 2);
  });

  it('splits trousers so each leg follows its own leg', () => {
    const steps = placeGarment(fakeItem('j', 'jeans', 'blue'), box, body);
    expect(steps).toHaveLength(2);
    expect(steps[0]!.src.w).toBe(box.w / 2);
    close(applyAffine(steps[0]!.m, [box.x + 0.25 * box.w, box.y + box.h]), body.leg('r', 3.02));
    close(applyAffine(steps[1]!.m, [box.x + 0.75 * box.w, box.y + box.h]), body.leg('l', 3.02));
    // Shorts stop between hip and knee.
    const shorts = placeGarment(fakeItem('s', 'shorts', 'khaki'), box, body);
    const hemY = applyAffine(shorts[0]!.m, [box.x + 0.25 * box.w, box.y + box.h])[1];
    expect(hemY).toBeGreaterThan(body.leg('r', 1)[1]);
    expect(hemY).toBeLessThan(body.leg('r', 2)[1]);
  });

  it('stands shoes on the floor under the feet', () => {
    const [s] = placeGarment(fakeItem('f', 'sneakers', 'white'), { x: 0, y: 0, w: 300, h: 150 }, body);
    const bottom = applyAffine(s!.m, [150, 150]);
    expect(bottom[1]).toBeCloseTo(body.feetY + 0.03 * body.torso, 6);
    expect(bottom[0]).toBeCloseTo(body.feetMid[0], 6);
  });

  it('draws underneath first and leaves accessories out', () => {
    const steps = placeOutfit(
      [
        { item: fakeItem('layer', 'denimJacket', 'blue'), box },
        { item: fakeItem('acc', 'watch', 'black'), box },
        { item: fakeItem('top', 'tshirt', 'white'), box },
        { item: fakeItem('bottom', 'jeans', 'blue'), box },
        { item: fakeItem('shoes', 'sneakers', 'white'), box },
      ],
      body,
    );
    expect(steps.map((s) => s.itemId)).toEqual(['bottom', 'bottom', 'shoes', 'top', 'layer']);
  });

  it('narrows the garment when the person turns', () => {
    const turned = bodyFrame(person({ turn: Math.PI / 4 }), W, H);
    const width = (b: typeof body) => {
      const [s] = placeGarment(fakeItem('t', 'tshirt', 'navy'), box, b);
      return applyAffine(s!.m, [box.x + box.w, box.y])[0] - applyAffine(s!.m, [box.x, box.y])[0];
    };
    expect(width(turned)).toBeLessThan(width(body) * 0.8);
  });
});

describe('alphaBox', () => {
  it('finds the garment in a cut-out and rejects plain photos', () => {
    const w = 10;
    const h = 8;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 2; y <= 5; y++) for (let x = 3; x <= 6; x++) rgba[(y * w + x) * 4 + 3] = 255;
    expect(alphaBox(rgba, w, h)).toEqual({ x: 3, y: 2, w: 4, h: 4 });
    expect(alphaBox(new Uint8ClampedArray(w * h * 4).fill(255), w, h)).toBeNull();
  });
});
