import { isEn } from '../i18n';
import type { Pose, Species } from '../pets/types';

/** Lines are written per species: Mitten is aloof and says as little as possible, Bingo is upbeat. */
export type Voice = Record<Species, string[]>;

export interface ReminderDef {
  id: string;
  label: string;
  everyMin: number;
  pose: Pose;
  phrases: Voice;
}

export interface Config {
  workStart: string;
  workEnd: string;
  lunch: [string, string];
  /** 0 = Sunday */
  workdays: number[];
  offLeadMin: number;
  reminders: ReminderDef[];
  fishEveryMin: [number, number];
  fishDurationSec: number;
  fightAfterMin: number;
  tiredAfterMin: number;
  /** Today's after-work plans, typed in by the user. Never picked at random. */
  todos: string[];
  /** `{事}` is replaced by all of today's plans. Kept neutral: the plan may not be a fun one. */
  offTemplates: Voice;
  /** Show the off-work bubble at all. Off: the pet just plants its "收工！" flag for a moment. */
  offNotice: boolean;
  /** Your own words for the off-work bubble; empty = the pet's usual line. */
  offText: string;
}

export const DEFAULT_CONFIG: Config = {
  workStart: '09:00',
  workEnd: '18:00',
  lunch: ['12:00', '13:30'],
  workdays: [1, 2, 3, 4, 5],
  offLeadMin: 15,
  reminders: [
    {
      id: 'drink',
      label: '喝水',
      everyMin: 45,
      pose: 'drink',
      phrases: {
        cat: ['喝水了。', '该喝水了。', '喝水了。顺便给我也倒一点。'],
        dog: ['喝水时间到！', '去接杯水！', '杯子空了吧？续上！'],
      },
    },
    {
      id: 'walk',
      label: '起身走走',
      // same interval as water, so the pet reminds you of both in one go
      everyMin: 45,
      pose: 'stretch',
      phrases: {
        cat: ['起身了。', '起来走走。', '坐太久了。起身。'],
        dog: ['起来走两步！', '站起来动一动！', '坐太久了，起身！'],
      },
    },
    {
      id: 'tiptoe',
      label: '踮脚',
      everyMin: 90,
      pose: 'tiptoe',
      phrases: {
        cat: ['踮脚了。', '踮一会儿脚。'],
        dog: ['踮脚，来二十下！', '踮起来！小腿动一动！', '踮脚时间到！'],
      },
    },
  ],
  fishEveryMin: [30, 60],
  fishDurationSec: 20,
  fightAfterMin: 10,
  tiredAfterMin: 60,
  todos: ['跑步'],
  offNotice: true,
  offText: '',
  offTemplates: {
    cat: ['下班之后就可以去{事}了。', '下了班，就可以去{事}了。', '下班之后，{事}。'],
    dog: ['下班之后就可以去{事}了！', '下了班就能去{事}了！', '收拾一下，下班之后就去{事}！'],
  },
};

/** Everything else the pet says, per species. */
interface Lines {
  pre: Record<Species, (m: number) => string>;
  off: Record<Species, string>;
  fought: Record<Species, (d: string) => string>;
  together: Record<Species, string>;
  preOk: Record<Species, string>;
  offOk: Record<Species, string>;
  lunchOk: Record<Species, string>;
  /** the little flag the pet plants: just before, and at off time */
  signPre: string;
  signOff: string;
  noFestival: Record<Species, string>;
}

const LINES_ZH: Lines = {
  pre: { cat: (m) => `还有 ${m} 分钟下班。`, dog: (m) => `还有 ${m} 分钟下班！` },
  off: { cat: '下班了。', dog: '下班了！' },
  fought: { cat: (d) => `今天陪你奋战了 ${d}。`, dog: (d) => `今天一起奋战了 ${d}！` },
  together: {
    cat: '坐了一个小时了。起来伸个懒腰。',
    dog: '奋战一小时了！一起起来伸个懒腰！',
  },
  preOk: { cat: '知道了', dog: '好！' },
  offOk: { cat: '走了', dog: '收工！' },
  lunchOk: { cat: '去吃了', dog: '去吃！' },
  signPre: '预备～',
  signOff: '收工！',
  noFestival: { cat: '最近没有节日。', dog: '最近没有节日！' },
};

/** Mitten in English: says as little as it can, a touch aloof. Bingo: eager, exclamation marks. */
const LINES_EN: Lines = {
  pre: { cat: (m) => `${m} minutes till you're off.`, dog: (m) => `Just ${m} minutes to go!` },
  off: { cat: 'Work’s over.', dog: 'Work’s done!' },
  fought: { cat: (d) => `Kept you company for ${d} today.`, dog: (d) => `We worked hard for ${d} today!` },
  together: {
    cat: 'An hour of sitting. Get up and stretch.',
    dog: 'A whole hour of hard work! Let’s stretch together!',
  },
  preOk: { cat: 'Fine', dog: 'OK!' },
  offOk: { cat: 'Bye', dog: 'Done!' },
  lunchOk: { cat: 'Going', dog: 'Let’s eat!' },
  signPre: 'Almost~',
  signOff: 'Done!',
  noFestival: { cat: 'No festivals coming up.', dog: 'No festivals coming up!' },
};

export const lines = (): Lines => (isEn() ? LINES_EN : LINES_ZH);

/**
 * The default words in English. Reminder labels and phrases are your own data once saved, so they
 * are swapped only while they still equal the other language's defaults (see Store.localizeDefaults).
 */
export const DEFAULT_EN: { reminders: Record<string, { label: string; phrases: Voice }>; offTemplates: Voice; lunchPhrases: Voice } = {
  reminders: {
    drink: {
      label: 'Drink water',
      phrases: {
        cat: ['Water.', 'Time for water.', 'Drink some water. Pour me some too.'],
        dog: ['Water time!', 'Go grab some water!', 'Cup empty? Refill!'],
      },
    },
    walk: {
      label: 'Get up and walk',
      phrases: {
        cat: ['Get up.', 'Go walk around.', 'You’ve been sitting too long. Up.'],
        dog: ['Up! Take a little walk!', 'Stand up and move!', 'Too much sitting — up you get!'],
      },
    },
    tiptoe: {
      label: 'Tiptoes',
      phrases: {
        cat: ['Tiptoes.', 'Up on your toes for a bit.'],
        dog: ['Tiptoes — twenty of them!', 'Up on your toes! Wake those calves!', 'Tiptoe time!'],
      },
    },
  },
  offTemplates: {
    cat: ['After work: {plans}.', 'Once you’re off, {plans}.', 'After work, {plans}.'],
    dog: ['After work, it’s {plans} time!', 'Off soon, then {plans}!', 'Pack up — {plans} after work!'],
  },
  lunchPhrases: {
    cat: ['Lunch.', 'Lunchtime. Go eat.', 'Go eat. Bring me something.'],
    dog: ['Lunchtime!', 'Lunch! Go eat!', 'Hungry? Let’s eat!'],
  },
};

/**
 * How the pet closes a monthly or yearly brief, by the mood of that stretch. Gentle in every case:
 * Mitten a little tsundere, Bingo warm and eager; neither judges how you did. `{月}` / `{period}`
 * becomes this month / this year, `{h}` the hours worked side by side (only in `quiet`).
 */
export type BriefTone = 'good' | 'mixed' | 'low' | 'quiet';
export type BriefLines = Record<BriefTone, Voice>;

export const BRIEF_ZH: BriefLines = {
  good: {
    cat: ['{月}还不错。我也还行。', '{月}过得挺好。继续。'],
    dog: ['{月}好开心！以后也要一起！', '{月}超棒的！我都记着呢！'],
  },
  mixed: {
    cat: ['有几天不太顺。过去了。', '{月}有好有坏。都过来了。'],
    dog: ['有累的时候，也有开心的时候！都很棒！', '{月}又累又开心！我一直都在！'],
  },
  low: {
    cat: ['{月}辛苦了。我在这儿。', '累了就歇会儿。我陪着。'],
    dog: ['辛苦啦！我一直陪着你！', '{月}累坏了吧！抱抱！'],
  },
  quiet: {
    cat: ['陪你坐了 {h} 个小时。', '{月}一起待了 {h} 个小时。'],
    dog: ['{月}一起奋战了 {h} 个小时！', '陪你奋战了 {h} 个小时！好厉害！'],
  },
};

export const BRIEF_EN: BriefLines = {
  good: {
    cat: ['Not a bad {period}. I’m fine too.', 'A good {period}. Keep going.'],
    dog: ['What a happy {period}! Let’s keep going together!', 'Such a great {period}! I remember all of it!'],
  },
  mixed: {
    cat: ['A few rough days. They passed.', 'Some ups and downs this {period}. You got through.'],
    dog: ['Tired days and happy days! They all count!', 'A busy, happy {period}! I was there for all of it!'],
  },
  low: {
    cat: ['A hard {period}. I’m here.', 'Rest when you’re tired. I’ll stay.'],
    dog: ['You worked so hard! I’m always with you!', 'What a tiring {period}! Big hug!'],
  },
  quiet: {
    cat: ['Sat with you for {h} hours.', '{h} hours together this {period}.'],
    dog: ['{h} hours of hard work together this {period}!', 'We worked {h} hours together! Amazing!'],
  },
};

/** Fills a brief's closing line: `{月}` / `{period}` and `{h}`. */
export const fillBrief = (tpl: string, period: string, h: number) => tpl.replace(/\{(月|period)\}/g, period).replace(/\{h\}/g, String(h));

export const LUNCH_ZH: Voice = {
  cat: ['吃饭了。', '午饭时间。去吃饭。', '该吃午饭了。顺便给我带点。'],
  dog: ['吃饭时间到！', '午饭时间！去吃饭！', '饿了吧？吃饭去！'],
};

/** Fills the off-work template: `{事}` (Chinese) or `{plans}` (English) becomes today's plans. */
export const fillPlans = (tpl: string, plans: string) => tpl.replace(/\{(事|plans)\}/g, plans);

export function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function hm(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

// ---------- small talk: what the pet says when clicked, and now and then during work ----------
/** When the pet talks outside reminders: which part of the day it is. */
export type TalkTime = 'morning' | 'work' | 'lunch' | 'off' | 'night' | 'rest';

export interface Talk {
  /** first click: depends on the time of day */
  poke1: Record<TalkTime, Voice>;
  /** 2nd–3rd click (happy), 4th–6th (cat: had enough; dog: over-excited), 7th on (cat: dozes off; dog: worn out) */
  poke2: Voice;
  poke3: Voice;
  poke4: Voice;
  /** now and then during work, when nothing else is going on */
  chat: Voice;
}

/** Mitten: few words, a little aloof, kind underneath. Bingo: lively, warm. No baby talk, no "～", no emoji. */
export const TALK_ZH: Talk = {
  poke1: {
    morning: { cat: ['早。', '太阳刚晒到我的爪子。', '醒了？'], dog: ['早上好！', '我听见你的脚步啦！', '你来了！'] },
    work: { cat: ['嗯？', '有事？', '我刚给你腾了个位置。', '刚才那只鸟，你也看见了？'], dog: ['嗯？叫我吗！', '我在呢！', '你在忙什么？', '我刚梦见有人开零食袋。'] },
    lunch: { cat: ['嗯？我只睁一只眼。', '吃过了没。'], dog: ['吃饭了吗！', '午休时间！歇一会儿！'] },
    off: { cat: ['下班了。还不走？', '今天辛苦了。'], dog: ['下班了！去玩吧！', '今天辛苦了！'] },
    night: { cat: ['这么晚了。还不睡。', '我困了。你也睡吧。'], dog: ['这么晚了！早点睡！', '夜深了，明天见！'] },
    rest: { cat: ['今天不上班。你也歇着。', '难得休息。'], dog: ['今天不上班！好好玩！', '休息日！开心！'] },
  },
  poke2: { cat: ['下巴这里。对。', '呼噜……', '这边也挠挠。'], dog: ['嘿嘿！', '好开心！', '再来一下！'] },
  poke3: { cat: ['换边。胡子要歪了。', '耳朵先留给我。', '尾巴可不归你摸。'], dog: ['尾巴快摇飞啦！', '换只爪！', '我还能蹦一下！'] },
  poke4: { cat: ['爪子收工。你可以坐旁边。', '我眯一会儿，别挪走。'], dog: ['玩累了……', '让我歇会儿……'] },
  chat: {
    cat: ['我在。', '你忙。我看着。', '今天还算安静。', '屏幕看久了，看看远处。', '别太拼。'],
    dog: ['我在旁边陪着你！', '慢慢来，不着急！', '今天进展怎么样？', '你认真的样子很酷！', '累了就歇一下！'],
  },
};

export const TALK_EN: Talk = {
  poke1: {
    morning: { cat: ['Morning.', 'Work hasn’t started. Relax.', 'Awake?'], dog: ['Good morning!', 'Let’s make today great!', 'You’re here!'] },
    work: { cat: ['Hm?', 'Yes?', 'Saved you a spot.', 'Did you see that bird?'], dog: ['Did you call me?', 'I’m right here!', 'What are you working on?', 'I’ve got your back!'] },
    lunch: { cat: ['One eye open. What’s up?', 'Eaten yet?'], dog: ['Had lunch yet?', 'Break time! Rest a bit!'] },
    off: { cat: ['Work’s over. Still here?', 'Long day.'], dog: ['Work’s done! Go have fun!', 'You worked hard today!'] },
    night: { cat: ['It’s late. Sleep.', 'I’m sleepy. You should be too.'], dog: ['It’s late! Get some sleep!', 'See you tomorrow!'] },
    rest: { cat: ['No work today. Rest.', 'A day off, for once.'], dog: ['No work today! Have fun!', 'Day off! Yay!'] },
  },
  poke2: { cat: ['Under the chin. There.', 'Prrrr…', 'This side too.'], dog: ['Hehe!', 'So happy!', 'Again!'] },
  poke3: { cat: ['Mind the whiskers.', 'Easy on the ears.', 'The tail is off limits.'], dog: ['Too much fun! Can’t stop!', 'Other paw!', 'More!'] },
  poke4: { cat: ['…I’m going to sleep.', 'Stay here while I nap.'], dog: ['All tired out…', 'Need a little rest…'] },
  chat: {
    cat: ['I’m here.', 'You work. I’ll watch.', 'Quiet day so far.', 'Look away from the screen for a bit.', 'Don’t overdo it.'],
    dog: ['I’m right here with you!', 'Take your time!', 'How’s it going today?', 'You look cool when you focus!', 'Tired? Take a break!'],
  },
};

export const talk = (): Talk => (isEn() ? TALK_EN : TALK_ZH);
