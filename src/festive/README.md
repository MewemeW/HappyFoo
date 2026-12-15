# 节日装扮（帽子和身边的摆件）

每个节日一个文件，App 只读每个文件最底下的那个 `Outfit`：

| 节日 | 文件 | 帽子（侧面 / 正面） | 身边的摆件 |
|---|---|---|---|
| 圣诞节 | `christmas.tsx` | `SantaHat` / `SantaHatFront` | `TreeAir`（树旁的飘雪和闪光）、`XmasTree`（圣诞树）、`GiftPile`（礼物堆、拐杖糖、冬青） |
| 元旦 | `newyear.tsx` | `PartyHat` | 无 |
| Chinese New Year | `cny.tsx` | `LionHat` / `LionHatFront` | `Lantern`（灯笼、会炸响的鞭炮、福字、闪光）、`LuckyPile`（红包、元宝、梅花、闪光） |

圣诞帽、舞狮帽、灯笼鞭炮是照着 2026-12-07 生成的图（`output/imagegen/`）用代码重画的第二版。
第一版还留在同一个文件里（`SantaHatV1`、`LionHatV1`、`LanternV1`），想换回去就把 outfit 里那一行改回来，
比如 `hat: () => <LionHatV1 front={false} />`。

帽子放在哪、多大、斜多少，由 `src/petsv3/hatSpots.ts` 里每张姿势图上手标的帽檐线决定。
那是宠物图的一部分，换帽子不用动它。

## 换成一张图片（最简单）

1. 把图放进 `public/festive/`，比如 `public/festive/cny-hat.svg`（svg、png 都行，背景透明）。
2. 在对应节日的文件里，把 `hat:` 换成这张图和它占的框：

```ts
export const cny: Outfit = {
  label: '红灯笼',
  hat: { src: 'festive/cny-hat.svg', x: -18, y: -34, w: 36, h: 38 },
  beside: [{ piece: { src: 'festive/cny-lantern.png', x: -10, y: -90, w: 50, h: 90 }, at: { cat: -84, dog: -92 } }],
};
```

- **帽子的框**用帽檐的单位：帽檐中心在 (0, 0)，帽檐宽 30（`BRIM`），往上是负 y，宠物的脸朝 +x。
  所以 `x: -15, w: 30` 正好和帽檐一样宽；帽檐线大约画在图的底边往上一点的位置，`y + h` 就略大于 0。
  画图时让帽子朝右（脸的方向），朝左的姿势会自动镜像。
- **正面的姿势**（正面坐、开心、好奇……）如果要另一张图，加 `hatFront:`；不加就用 `hat`。
- **身边的摆件**是一个列表，可以放好几样，按顺序画（后面的盖在前面的上面）。每样用宠物的单位：宠物大约 100 高，摆件的脚在 (0, 0)，图往上画（y 为负）。
  `at` 是它站在宠物脚后面多远（猫、狗分开填，负数是在背后），`scale` 放大缩小，`mirror: true` 左右翻转。
- 图片在框里保持原来的比例、居中；框的宽高比最好和图一样，不然图会比框小。
- 摆件放在宠物背后那一侧；宠物脚下往后到画面边缘大约 210，留意别和宠物、别的摆件挤在一起。
- 不要摆件就删掉 `beside`；不要帽子就删掉 `hat`。

图片的颜色是固定的：线条不会跟着设置里的线条颜色、深色模式变。想跟着变，就用下面的代码画法。

## 用代码画（线条跟着线条颜色）

在节日文件里写一个组件，画在同样的坐标里，然后填进 `hat:` 或 `beside.piece`。
线条用 `className="outfit-line"`（墨水色），布料用 `kit.tsx` 里的 `RED` / `GOLD` / `PAPER`，
组件会拿到 `t`（秒），想让东西晃就用它（系统开了"减弱动态效果"时 `t` 一直是 0）；还会拿到 `flip`，摆件在屏幕上是镜像的时候为 true，上面有字（比如福字）就用它把字翻回来。
`kit.tsx` 里的 `Twinkle` 是一闪一闪的金色小星星，哪里想热闹一点就加几个。

## 看效果

- `npm run dev`，打开 `http://localhost:5288/?poses&frames&dress=cny`（或 `christmas`、`newyear`）：
  所有姿势图静止地戴着这个节日的装扮，最适合对帽子。
- `?poses&dress=cny`：会动的姿势（骨骼动画）戴着装扮，摆件也在。
- App 里：时间机器第 4 步"装扮"直接切换。
