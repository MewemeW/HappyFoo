// Bundle with esbuild --bundle --platform=node --define:import.meta.env.DEV=false
import assert from 'node:assert/strict';
import { Brain, type Action } from '../src/engine/brain';
import { dayKey } from '../src/engine/dates';
import {
  activeShiftKey,
  isLunchAfterMidnight,
  isLunchOvernight,
  isLunchValid,
  isOvernight,
  isWorkHoursValid,
  lunchWindow,
  moveLunch,
  shiftKey,
  shiftWindow,
} from '../src/engine/schedule';
import { statusOf, Store } from '../src/engine/store';
import { setLang } from '../src/i18n';

const MIN = 60_000;
let real = 0;
Object.defineProperty(performance, 'now', { value: () => real, configurable: true });

function makeSetup(startDate: Date, patch?: Partial<Store['settings']>) {
  let simNow = startDate.getTime();
  const clock = { now: () => simNow };
  const store = new Store();
  if (patch) store.setSettings(patch);
  store.finishSetup(store.settings, dayKey(simNow), []);
  const brain = new Brain(clock, store);
  const advanceSim = (ms: number) => {
    simNow += ms;
  };
  const setSim = (d: Date) => {
    simNow = d.getTime();
  };
  return { brain, store, clock, advanceSim, setSim, getNow: () => simNow };
}

setLang('zh');

// ---------- 1. Schedule validation & moveLunch ----------
{
  // Day shift
  assert.equal(isWorkHoursValid('09:00', '18:00'), true);
  assert.equal(isOvernight('09:00', '18:00'), false);
  assert.equal(isLunchValid('09:00', '18:00', ['12:00', '13:30']), true);
  assert.equal(isLunchValid('09:00', '18:00', ['14:00', '12:00']), false);
  assert.equal(isLunchValid('09:00', '18:00', ['12:00', '12:00']), false);

  // Equal start/end is invalid
  assert.equal(isWorkHoursValid('17:00', '17:00'), false);
  assert.equal(isOvernight('17:00', '17:00'), false);
  assert.equal(shiftWindow('2026-06-12', '17:00', '17:00'), null);

  // Overnight shift 17:00–02:30
  assert.equal(isWorkHoursValid('17:00', '02:30'), true);
  assert.equal(isOvernight('17:00', '02:30'), true);
  assert.equal(isLunchValid('17:00', '02:30', ['12:00', '14:00']), true);
  assert.equal(isLunchOvernight('17:00', '02:30', ['12:00', '14:00']), false);
  assert.equal(isLunchAfterMidnight('17:00', '02:30', ['12:00', '14:00']), false);

  // Evening break, midnight-crossing break, post-midnight break
  assert.equal(isLunchValid('17:00', '02:30', ['21:00', '22:00']), true);
  assert.equal(isLunchValid('17:00', '02:30', ['23:30', '00:30']), true);
  assert.equal(isLunchOvernight('17:00', '02:30', ['23:30', '00:30']), true);
  assert.equal(isLunchValid('17:00', '02:30', ['23:00', '00:00']), true);
  assert.equal(isLunchOvernight('17:00', '02:30', ['23:00', '00:00']), true);
  assert.equal(isLunchValid('17:00', '02:30', ['00:30', '01:30']), true);
  assert.equal(isLunchAfterMidnight('17:00', '02:30', ['00:30', '01:30']), true);

  // Invalid reversed breaks on overnight shift
  assert.equal(isLunchValid('17:00', '02:30', ['01:00', '00:00']), false);
  assert.equal(isLunchValid('17:00', '02:30', ['22:00', '21:00']), false);
  assert.equal(isLunchValid('17:00', '02:30', ['14:00', '12:00']), false);
  assert.equal(isLunchValid('17:00', '02:30', ['23:00', '12:00']), false);
  assert.equal(lunchWindow('2026-06-12', '17:00', '02:30', ['22:00', '21:00']), null);

  // moveLunch preserves duration across midnight on overnight shifts
  assert.deepEqual(moveLunch(['12:00', '13:30'], '11:00', '09:00', '18:00'), ['11:00', '12:30']);
  assert.deepEqual(moveLunch(['22:00', '23:00'], '23:30', '17:00', '02:30'), ['23:30', '00:30']);
  assert.deepEqual(moveLunch(['23:30', '00:30'], '00:00', '17:00', '02:30'), ['00:00', '01:00']);
  assert.deepEqual(moveLunch(['12:00', '14:00'], '23:30', '17:00', '01:00'), ['23:30', '01:00']);
  assert.deepEqual(moveLunch(['21:00', '22:00'], '23:30', '18:00', '00:00'), ['23:30', '00:00']);

  console.log('1. Schedule validation & moveLunch passed');
}

// ---------- 2. Friday 17:00 → Saturday 02:30 overnight shift end-to-end ----------
{
  real = 0;
  // Friday 2026-06-12 16:30 (normal Mon–Fri week, outside festival countdowns)
  const { brain, store, advanceSim, setSim } = makeSetup(new Date(2026, 5, 12, 16, 30, 0), {
    workStart: '17:00',
    workEnd: '02:30',
    lunch: ['12:00', '14:00'],
    lunchRemind: false,
  });
  store.setTodos('2026-06-12', ['吃夜宵']);
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  assert.equal(brain.phase(new Date(2026, 5, 12, 16, 30, 0).getTime()), 'before');

  // Shift starts at 17:00
  setSim(new Date(2026, 5, 12, 17, 0, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'work');

  // Work past 22:00 (must stay 'work', never overridden by 'night', and reminders still fire)
  setSim(new Date(2026, 5, 12, 22, 30, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'work', 'night shift at 22:30 must stay in work phase');
  assert.equal(brain.getSnapshot().action?.kind, 'reminder', 'health reminders must still fire past 22:00 on night shift');
  brain.respond('skip');
  assert.equal(brain.getSnapshot().pose, 'idle', 'pet must stay awake (not sleep) at 22:30 on night shift');

  // Build active working streak & fightMin across midnight (23:40 → Sat 00:15)
  setSim(new Date(2026, 5, 12, 23, 40, 0));
  brain.tick();
  if (brain.getSnapshot().action?.kind === 'reminder') brain.respond('skip');
  const dueBeforeMidnight = brain.getSnapshot().nextDue.drink;
  for (let i = 0; i < 35; i++) {
    brain.input();
    real += 1000;
    advanceSim(MIN);
    brain.tick();
    if (brain.getSnapshot().action?.kind === 'reminder') brain.respond('skip');
  }
  // Now Saturday 2026-06-13 00:15 (calendar day is weekend Saturday, still Friday's shift!)
  assert.equal(brain.getSnapshot().phase, 'work', 'Saturday 00:15 during Friday shift must stay in work phase');
  assert(brain.getSnapshot().nextDue.drink === dueBeforeMidnight, 'health reminder timer must not reset at 00:00');
  assert(brain.getSnapshot().streakMin >= 35, 'streak must not reset at midnight during an overnight shift');
  assert(brain.getSnapshot().fightMin >= 25, 'fightMin must carry across midnight');
  assert(store.getSnapshot().stats['2026-06-12']?.fightMin >= 25, 'stats must be saved on Friday shift-day');
  assert.equal(store.getSnapshot().stats['2026-06-13'], undefined, 'stats must not spill onto Saturday');

  // activeShiftKey helper agrees with Brain during Saturday post-midnight tail
  const isWd = (k: string) => statusOf(store.getSnapshot(), k).workday;
  assert.equal(activeShiftKey(new Date(2026, 5, 13, 1, 0, 0).getTime(), '17:00', '02:30', isWd), '2026-06-12');
  assert.equal(activeShiftKey(new Date(2026, 5, 13, 2, 30, 0).getTime(), '17:00', '02:30', isWd), null);

  // Health reminder fires after midnight (past nextDue)
  brain.input();
  real += 1000;
  setSim(new Date(2026, 5, 13, 1, 30, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action?.kind, 'reminder', 'health reminder must fire during post-midnight shift hours');
  brain.respond('done');
  assert.equal(brain.getSnapshot().counts.drink, 1);
  assert.equal(store.getSnapshot().stats['2026-06-12']?.done.find((d) => d.id === 'drink')?.n, 1);

  // Saturday 02:15: offwork-pre fires with Friday's after-work plan (queueing behind any simultaneous reminder)
  setSim(new Date(2026, 5, 13, 2, 15, 0));
  brain.tick();
  if (brain.getSnapshot().action?.kind === 'reminder') brain.respond('skip');
  assert.equal(brain.getSnapshot().action?.kind, 'offwork-pre');
  assert(brain.getSnapshot().action?.lines?.some((l) => l.includes('吃夜宵')), 'offwork-pre must include Friday shift plans');
  brain.respond('ok');

  // Saturday 02:30: offwork fires with Friday's plan and full fightMin
  setSim(new Date(2026, 5, 13, 2, 30, 0));
  brain.tick();
  if (brain.getSnapshot().action?.kind === 'reminder') brain.respond('skip');
  assert.equal(brain.getSnapshot().action?.kind, 'offwork');
  assert(brain.getSnapshot().action?.lines?.some((l) => l.includes('吃夜宵')), 'offwork must include Friday shift plans');
  assert(brain.getSnapshot().action?.lines?.some((l) => l.includes('奋战')), 'offwork must include fight duration from across midnight');
  brain.respond('ok');
  assert.equal(brain.getSnapshot().diaryDue, '2026-06-12', 'mood diary card must open for Friday shift-day');
  brain.closeDiary();

  // Saturday 02:35: after shift ends → night; Saturday 07:00: after 05:30 rollover → weekend
  setSim(new Date(2026, 5, 13, 2, 35, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'night');
  setSim(new Date(2026, 5, 13, 7, 0, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'weekend');
  assert.equal(brain.getSnapshot().counts.drink, 0, 'counts reset after shift-day rollover');

  console.log('2. Friday → Saturday overnight shift end-to-end passed');
}

// ---------- 3. Non-workday overnight (Sunday night → Monday early morning) ----------
{
  real = 0;
  // Monday 2026-06-15 00:30 (Sunday 2026-06-14 was NOT a workday!)
  const { brain, setSim } = makeSetup(new Date(2026, 5, 15, 0, 30, 0), {
    workStart: '17:00',
    workEnd: '02:30',
    lunch: ['00:30', '01:30'],
    lunchRemind: true,
  });
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  assert.equal(brain.getSnapshot().phase, 'night', 'Monday 00:30 after Sunday day-off must NOT be work or lunch');
  brain.tick();
  setSim(new Date(2026, 5, 15, 2, 16, 0));
  brain.tick();
  setSim(new Date(2026, 5, 15, 2, 31, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action, null, 'no lunch or off-work notice after a Sunday day-off');
  assert.equal(alerts.length, 0);

  // Monday 07:00 → before; Monday 17:00 → work
  setSim(new Date(2026, 5, 15, 7, 0, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'before');
  setSim(new Date(2026, 5, 15, 17, 0, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'work');

  console.log('3. Non-workday Sunday → Monday early morning passed');
}

// ---------- 4. Midnight-crossing break (23:30–00:30) and post-midnight break (00:30–01:30) ----------
{
  real = 0;
  // Friday 2026-06-12 23:00 with break 23:30–00:30
  const { brain, setSim } = makeSetup(new Date(2026, 5, 12, 23, 0, 0), {
    workStart: '17:00',
    workEnd: '02:30',
    lunch: ['23:30', '00:30'],
    lunchRemind: true,
  });
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  // 23:30 → lunch phase + single eating reminder
  setSim(new Date(2026, 5, 12, 23, 30, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'lunch');
  assert.equal(brain.getSnapshot().action?.kind, 'lunch');
  assert.equal(alerts.length, 1);
  brain.respond('done');

  // Saturday 00:05 → still lunch, must NOT double-fire eating reminder at midnight
  setSim(new Date(2026, 5, 13, 0, 5, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'lunch');
  assert.equal(alerts.length, 1, 'eating reminder must not fire twice across midnight');

  // Saturday 00:30 → back to work and health timers reset
  const resumeAt = new Date(2026, 5, 13, 0, 30, 0);
  setSim(resumeAt);
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'work');
  assert.equal(brain.getSnapshot().nextDue.drink, resumeAt.getTime() + 45 * MIN);

  // Now test post-midnight break 00:30–01:30 on Friday shift (fires at Saturday 00:30!)
  const post = makeSetup(new Date(2026, 5, 12, 23, 0, 0), {
    workStart: '17:00',
    workEnd: '02:30',
    lunch: ['00:30', '01:30'],
    lunchRemind: true,
  });
  post.setSim(new Date(2026, 5, 13, 0, 30, 0));
  post.brain.tick();
  assert.equal(post.brain.getSnapshot().phase, 'lunch');
  assert.equal(post.brain.getSnapshot().action?.kind, 'lunch', 'post-midnight break reminder must fire on Friday night shift');

  console.log('4. Midnight-crossing and post-midnight breaks passed');
}

// ---------- 5. Midnight-ending shift (18:00–00:00) ----------
{
  real = 0;
  const { brain, setSim } = makeSetup(new Date(2026, 5, 12, 23, 40, 0), {
    workStart: '18:00',
    workEnd: '00:00',
    lunch: ['20:00', '21:00'],
    lunchRemind: false,
  });
  assert.equal(brain.getSnapshot().phase, 'work');

  // 23:45 → offwork-pre
  setSim(new Date(2026, 5, 12, 23, 45, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action?.kind, 'offwork-pre');
  brain.respond('ok');

  // 00:00 → offwork fires right at midnight without getting wiped by calendar rollover
  setSim(new Date(2026, 5, 13, 0, 0, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action?.kind, 'offwork');
  brain.respond('ok');
  assert.equal(brain.getSnapshot().diaryDue, '2026-06-12');

  console.log('5. Midnight-ending shift (18:00–00:00) passed');
}

// ---------- 6. Daytime post-shift phase (22:00–08:00) ----------
{
  real = 0;
  const { brain } = makeSetup(new Date(2026, 5, 15, 22, 0, 0), {
    workStart: '22:00',
    workEnd: '08:00',
    lunch: ['02:00', '03:00'],
  });
  // Monday 08:30 (Sunday off) → before Monday's 22:00 shift
  assert.equal(brain.phase(new Date(2026, 5, 15, 8, 30, 0).getTime()), 'before');
  // Tuesday 07:30 (Mon shift) → work
  assert.equal(brain.phase(new Date(2026, 5, 16, 7, 30, 0).getTime()), 'work');
  // Tuesday 08:30 (just finished Mon shift) → off
  assert.equal(brain.phase(new Date(2026, 5, 16, 8, 30, 0).getTime()), 'off');
  // Tuesday 11:00 (after 3h grace rollover) → before Tue shift
  assert.equal(brain.phase(new Date(2026, 5, 16, 11, 0, 0).getTime()), 'before');
  // Saturday 08:30 (just finished Fri shift) → off; Saturday 11:00 → weekend
  assert.equal(brain.phase(new Date(2026, 5, 13, 8, 30, 0).getTime()), 'off');
  assert.equal(brain.phase(new Date(2026, 5, 13, 11, 0, 0).getTime()), 'weekend');
  // Sunday 08:30 (Saturday off) → weekend
  assert.equal(brain.phase(new Date(2026, 5, 14, 8, 30, 0).getTime()), 'weekend');

  console.log('6. Daytime post-shift phase (22:00–08:00) passed');
}

// ---------- 7. Live settings change from day shift to overnight shift ----------
{
  real = 0;
  // Monday 18:30 with default 09:00–18:00 (already off work)
  const { brain, store, setSim } = makeSetup(new Date(2026, 5, 15, 18, 30, 0));
  assert.equal(brain.getSnapshot().phase, 'off');

  // User edits settings to night shift 17:00–02:30
  store.setSettings({ workStart: '17:00', workEnd: '02:30' });
  brain.tick();
  assert.equal(brain.getSnapshot().phase, 'work');

  // Offwork-pre and offwork at Tuesday 02:15 / 02:30 must still fire
  setSim(new Date(2026, 5, 16, 2, 15, 0));
  brain.tick();
  if (brain.getSnapshot().action?.kind === 'reminder') brain.respond('skip');
  assert.equal(brain.getSnapshot().action?.kind, 'offwork-pre');
  brain.respond('ok');

  setSim(new Date(2026, 5, 16, 2, 30, 0));
  brain.tick();
  if (brain.getSnapshot().action?.kind === 'reminder') brain.respond('skip');
  assert.equal(brain.getSnapshot().action?.kind, 'offwork');

  console.log('7. Live settings switch to overnight shift passed');
}

// ---------- 8. Equal workStart === workEnd degrades safely ----------
{
  real = 0;
  const { brain, setSim } = makeSetup(new Date(2026, 5, 15, 17, 0, 0), {
    workStart: '17:00',
    workEnd: '17:00',
  });
  brain.tick();
  assert.notEqual(brain.getSnapshot().phase, 'work');
  assert.equal(brain.getSnapshot().action, null);
  setSim(new Date(2026, 5, 15, 17, 1, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action, null);
  console.log('8. Equal work hours safety passed');
}

// ---------- 9. Month-end overnight shift brief timing ----------
{
  real = 0;
  // Tuesday 2026-06-30 23:50 → Wednesday 2026-07-01 02:30
  const { brain, store, setSim } = makeSetup(new Date(2026, 5, 30, 23, 50, 0), {
    workStart: '17:00',
    workEnd: '02:30',
    lunchRemind: false,
  });
  store.saveStats({ date: '2026-06-30', done: [{ id: 'drink', label: '喝水', n: 3 }], fightMin: 120 });

  // At Jul 1 00:05, still finishing Jun 30's shift: June brief must NOT arrive mid-shift
  setSim(new Date(2026, 6, 1, 0, 5, 0));
  brain.tick();
  assert.equal(shiftKey(new Date(2026, 6, 1, 0, 5, 0).getTime(), '17:00', '02:30'), '2026-06-30');
  assert.equal(brain.getSnapshot().briefsDue.length, 0, 'monthly brief waits until July shift begins');

  // At Jul 1 17:00 (first July shift starts): June brief arrives
  setSim(new Date(2026, 6, 1, 17, 0, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().briefsDue.length, 1);
  assert.equal(brain.getSnapshot().briefsDue[0].m, 6);

  console.log('9. Month-end overnight shift brief timing passed');
}

// ---------- 10. Export/import summary labels overnight end time (ZH & EN) ----------
{
  const store = new Store();
  store.setSettings({ workStart: '17:00', workEnd: '02:30' });
  const raw = store.exportConfig(new Date(2026, 5, 15, 17, 0, 0).getTime());

  setLang('zh');
  const zh = Store.parseImport(raw);
  assert(zh.ok);
  assert(zh.summary.includes('17:00–次日 02:30'), `expected ZH next-day summary, got: ${zh.summary}`);

  setLang('en');
  const en = Store.parseImport(raw);
  assert(en.ok);
  assert(en.summary.includes('17:00–02:30 next day'), `expected EN next-day summary, got: ${en.summary}`);

  console.log('10. Export/import overnight summary passed');
}

console.log('All night-shift tests passed!');
