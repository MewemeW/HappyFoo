// Bundle with esbuild --bundle --platform=node --define:import.meta.env.DEV=false
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, type AppData } from '../src/engine/store';
import { setLang } from '../src/i18n';
import { computeCountdown, monthDiaryProgress, monthHeroMap, packBentoMonth, type BentoTile } from '../src/ui/calBento';

function makeData(patch?: Partial<AppData['settings']>): AppData {
  return {
    v: 2,
    setupDone: true,
    settings: { ...DEFAULT_SETTINGS, ...(patch ?? {}) },
    todos: {},
    events: [],
    diary: {},
    stats: {},
    briefsSeen: [],
  };
}

function assertPerfectGrid(y: number, m: number, data: AppData) {
  const heroes = monthHeroMap(data, y, m);
  const packed = packBentoMonth(y, m, heroes);
  assert(packed.rows >= 5 && packed.rows <= 7, `${y}-${m} rows=${packed.rows}`);

  const seen = Array.from({ length: packed.rows }, () => Array<number>(7).fill(0));
  for (const tile of packed.tiles) {
    assert(tile.col >= 0 && tile.col + tile.colSpan <= 7, `out of col bounds ${JSON.stringify(tile)}`);
    assert(tile.row >= 0 && tile.row + tile.rowSpan <= packed.rows, `out of row bounds ${JSON.stringify(tile)}`);
    for (let dr = 0; dr < tile.rowSpan; dr++) {
      for (let dc = 0; dc < tile.colSpan; dc++) {
        seen[tile.row + dr][tile.col + dc] += 1;
      }
    }
  }
  for (let r = 0; r < packed.rows; r++) {
    for (let c = 0; c < 7; c++) {
      assert.equal(seen[r][c], 1, `${y}-${m} cell (${r},${c}) covered ${seen[r][c]} times`);
    }
  }

  // Every day 1..daysInMonth appears exactly once, in chronological order
  const daysInMonth = new Date(y, m, 0).getDate();
  const inMonth = packed.tiles.filter((t): t is Extract<BentoTile, { kind: 'day' }> => t.kind === 'day' && !t.out);
  assert.equal(inMonth.length, daysInMonth, `${y}-${m} day count`);
  for (let i = 0; i < daysInMonth; i++) {
    assert.equal(inMonth[i].day, i + 1, `${y}-${m} day order at index ${i}`);
  }
  return packed;
}

// 1. All 24 months of 2026-2027 (CN default, CN with Valentine + Halloween marked, and US)
for (const lang of ['zh', 'en'] as const) {
  setLang(lang);
  const configs = [
    makeData(),
    makeData({ marked: { 'INTL:情人节': 'show', 'INTL:万圣节': 'show', 'INTL:平安夜': 'show' } }),
    makeData({ countries: ['US'], mainCountry: 'US' }),
  ];
  for (const data of configs) {
    for (const y of [2026, 2027]) {
      for (let m = 1; m <= 12; m++) {
        assertPerfectGrid(y, m, data);
      }
    }
  }
}

// 2. Verify iconic hero pairs sit side-by-side as 2×2 tiles
setLang('zh');
{
  const data = makeData();
  const dec = assertPerfectGrid(2026, 12, data);
  const eve = dec.tiles.find((t) => t.kind === 'day' && t.key === '2026-12-24');
  const xmas = dec.tiles.find((t) => t.kind === 'day' && t.key === '2026-12-25');
  assert(eve && eve.kind === 'day' && eve.colSpan === 2 && eve.rowSpan === 2 && eve.hero?.theme === 'christmas-eve');
  assert(xmas && xmas.kind === 'day' && xmas.colSpan === 2 && xmas.rowSpan === 2 && xmas.hero?.theme === 'christmas');
  assert.equal(eve.row, xmas.row, 'Christmas Eve and Christmas sit on the same row');
  assert.equal(eve.col + 2, xmas.col, 'Christmas Eve and Christmas sit side by side');

  const jan = assertPerfectGrid(2027, 1, data);
  const ny = jan.tiles.find((t) => t.kind === 'day' && t.key === '2027-01-01');
  assert(ny && ny.kind === 'day' && ny.colSpan === 2 && ny.rowSpan === 2 && ny.hero?.theme === 'newyear');

  const feb = assertPerfectGrid(2027, 2, data);
  const cnyEve = feb.tiles.find((t) => t.kind === 'day' && t.key === '2027-02-05');
  const cny = feb.tiles.find((t) => t.kind === 'day' && t.key === '2027-02-06');
  assert(cnyEve && cnyEve.kind === 'day' && cnyEve.colSpan === 2 && cnyEve.rowSpan === 2 && cnyEve.hero?.theme === 'cny-eve');
  assert(cny && cny.kind === 'day' && cny.colSpan === 2 && cny.rowSpan === 2 && cny.hero?.theme === 'cny');
  assert.equal(cnyEve.row, cny.row, 'CNY Eve and CNY sit on the same row');
  assert.equal(cnyEve.col + 2, cny.col, 'CNY Eve and CNY sit side by side');
}

// 3. Countdown: active workday -> offwork, toggle -> festival, festival day -> celebrate
{
  const data = makeData();
  const workNow = new Date(2026, 11, 17, 17, 45, 15).getTime(); // 2026-12-17 Thu 17:45:15, workEnd 18:00
  const cdWork = computeCountdown(data, '2026-12-17', workNow, 'auto');
  assert.equal(cdWork.kind, 'offwork');
  assert.equal(cdWork.canToggle, true);
  assert.deepEqual(cdWork.parts, [
    { value: '00', unit: 'h' },
    { value: '14', unit: 'm' },
    { value: '45', unit: 's' },
  ]);

  const cdFest = computeCountdown(data, '2026-12-17', workNow, 'festival');
  assert.equal(cdFest.kind, 'festival');
  assert.equal(cdFest.caption, '距离平安夜');

  const xmasNow = new Date(2026, 11, 25, 10, 0, 0).getTime();
  const cdToday = computeCountdown(data, '2026-12-25', xmasNow, 'festival');
  assert.equal(cdToday.celebrate, '圣诞节快乐');
}

// 4. Monthly diary progress
{
  const data = makeData();
  data.diary['2026-12-01'] = { date: '2026-12-01', versions: [{ mood: 1, note: 'hi', savedAt: 1 }] };
  data.diary['2026-12-17'] = { date: '2026-12-17', versions: [{ mood: 2, note: '', savedAt: 2 }] };
  assert.deepEqual(monthDiaryProgress(data, 2026, 12, '2026-12-17'), { done: 2, total: 17, future: false });
  assert.deepEqual(monthDiaryProgress(data, 2027, 1, '2026-12-17'), { done: 0, total: 31, future: true });
  assert.deepEqual(monthDiaryProgress(data, 2026, 11, '2026-12-17'), { done: 0, total: 30, future: false });
}

console.log('bento-calendar tests passed');
