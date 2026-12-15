import type { Action, BubbleBtn } from './brain';
import type { Species } from '../pets/types';
import { isEn } from '../i18n';

// Voluntary interactions can always yield to a reminder. Only the current beat is live.
export interface Visit {
  choices?: BubbleBtn[];
  next?: Action;
  treat?: 'left' | 'right';
  reveal?: boolean;
  hiding?: number;
  game?: 'hunt' | 'fetch' | 'feather';
  effect?: 'bug' | 'wash' | 'ball' | 'chase' | 'dizzy' | 'cloud' | 'fetch' | 'pounce';
}

export function invitations(): Visit {
  const en = isEn();
  return { choices: [
    { id: 'rest', label: en ? 'Tired' : '有点累' },
    { id: 'vent', label: en ? 'Frustrated' : '好烦啊' },
    { id: 'play', label: en ? 'Play' : '玩一下' },
  ] };
}

export function visit(species: Species, id: string, current: Visit, now: number): Action | null {
  const cat = species === 'cat';
  const say = (c: string, d: string, ce: string, de: string) => isEn() ? (cat ? ce : de) : (cat ? c : d);
  const button = (id: string, cn: string, en: string) => ({ id, label: isEn() ? en : cn });
  const beat = (pose: Action['pose'], line: string, ms: number, visit: Visit = {}): Action => ({
    kind: 'react', pose, lines: line ? [line] : undefined, endsAtReal: now + ms, visit,
  });
  const nap = beat('sleep', '', 24000);
  const alternate = Math.random() < .5;
  const quiet = button('quiet', '静静陪我', 'Sit with me');
  const done = button('done', '先到这儿', 'All done');
  switch (id) {
    case 'rest':
      return beat('stretch', say('爪子往前伸——你也试试？', '看我伸个大懒腰！你来吗？', 'Paws out front… try it?', 'Big stretch! Join me?'), 5200, {
        next: beat('tired', alternate
          ? say('眼睛歇会儿。鸟飞回来我叫你。', '我先趴下了。地板凉丝丝的。', 'Rest your eyes. I’ll watch for birds.', 'I’m flopping down. The floor’s nice and cool.')
          : say('毯子分你一角。', '我趴这儿。你靠过来点。', 'You can have a corner of my blanket.', 'Scoot over. I’ll curl up here.'), 4200, { next: nap }),
      });
    case 'vent':
      return beat('idle', alternate
        ? say('我刚也跟窗帘打了一架。你呢？', '我先不叼球了。你说。', 'I just fought the curtains. You?', 'Putting my ball down. I’m listening.')
        : say('耳朵借你一只。另一只听鸟。', '怎么啦？我把两只耳朵都竖起来了。', 'One ear for you. One for the birds.', 'What happened? Both ears are up.'), 16000, {
        choices: [button('grumble', '一起吐槽', 'Grumble with me'), quiet],
      });
    case 'grumble':
      return beat(cat ? 'stretch' : 'react', say('哈——！这声算你的。', '汪！……再小声汪一下。', 'Hissss! That one was for you.', 'WOOF! …and a tiny woof.'), 3200, {
        next: beat('idle', say('气还没消也行。坐这儿吧。', '我叫完啦。还想坐会儿吗？', 'Still mad? There’s room here.', 'That’s my last bark. Stay a bit?'), 10000, { choices: [quiet, done] }),
      });
    case 'quiet':
      return beat('tired', alternate
        ? say('这块暖和。过来点。', '我趴你脚边，挪脚记得叫我。', 'Warm spot here. Come closer.', 'I’ll lie by your feet. Nudge me if you move.')
        : say('嗯。我挨着你。', '好。我把尾巴也收好。', 'Mm. I’ll stay close.', 'Okay. Even my tail will be quiet.'), 3200, { next: nap });
    case 'play':
      return beat('idle', say('挑一个。我还没困。', '玩什么？我去拿！', 'Pick one. I’m still awake.', 'What are we playing?'), 24000, {
        choices: [
          button('toy', cat ? '逗猫棒' : '扔球', cat ? 'Feather' : 'Fetch'),
          button('hunt', '捉迷藏', 'Hide & seek'),
          button('paws', '猜爪子', 'Paws'),
          button('daze', '一起发呆', 'Daydream'),
          done,
        ],
      });
    case 'daze':
      return beat('idle', say('看那朵云。像条鱼。', '那朵云好像我的耳朵。', 'That cloud looks like a fish.', 'That cloud looks like my ear.'), 3000, {
        effect: 'cloud', next: beat('idle', '', 13000, { effect: 'cloud' }),
      });
    case 'toy':
      return beat('idle', say('晃晃羽毛，看我抓。', '点一下，把球扔给我！', 'Wiggle the feather for me.', 'Tap to throw me the ball!'), 20000, {
        game: cat ? 'feather' : 'fetch', choices: [button('catch', cat ? '晃一晃' : '扔球', cat ? 'Wiggle' : 'Throw'), done],
      });
    case 'catch':
      return beat('idle', '', cat ? 1300 : 1850, {
        effect: cat ? 'pounce' : 'fetch',
        next: beat('react', say('按住了。它刚才还想跑。', '接到啦！给你，边上有点湿。', 'Pinned it. It almost got away.', 'Caught it! Sorry about the slobber.'), 9500, {
          choices: [button('toy', '再来一次', 'Again'), button('play', '换个玩', 'Switch'), done],
        }),
      });
    case 'hunt':
      return beat('idle', say('小鱼藏好了。哪只盒子动了？', '我的球躲起来了！哪只盒子在晃？', 'Which box is my fish hiding in?', 'Where’s my ball? Watch for a wobble!'), 19000, {
        game: 'hunt', hiding: Math.floor(Math.random() * 3),
        choices: [button('box0', '左边', 'Left'), button('box1', '中间', 'Middle'), button('box2', '右边', 'Right'), done],
      });
    case 'box0':
    case 'box1':
    case 'box2': {
      const found = id === 'box' + current.hiding;
      const where = (isEn() ? ['left', 'middle', 'right'] : ['左边', '中间', '右边'])[current.hiding!];
      return beat(found ? 'react' : 'idle', found
        ? say('被你发现了。看来得换个窝。', '找到了！我听见球滚了！', 'Found it. Time for a new spot.', 'You found it! I heard it roll!')
        : say('在' + where + '。鱼尾巴都露出来了。', '在' + where + '！我们再找一回？', 'It was in the ' + where + ' box.', 'In the ' + where + ' one! Again?'), 9000, {
        choices: [button('hunt', '再藏一次', 'Again'), button('play', '换个玩', 'Switch'), done],
      });
    }
    case 'paws':
      return beat('idle', say('小鱼干藏好了。猜哪只爪？', '饼干藏好啦！不许闻哦。', 'Which paw hides the fish?', 'Find the biscuit! No sniffing!'), 20000, {
        treat: Math.random() < 0.5 ? 'left' : 'right',
        choices: [button('left', '左爪', 'Left'), button('right', '右爪', 'Right')],
      });
    case 'left':
    case 'right': {
      const found = id === current.treat;
      const line = found
        ? say('眼神不错。鱼还是我的。', '猜中了！是尾巴告诉你的吗？', 'Sharp eyes. Still my fish.', 'You got it! Did my tail give it away?')
        : say('空的。刚才那一下是假动作。', '在另一边！嘿嘿，差一点。', 'Empty. You fell for my feint.', 'Other paw! So close!');
      return beat(found ? 'react' : 'idle', line, 10000, {
        reveal: true, treat: current.treat, choices: [button('paws', '再来一局', 'Again'), button('play', '换个玩', 'Switch'), done],
      });
    }
    default: return null;
  }
}

export function pastime(cat: boolean, second: boolean, now: number): Action {
  const move = (pose: Action['pose'], effect: Visit['effect'], duration: number, next?: Action): Action =>
    ({ kind: 'react', pose, endsAtReal: now + duration, visit: { effect, next } });
  if (cat) return second
    ? move('idle', 'wash', 4300, move('sleep', undefined, 8500))
    : move('idle', 'bug', 5500);
  return second
    ? move('idle', 'ball', 5500, move('idle', 'fetch', 1850))
    : move('spin', 'chase', 2300, move('tired', 'dizzy', 3400));
}
