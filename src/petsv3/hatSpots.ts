/**
 * Where a festival hat sits on each v3 drawing. This belongs to the pet drawings, not to any
 * hat: a new hat (src/festive) is placed on these same lines, so swapping the hat art never needs
 * them touched.
 */
import type { FrameId } from './art';

/**
 * Where the hat brim goes on each drawing, in that drawing's art units: [x1, y1, x2, y2], from the
 * back of the head (or the viewer's left, on the front views) to the forehead. The hat is placed
 * on that line — its middle, its slant and its width — so it fits the head in every pose.
 * Marked by hand on each drawing (`?poses&frames&calib`). Frames without an entry wear no hat
 * (it fades with the drawing).
 */
export const HAT: Record<'cat' | 'dog', Partial<Record<FrameId, [number, number, number, number]>>> = {
  cat: {
    sit: [574, 287, 1090, 342],
    stand: [1309, 280, 1798, 359],
    walk: [1291, 306, 1808, 375],
    happy: [781, 279, 1462, 247],
    curious: [208, 525, 882, 316],
    aloof: [362, 354, 973, 252],
    sleep: [208, 477, 924, 279],
    front: [504, 718, 1110, 658],
    walkFront: [737, 1535, 1927, 1510],
    walkA: [1158, 243, 1574, 293],
    walkB: [1096, 256, 1513, 294],
    walkC: [1096, 246, 1512, 292],
    walkFrontMid: [312, 689, 826, 671],
    drink: [1450, 425, 1897, 384],
    tiptoe: [534, 281, 1081, 211],
    lie: [950, 317, 1501, 271],
    tired: [1185, 286, 1659, 228],
    stretch: [1095, 945, 1690, 870],
    swat: [1266, 406, 1792, 348],
  },
  dog: {
    sit: [975, 295, 1544, 260],
    stand: [1258, 294, 1890, 253],
    walk: [1354, 308, 1991, 252],
    happy: [1069, 792, 1795, 674],
    curious: [371, 425, 1167, 252],
    zoned: [466, 334, 1262, 265],
    sleep: [152, 408, 972, 200],
    front: [133, 328, 1109, 328],
    walkFront: [412, 1236, 1944, 1236],
    walkA: [1054, 273, 1569, 238],
    walkB: [932, 266, 1468, 237],
    walkC: [1053, 279, 1574, 250],
    walkFrontMid: [187, 275, 922, 275],
    drink: [1380, 923, 1865, 1072],
    tiptoe: [523, 370, 1172, 184],
    lie: [1253, 663, 1907, 626],
    tired: [1807, 209, 2364, 289],
  },
};

/** Drawings where the face looks at you (or nearly): they wear an outfit's `hatFront`, if it has one. */
export const FACING_YOU: Record<'cat' | 'dog', FrameId[]> = {
  cat: ['front', 'walkFront', 'walkFrontMid', 'happy', 'curious'],
  dog: ['front', 'walkFront', 'walkFrontMid', 'happy', 'curious', 'zoned'],
};
