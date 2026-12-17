// Bundle with esbuild --bundle --platform=node --define:import.meta.env.DEV=false
import assert from 'node:assert/strict';
import { Brain, type Action } from '../src/engine/brain';
import { dayKey } from '../src/engine/dates';
import { Store } from '../src/engine/store';
import { setLang } from '../src/i18n';
import { clearErrors, playReminderChime, recentErrors, recordError, redactPaths, sendNotification } from '../src/desktop/native';

const MIN = 60_000;
let real = 0;
Object.defineProperty(performance, 'now', { value: () => real, configurable: true });

function makeSetup(startDate: Date) {
  let simNow = startDate.getTime();
  const clock = { now: () => simNow };
  const store = new Store();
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

// ---------- 1. Lock pause & unlock timer reset ----------
{
  real = 0;
  // Thursday 2026-06-11 09:00 (normal workday, work phase 09:00–18:00, outside festival countdowns)
  const { brain, advanceSim, getNow } = makeSetup(new Date(2026, 5, 11, 9, 0, 0));

  // Build up a working streak over 15 min
  for (let i = 0; i < 15; i++) {
    brain.input();
    real += 1000;
    advanceSim(MIN);
    brain.tick();
  }
  assert(brain.getSnapshot().streakMin >= 15, 'expected active working streak before lock');

  // Lock screen: streak resets immediately, reminders pause
  brain.setLocked(true);
  assert.equal(brain.isLocked(), true);
  assert.equal(brain.getSnapshot().streakMin, 0);

  // Advance 50 min past original 45-min reminder due time while locked
  advanceSim(50 * MIN);
  real += 50 * MIN;
  brain.input(); // ignored while locked
  brain.tick();
  assert.equal(brain.getSnapshot().action, null, 'health reminders must not fire while locked');
  assert.equal(brain.getSnapshot().streakMin, 0, 'streak must stay 0 while locked');

  // Unlock: timers restart fresh from now, no stale reminder fires
  const unlockAt = getNow();
  brain.setLocked(false);
  assert.equal(brain.isLocked(), false);
  assert.equal(brain.getSnapshot().nextDue.drink, unlockAt + 45 * MIN);
  assert.equal(brain.getSnapshot().nextDue.walk, unlockAt + 45 * MIN);
  assert.equal(brain.getSnapshot().nextDue.tiptoe, unlockAt + 90 * MIN);
  brain.tick();
  assert.equal(brain.getSnapshot().action, null, 'stale reminder must not pop up immediately on unlock');

  // Advance 45 min while periodically active: reminder fires right on fresh schedule
  for (let i = 0; i < 9; i++) {
    real += 5 * MIN;
    advanceSim(5 * MIN);
    brain.input();
    brain.tick();
  }
  assert.equal(brain.getSnapshot().action?.kind, 'reminder', 'fresh reminder should fire 45 min after unlock');
  console.log('1. Lock pause & unlock timer reset passed');
}

// ---------- 2. Long idle (> 15 min without input in work phase) ----------
{
  real = 0;
  const { brain, advanceSim, getNow } = makeSetup(new Date(2026, 5, 11, 9, 0, 0));
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  // Idle for 20 min (> 15 min) with no input
  real += 20 * MIN;
  advanceSim(20 * MIN);
  brain.tick();

  // Still idle for another 30 min (past original 45-min due at 09:45)
  real += 30 * MIN;
  advanceSim(30 * MIN);
  brain.tick();
  assert.notEqual(brain.getSnapshot().action?.kind, 'reminder', 'health reminder must pause during long idle');
  assert.equal(alerts.length, 0, 'no reminder alerts during long idle');

  // User returns at 09:50: input() restarts reminder timers fresh from now
  const returnAt = getNow();
  brain.input();
  assert.equal(brain.getSnapshot().nextDue.drink, returnAt + 45 * MIN);
  assert.equal(brain.getSnapshot().nextDue.tiptoe, returnAt + 90 * MIN);
  brain.tick();
  assert.notEqual(brain.getSnapshot().action?.kind, 'reminder', 'no stale reminder immediately after returning from long idle');
  assert.equal(alerts.length, 0);

  // Also test returning from long idle when tick() did not run during the gap
  real += 16 * MIN;
  advanceSim(16 * MIN);
  const return2 = getNow();
  brain.input();
  assert.equal(brain.getSnapshot().nextDue.drink, return2 + 45 * MIN, 'input() alone should detect >15m gap and reset timers');

  // Stay active for 45 min: reminder fires normally
  for (let i = 0; i < 9; i++) {
    real += 5 * MIN;
    advanceSim(5 * MIN);
    brain.input();
    brain.tick();
  }
  assert.equal(brain.getSnapshot().action?.kind, 'reminder');
  assert.equal(alerts.length, 1);
  console.log('2. Long idle pause & reset passed');
}

// ---------- 3. Daily-once onWake() boot trigger ----------
{
  real = 0;
  const { brain, setSim } = makeSetup(new Date(2026, 5, 11, 9, 0, 0));
  const initialToken = brain.getSnapshot().bootToken;

  // Same calendar day as startup: must not double-fire
  assert.equal(brain.onWake(), false);
  assert.equal(brain.getSnapshot().bootToken, initialToken);

  // Next calendar day: blocked while hidden, busy, fullscreen, or locked (without consuming the day)
  setSim(new Date(2026, 5, 12, 9, 0, 0));
  brain.setHidden(true);
  assert.equal(brain.onWake(), false);
  assert.equal(brain.getSnapshot().bootToken, initialToken);
  brain.setHidden(false);

  brain.setBusy(true);
  assert.equal(brain.onWake(), false);
  assert.equal(brain.getSnapshot().bootToken, initialToken);
  brain.setBusy(false);

  brain.setFullscreen(true);
  assert.equal(brain.onWake(), false);
  assert.equal(brain.getSnapshot().bootToken, initialToken);
  brain.setFullscreen(false);

  brain.setLocked(true);
  assert.equal(brain.onWake(), false);
  assert.equal(brain.getSnapshot().bootToken, initialToken);
  brain.setLocked(false);

  // Now visible and free: fires once on day 2
  assert.equal(brain.onWake(), true);
  assert.equal(brain.getSnapshot().bootToken, initialToken + 1);

  // Second wake on the same day: must not fire again
  assert.equal(brain.onWake(), false);
  assert.equal(brain.getSnapshot().bootToken, initialToken + 1);

  // Day 3: fires once again
  setSim(new Date(2026, 5, 13, 9, 0, 0));
  assert.equal(brain.onWake(), true);
  assert.equal(brain.getSnapshot().bootToken, initialToken + 2);
  console.log('3. Daily-once onWake() boot trigger passed');
}

// ---------- 4. Fullscreen auto-silencing, queuing & alert callback ----------
{
  real = 0;
  const { brain, store, setSim } = makeSetup(new Date(2026, 5, 11, 9, 0, 0));
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  // Add a calendar event at 15:00 today
  store.saveEvent({
    id: 'ev-review',
    title: 'Design Review',
    date: '2026-06-11',
    time: '15:00',
    repeat: 'none',
    remind: 'day',
  });

  // Trigger ephemeral chat first, then enter fullscreen: non-button bubble clears, no alerts fired
  brain.trigger('chat');
  assert.equal(brain.getSnapshot().action?.kind, 'chat');
  assert.equal(alerts.length, 0, 'chat must not trigger alert callback');

  brain.setFullscreen(true);
  assert.equal(brain.isFullscreen(), true);
  assert.equal(brain.getSnapshot().action, null, 'ephemeral non-button bubble should clear in fullscreen');

  // Idle moment must not push during fullscreen
  brain.idleMoment(false);
  assert.equal(brain.getSnapshot().action, null, 'idle moment must be silenced in fullscreen');

  // Health reminder at 09:45 skips quietly without disturbing
  real += 1000;
  brain.input();
  setSim(new Date(2026, 5, 11, 9, 46, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action, null, 'health reminder must skip quietly in fullscreen');
  assert.equal(alerts.length, 0);
  assert.equal(brain.getSnapshot().nextDue.drink, new Date(2026, 5, 11, 9, 46, 0).getTime() + 45 * MIN);

  // Lunch at 12:00 skips quietly without disturbing
  setSim(new Date(2026, 5, 11, 12, 1, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action, null, 'lunch reminder must skip quietly in fullscreen');
  assert.equal(alerts.length, 0);

  // Calendar event at 15:00 queues during fullscreen
  setSim(new Date(2026, 5, 11, 15, 5, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().action, null);
  assert.equal(brain.getSnapshot().queued, 1, 'calendar event should queue during fullscreen');
  assert.equal(alerts.length, 0);

  // Offwork-pre (17:45) and offwork (18:00) queue during fullscreen
  setSim(new Date(2026, 5, 11, 17, 46, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().queued, 2);
  // by 18:01 the pre-off notice (due 17:45) has waited past its 5-minute window, so it is dropped
  setSim(new Date(2026, 5, 11, 18, 1, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().queued, 2, 'stale offwork-pre must not be replayed');
  assert.equal(brain.getSnapshot().action, null);
  assert.equal(alerts.length, 0);

  // Exit fullscreen: queued notices surface in order and dispatch onAlert
  brain.setFullscreen(false);
  assert.equal(brain.isFullscreen(), false);
  assert.equal(brain.getSnapshot().action?.kind, 'event');
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].kind, 'event');

  brain.respond('ok');
  assert.equal(brain.getSnapshot().action?.kind, 'offwork');
  assert.equal(alerts.length, 2);
  assert.equal(alerts[1].kind, 'offwork');

  brain.respond('ok');
  assert.equal(brain.getSnapshot().action, null);
  assert.equal(brain.getSnapshot().diaryDue, '2026-06-11');

  // Festival countdown also waits during fullscreen and fires on exit
  const fest = makeSetup(new Date(2026, 10, 26, 9, 0, 0));
  const festAlerts: Action[] = [];
  fest.brain.onAlert((a) => festAlerts.push(a));
  fest.brain.setFullscreen(true);
  fest.brain.tick();
  assert.equal(fest.brain.getSnapshot().action, null, 'festival countdown must wait during fullscreen');
  assert.equal(festAlerts.length, 0);
  fest.brain.setFullscreen(false);
  fest.brain.tick();
  assert.equal(fest.brain.getSnapshot().action?.kind, 'festival');
  assert.equal(festAlerts.length, 1);
  console.log('4. Fullscreen auto-silencing, queuing & alerts passed');
}

// ---------- 5. Meeting auto-hide vs manual hide interplay ----------
{
  real = 0;
  const { brain, setSim } = makeSetup(new Date(2026, 5, 11, 17, 40, 0));
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  assert.equal(brain.isHidden(), false);

  // Meeting auto-hide hides and restores cleanly when not manually hidden
  brain.setMeetingHidden(true);
  assert.equal(brain.isHidden(), true);
  assert.equal(brain.getSnapshot().hidden, true);
  // Offwork-pre queues while meeting-hidden
  setSim(new Date(2026, 5, 11, 17, 46, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().queued, 1);
  assert.equal(alerts.length, 0);

  brain.setMeetingHidden(false);
  assert.equal(brain.isHidden(), false);
  assert.equal(brain.getSnapshot().action?.kind, 'offwork-pre');
  assert.equal(alerts.length, 1);
  brain.respond('ok');

  // Manually hidden before meeting: ending meeting must NOT restore pet
  brain.setHidden(true);
  assert.equal(brain.isHidden(), true);
  brain.setMeetingHidden(true);
  assert.equal(brain.isHidden(), true);
  brain.setMeetingHidden(false);
  assert.equal(brain.isHidden(), true, 'manual hide must persist after meeting ends');
  brain.setHidden(false);
  assert.equal(brain.isHidden(), false);

  // Meeting-hidden, then user manually unhides: manual toggle must reveal pet immediately
  brain.setMeetingHidden(true);
  assert.equal(brain.isHidden(), true);
  brain.setHidden(false);
  assert.equal(brain.isHidden(), false, 'manual unhide must override active meeting hide');
  brain.setMeetingHidden(false);
  assert.equal(brain.isHidden(), false);
  console.log('5. Meeting auto-hide vs manual hide interplay passed');
}

// ---------- 6. Diagnostic log path redaction & ring buffer ----------
{
  assert.equal(
    redactPaths('/Users/alice/Library/Application Support/HappyFoo/data.json'),
    '/Users/<user>/Library/Application Support/HappyFoo/data.json',
  );
  assert.equal(
    redactPaths('at foo (file:///Users/alice/work/HappyFoo/src/App.tsx:12:3)'),
    'at foo (file:///Users/<user>/work/HappyFoo/src/App.tsx:12:3)',
  );
  assert.equal(
    redactPaths('C:\\Users\\bob\\AppData\\Roaming\\HappyFoo\\data.json'),
    'C:\\Users\\<user>\\AppData\\Roaming\\HappyFoo\\data.json',
  );
  assert.equal(
    redactPaths('C:\\Users\\Bob Smith\\AppData\\Roaming\\HappyFoo\\data.json'),
    'C:\\Users\\<user>\\AppData\\Roaming\\HappyFoo\\data.json',
  );
  assert.equal(
    redactPaths('C:\\\\Users\\\\bob\\\\AppData\\\\data.json'),
    'C:\\\\Users\\\\<user>\\\\AppData\\\\data.json',
  );
  assert.equal(
    redactPaths('C:/Users/bob/AppData/data.json'),
    'C:/Users/<user>/AppData/data.json',
  );
  assert.equal(
    redactPaths('copy /Users/alice/a to /Users/bob/b'),
    'copy /Users/<user>/a to /Users/<user>/b',
  );
  assert.equal(
    redactPaths('copy C:\\Users\\alice to C:\\Users\\bob\\out'),
    'copy C:\\Users\\<user> to C:\\Users\\<user>\\out',
  );
  // Idempotent
  const once = redactPaths('/Users/alice/foo and C:\\Users\\bob\\bar');
  assert.equal(redactPaths(once), once);

  // Ring buffer cap (50 entries) + sanitization
  clearErrors();
  assert.deepEqual(recentErrors(), []);
  for (let i = 1; i <= 60; i++) {
    recordError(`err #${i} at /Users/secretuser/file${i}.ts and C:\\Users\\winuser\\doc${i}`, 'test');
  }
  const errs = recentErrors();
  assert.equal(errs.length, 50, 'error log ring buffer must cap at 50 entries');
  assert(errs[0].includes('err #11'), 'oldest 10 entries should be evicted');
  assert(errs[49].includes('err #60'), 'newest entry should be retained');
  for (const line of errs) {
    assert(!line.includes('secretuser'), 'macOS username must be redacted');
    assert(!line.includes('winuser'), 'Windows username must be redacted');
    assert(line.includes('/Users/<user>/'), 'macOS path should contain <user>');
    assert(line.includes('C:\\Users\\<user>\\'), 'Windows path should contain <user>');
  }
  clearErrors();

  // Safe no-ops in non-browser environment
  playReminderChime();
  void sendNotification('HappyFoo', 'Test');
  console.log('6. Diagnostic path redaction & ring buffer passed');
}

// ---------- 7. Sleep wake without prior locked:true ----------
{
  real = 0;
  const { brain, advanceSim, setSim, getNow } = makeSetup(new Date(2026, 5, 11, 9, 0, 0));
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  // Build 15 min active working streak (10 min fightAfterMin → 5 min fightMin)
  for (let i = 0; i < 15; i++) {
    brain.input();
    real += 1000;
    advanceSim(MIN);
    brain.tick();
  }
  const fightBeforeSleep = brain.getSnapshot().fightMin;
  assert.equal(brain.getSnapshot().streakMin, 15);
  assert(fightBeforeSleep >= 5, 'expected fightMin accumulated before sleep');

  // Lid closes 500ms after input; performance.now() pauses during a 90-min sleep while wall clock jumps
  // and `locked` never becomes true before wake.
  const tokenBefore = brain.getSnapshot().bootToken;
  real += 500;
  advanceSim(90 * MIN);
  const wakeAt = getNow();
  assert.equal(brain.onWake('sleep'), false, 'same-day sleep wake should not double-play boot walk-in');
  assert.equal(brain.getSnapshot().bootToken, tokenBefore);
  assert.equal(brain.getSnapshot().streakMin, 0, 'sleep wake must reset active streak');
  assert.equal(brain.getSnapshot().fightMin, fightBeforeSleep, 'sleep time must not inflate fightMin');
  assert.equal(brain.getSnapshot().nextDue.drink, wakeAt + 45 * MIN, 'sleep wake must reset health timers');
  assert.equal(brain.getSnapshot().nextDue.tiptoe, wakeAt + 90 * MIN);

  // Immediately ticking after wake must neither inflate streak/fight nor fire stale reminders
  real += 200;
  brain.tick();
  assert.equal(brain.getSnapshot().streakMin, 0);
  assert.equal(brain.getSnapshot().fightMin, fightBeforeSleep);
  assert.equal(brain.getSnapshot().action, null, 'no stale reminder or ambient action right after sleep wake');
  assert.equal(alerts.length, 0);

  // Next-day sleep wake still resets timers and plays the daily-once walk-in
  setSim(new Date(2026, 5, 12, 9, 0, 0));
  assert.equal(brain.onWake('sleep'), true);
  assert.equal(brain.getSnapshot().bootToken, tokenBefore + 1);
  console.log('7. Sleep wake without prior lock passed');
}

// ---------- 8. Queued notices flush after timed ephemeral action expires ----------
{
  real = 0;
  const { brain, store, setSim } = makeSetup(new Date(2026, 5, 11, 17, 40, 0));
  const alerts: Action[] = [];
  brain.onAlert((a) => alerts.push(a));

  // Enter fullscreen, let offwork-pre queue at 17:45
  brain.setFullscreen(true);
  setSim(new Date(2026, 5, 11, 17, 46, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().queued, 1);
  assert.equal(brain.getSnapshot().action, null);

  // Poke pet while in fullscreen (sets timed react action), then exit fullscreen before it expires
  brain.poke();
  const reactEnds = brain.getSnapshot().action?.endsAtReal;
  assert.equal(brain.getSnapshot().action?.kind, 'react');
  assert(typeof reactEnds === 'number');

  brain.setFullscreen(false);
  assert.equal(brain.getSnapshot().action?.kind, 'react', 'active react stays until it expires');
  assert.equal(brain.getSnapshot().queued, 1);
  assert.equal(alerts.length, 0);

  // When react expires in tick(), queued offwork-pre must flush immediately and trigger alert
  real = reactEnds + 1;
  brain.tick();
  assert.equal(brain.getSnapshot().action?.kind, 'offwork-pre', 'queued notice must flush after timed action expires');
  assert.equal(brain.getSnapshot().queued, 0);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].kind, 'offwork-pre');
  brain.respond('ok');

  // Also check offNotice === false (timed offwork flag) expiring while a calendar event is queued
  store.setSettings({ offNotice: false });
  store.saveEvent({
    id: 'ev-after-off',
    title: 'Evening Sync',
    date: '2026-06-11',
    time: '18:01',
    repeat: 'none',
    remind: 'day',
  });
  // Queue both offwork (18:00, timed flag with no buttons) and event (18:01) while in fullscreen
  brain.setFullscreen(true);
  setSim(new Date(2026, 5, 11, 18, 0, 0));
  brain.tick();
  setSim(new Date(2026, 5, 11, 18, 2, 0));
  brain.tick();
  assert.equal(brain.getSnapshot().queued, 2);

  // Exit fullscreen: timed offwork flag pops first, event remains queued
  brain.setFullscreen(false);
  assert.equal(brain.getSnapshot().action?.kind, 'offwork');
  const offEnds = brain.getSnapshot().action?.endsAtReal;
  assert(typeof offEnds === 'number');
  assert.equal(brain.getSnapshot().queued, 1);

  // When timed offwork expires in tick(), queued event must flush immediately and trigger alert
  real = offEnds + 1;
  brain.tick();
  assert.equal(brain.getSnapshot().action?.kind, 'event', 'queued event must flush after timed offwork expires');
  assert.equal(brain.getSnapshot().queued, 0);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[1].kind, 'event');
  console.log('8. Queued notices flush after ephemeral action expires passed');
}

// ---------- 9. Pre-off notice expires 5 min after it is due if 知道了 is not clicked ----------
{
  real = 0;
  // shown at 17:45, left unanswered: gone at 17:50, and health reminders are no longer blocked
  const a = makeSetup(new Date(2026, 5, 11, 17, 40, 0));
  a.setSim(new Date(2026, 5, 11, 17, 45, 0));
  a.brain.tick();
  assert.equal(a.brain.getSnapshot().action?.kind, 'offwork-pre');
  assert.equal(a.brain.getSnapshot().action?.expiresAt, new Date(2026, 5, 11, 17, 50, 0).getTime());
  a.setSim(new Date(2026, 5, 11, 17, 49, 59));
  a.brain.tick();
  assert.equal(a.brain.getSnapshot().action?.kind, 'offwork-pre', 'still up within the 5-minute window');
  a.setSim(new Date(2026, 5, 11, 17, 50, 0));
  a.brain.tick();
  assert.notEqual(a.brain.getSnapshot().action?.kind, 'offwork-pre', 'unanswered pre-off notice must expire after 5 min');
  // the off-work notice itself still comes at 18:00
  a.setSim(new Date(2026, 5, 11, 18, 0, 0));
  a.brain.tick();
  assert.equal(a.brain.getSnapshot().action?.kind, 'offwork');

  // app opened after the window (17:52): the pre-off notice is not given late
  const b = makeSetup(new Date(2026, 5, 11, 17, 52, 0));
  b.brain.tick();
  assert.notEqual(b.brain.getSnapshot().action?.kind, 'offwork-pre');
  assert.equal(b.brain.getSnapshot().queued, 0);

  // queued while hidden at 17:46, back at 17:48: shown, and still expires at 17:50
  const c = makeSetup(new Date(2026, 5, 11, 17, 40, 0));
  c.brain.setHidden(true);
  c.setSim(new Date(2026, 5, 11, 17, 46, 0));
  c.brain.tick();
  assert.equal(c.brain.getSnapshot().queued, 1);
  c.setSim(new Date(2026, 5, 11, 17, 48, 0));
  c.brain.setHidden(false);
  assert.equal(c.brain.getSnapshot().action?.kind, 'offwork-pre');
  c.setSim(new Date(2026, 5, 11, 17, 50, 0));
  c.brain.tick();
  assert.notEqual(c.brain.getSnapshot().action?.kind, 'offwork-pre');
  console.log('9. Pre-off notice expires after 5 min passed');
}

console.log('All desktop-brain tests passed!');
