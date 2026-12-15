import a_mitten_sit from '../../design/v3/traced/mitten-sit.svg?raw';
import a_mitten_stand from '../../design/v3/traced/mitten-stand.svg?raw';
import a_mitten_walk from '../../design/v3/traced/mitten-walk.svg?raw';
import a_mitten_happy from '../../design/v3/traced/mitten-happy.svg?raw';
import a_mitten_curious from '../../design/v3/traced/mitten-curious.svg?raw';
import a_mitten_aloof from '../../design/v3/traced/mitten-aloof.svg?raw';
import a_mitten_sleep from '../../design/v3/traced/mitten-sleep.svg?raw';
import a_mitten from '../../design/v3/traced/mitten.svg?raw';
import a_mitten_walk_front from '../../design/v3/traced/mitten-walk-front.svg?raw';
import a_bingo_sit from '../../design/v3/traced/bingo-sit.svg?raw';
import a_bingo_stand from '../../design/v3/traced/bingo-stand.svg?raw';
import a_bingo_walk from '../../design/v3/traced/bingo-walk.svg?raw';
import a_bingo_happy from '../../design/v3/traced/bingo-happy.svg?raw';
import a_bingo_curious from '../../design/v3/traced/bingo-curious.svg?raw';
import a_bingo_zoned from '../../design/v3/traced/bingo-zoned.svg?raw';
import a_bingo_sleep from '../../design/v3/traced/bingo-sleep.svg?raw';
import a_bingo from '../../design/v3/traced/bingo.svg?raw';
import a_bingo_walk_front from '../../design/v3/traced/bingo-walk-front.svg?raw';
import a_mitten_walk_a from '../../design/v3/traced/mitten-walk-a.svg?raw';
import a_mitten_walk_b from '../../design/v3/traced/mitten-walk-b.svg?raw';
import a_mitten_walk_c from '../../design/v3/traced/mitten-walk-c.svg?raw';
import a_mitten_walk_front_mid from '../../design/v3/traced/mitten-walk-front-mid.svg?raw';
import a_mitten_drink from '../../design/v3/traced/mitten-drink.svg?raw';
import a_mitten_tiptoe from '../../design/v3/traced/mitten-tiptoe.svg?raw';
import a_mitten_lie from '../../design/v3/traced/mitten-lie.svg?raw';
import a_mitten_tired from '../../design/v3/traced/mitten-tired.svg?raw';
import a_mitten_stretch from '../../design/v3/traced/mitten-stretch.svg?raw';
import a_mitten_swat from '../../design/v3/traced/mitten-swat.svg?raw';
import a_bingo_walk_a from '../../design/v3/traced/bingo-walk-a.svg?raw';
import a_bingo_walk_b from '../../design/v3/traced/bingo-walk-b.svg?raw';
import a_bingo_walk_c from '../../design/v3/traced/bingo-walk-c.svg?raw';
import a_bingo_walk_front_mid from '../../design/v3/traced/bingo-walk-front-mid.svg?raw';
import a_bingo_drink from '../../design/v3/traced/bingo-drink.svg?raw';
import a_bingo_tiptoe from '../../design/v3/traced/bingo-tiptoe.svg?raw';
import a_bingo_lie from '../../design/v3/traced/bingo-lie.svg?raw';
import a_bingo_tired from '../../design/v3/traced/bingo-tired.svg?raw';

/**
 * The approved v3 artwork (design/v3/traced): one traced SVG per pose. Lines are `currentColor`
 * (they follow the ink colour), bodies are paper white. All side-view poses share one scale and
 * face right. `ground` and `feet` (art units) plant the feet when frames are swapped; `nose` is
 * the front-most point of the face, for props held in the mouth.
 */
/** `walkFront`: walking straight towards you; `feet` is the centre line of the head, so the
 * mirrored frame (the other paw forward) keeps the head in place. */
export type FrameId =
  | 'sit' | 'stand' | 'walk' | 'walkFront' | 'happy' | 'curious' | 'aloof' | 'zoned' | 'sleep' | 'front'
  // second batch (design/v3/*-pose-sheet-*.png): walk cycles and the actions
  | 'walkA' | 'walkB' | 'walkC' | 'walkFrontMid' | 'drink' | 'tiptoe' | 'lie' | 'tired' | 'swat' | 'stretch';

/** Side walk frames are planted by the nose (the head stays level while the legs swap): the
 * feet anchor sits this far behind it, in art units at k = 1. */
const WALK_REACH = 1144;

/** A live eye (art units): the drawing has only the outline, the pupil is drawn in code so it can
 * look about. (cx, cy) is the eye centre, (ex, ey) how far the pupil centre may travel,
 * (ra, rb) the pupil's semi-axes and `ang` the slant of its long axis (degrees). (ux, uy) is
 * where the pupil sits in the original drawing, in units of (ex, ey). `hl` is a highlight
 * (dx, dy, r) that moves with the pupil; `clip` the eye opening (half-closed eyes). */
export interface Eye {
  cx: number;
  cy: number;
  ex: number;
  ey: number;
  ra: number;
  rb: number;
  ang: number;
  ux: number;
  uy: number;
  hl?: [number, number, number];
  clip?: string;
}

export interface Frame {
  /** inner SVG markup (the <g> with the fill and line paths) */
  inner: string;
  w: number;
  h: number;
  ground: number;
  feet: number;
  nose: [number, number];
  /** extra scale (the front views come from a different source image) */
  k: number;
  /** live pupils (only on drawings whose pupils were taken out) */
  eyes?: Eye[];
}

function frame(raw: string, ground: number, feet: number, nose: [number, number], k = 1, eyes?: Eye[]): Frame {
  const vb = raw.match(/viewBox="0 0 (\d+) (\d+)"/);
  const inner = raw
    .slice(raw.indexOf('>') + 1, raw.lastIndexOf('</svg>'))
    // the paper-white body is what you grab
    .replace(/<path fill="#fffdf8"/g, '<path class="fur" fill="#fffdf8"');
  return { inner, w: vb ? +vb[1] : 1000, h: vb ? +vb[2] : 1000, ground, feet, nose, k, eyes };
}

export const ART: Record<'cat' | 'dog', Partial<Record<FrameId, Frame>>> = {
  cat: {
    sit: frame(a_mitten_sit, 1849, 514, [1364, 704]),
    stand: frame(a_mitten_stand, 1872, 1069, [2176, 708]),
    walk: frame(a_mitten_walk, 1777, 788, [1932, 588]),
    happy: frame(a_mitten_happy, 1980, 1039, [1788, 440]),
    curious: frame(a_mitten_curious, 2129, 507, [1292, 596]),
    aloof: frame(a_mitten_aloof, 2104, 389, [1296, 512]),
    sleep: frame(a_mitten_sleep, 1221, 958, [1756, 668]),
    // pupils drawn live (glances on the greeting and while sitting facing you)
    front: frame(a_mitten, 2149, 910, [1380, 948], 1, [
      { cx: 752.5, cy: 926, ex: 50.4, ey: 42.2, ra: 43.6, rb: 25.9, ang: 76.8, ux: 0.53, uy: -0.22 },
      { cx: 1048.5, cy: 851.5, ex: 36, ey: 37, ra: 43.2, rb: 23.2, ang: 77.8, ux: -0.05, uy: -0 },
    ]),
    walkFront: frame(a_mitten_walk_front, 3882, 1376, [1376, 2136], 0.555),
    walkA: frame(a_mitten_walk_a, 1478, 1825 - WALK_REACH / 1.2, [1825, 545], 1.2),
    walkB: frame(a_mitten_walk_b, 1479, 1746 - WALK_REACH / 1.2, [1746, 544], 1.2),
    walkC: frame(a_mitten_walk_c, 1477, 1763 - WALK_REACH / 1.2, [1763, 545], 1.2),
    walkFrontMid: frame(a_mitten_walk_front_mid, 1999, 568, [568, 812], 1.28),
    drink: frame(a_mitten_drink, 1001, 733, [2165, 707], 1.2),
    tiptoe: frame(a_mitten_tiptoe, 1984, 624, [1343, 458], 1.2),
    // pupils taken out of the drawing (design/v3 sheet unchanged): they follow the fish or the screen
    lie: frame(a_mitten_lie, 1415, 932, [1787, 615], 1.2, [
      { cx: 1242.6, cy: 586.2, ex: 52.4, ey: 34.8, ra: 51.7, rb: 28.6, ang: 80, ux: 0.6, uy: 0.75 },
      { cx: 1482.4, cy: 537.9, ex: 21, ey: 24.7, ra: 46.1, rb: 19.2, ang: 78.4, ux: 0.6, uy: 0.75 },
    ]),
    tired: frame(a_mitten_tired, 834, 1045, [1967, 475], 1.2, [
      { cx: 1440.5, cy: 536.5, ex: 75.6, ey: 0, ra: 38.5, rb: 38.5, ang: 0, ux: 0.76, uy: 0, clip: 'M1524 522 L1479 526 L1421 528 L1377 529 L1360 529 L1348 529 L1341 530 L1338 533 L1341 542 L1352 568 L1371 587 L1398 603 L1427 611 L1459 610 L1483 604 L1500 595 L1516 581 L1526 570 L1533 556 L1539 541 L1542 530 L1544 522 L1543 520 L1538 520 L1524 522Z' },
      { cx: 1712.5, cy: 501.5, ex: 29.8, ey: 0, ra: 29.5, rb: 29.5, ang: 0, ux: 0.55, uy: 0, clip: 'M1756 482 L1736 487 L1698 496 L1669 503 L1663 506 L1665 514 L1670 527 L1673 534 L1678 540 L1687 550 L1696 556 L1707 560 L1716 561 L1724 559 L1741 549 L1756 524 L1764 487 L1764 482 L1764 480 L1764 479 L1762 480 L1758 481Z' },
    ]),
    stretch: frame(a_mitten_stretch, 1664, 1235, [2149, 1534], 1.2),
    swat: frame(a_mitten_swat, 1250, 978, [2067, 654], 1.2),
  },
  dog: {
    sit: frame(a_bingo_sit, 1945, 918, [1744, 572]),
    stand: frame(a_bingo_stand, 1972, 1326, [2072, 564]),
    walk: frame(a_bingo_walk, 1931, 1390, [2172, 608]),
    happy: frame(a_bingo_happy, 1934, 1576, [1980, 1084]),
    curious: frame(a_bingo_curious, 2128, 955, [1272, 716]),
    zoned: frame(a_bingo_zoned, 2032, 803, [1340, 700]),
    sleep: frame(a_bingo_sleep, 1105, 1441, [1944, 628]),
    front: frame(a_bingo, 2181, 710, [1188, 404], 0.88, [
      { cx: 415.3, cy: 625, ex: 41, ey: 16, ra: 58.9, rb: 54, ang: 115.4, ux: 0, uy: 0, hl: [13.9, -14, 12.1] },
      { cx: 775.1, cy: 689.3, ex: 42, ey: 17, ra: 60, rb: 55.2, ang: 95, ux: 0, uy: 0, hl: [-8.8, -17.9, 12.6] },
    ]),
    walkFront: frame(a_bingo_walk_front, 3920, 1208, [1160, 2164], 0.523),
    walkA: frame(a_bingo_walk_a, 1635, 1746 - WALK_REACH / 1.2, [1746, 559], 1.2),
    walkB: frame(a_bingo_walk_b, 1591, 1620 - WALK_REACH / 1.2, [1620, 557], 1.2),
    walkC: frame(a_bingo_walk_c, 1631, 1751 - WALK_REACH / 1.2, [1751, 556], 1.2),
    walkFrontMid: frame(a_bingo_walk_front_mid, 1753, 562, [562, 720], 1.16),
    drink: frame(a_bingo_drink, 1647, 1079, [1955, 1103], 1.12),
    tiptoe: frame(a_bingo_tiptoe, 2158, 719, [1391, 527], 1.12),
    lie: frame(a_bingo_lie, 1460, 1080, [1952, 898], 1.12, [
      { cx: 1705.9, cy: 966.5, ex: 29.7, ey: 19.1, ra: 66, rb: 54.5, ang: 82.5, ux: 0.5, uy: 0.35 },
      { cx: 1900.5, cy: 905.3, ex: 24.4, ey: 10.1, ra: 54.3, rb: 28.8, ang: 80.3, ux: 0.5, uy: 0.35 },
    ]),
    // half-moon eyes: the lid line is drawn, the dark half below it slides along the lid
    tired: frame(a_bingo_tired, 1006, 1554, [2424, 612], 1.12, [
      { cx: 2022.5, cy: 623, ex: 34.1, ey: 0, ra: 65.5, rb: 60, ang: 0, ux: 0.22, uy: 0, clip: 'M1945 641 L1951 636 L1957 635 L1963 634 L1969 633 L1975 632 L1981 631 L1987 630 L1993 629 L1999 628 L2005 628 L2011 627 L2017 626 L2023 625 L2029 623 L2035 621 L2041 620 L2047 619 L2053 617 L2059 615 L2065 615 L2071 613 L2077 611 L2083 609 L2089 607 L2095 605 L2100 695.5 L1945 695.5Z' },
      { cx: 2279.5, cy: 588, ex: 19.6, ey: 0, ra: 43, rb: 54, ang: 0, ux: -0.05, uy: 0, clip: 'M2235 592 L2241 586 L2247 586 L2253 586 L2259 586 L2265 587 L2271 587 L2277 587 L2283 587 L2289 587 L2295 586 L2301 586 L2307 585 L2313 585 L2319 585 L2324 638.0 L2235 638.0Z' },
    ]),
  },
};

/** View units per art unit: a sitting Mitten is about 145 units tall. */
export const ART_SCALE = 0.082;
