<div align="center">

[English](./README.md) | **简体中文**

# HappyFoo

**一只活在 macOS 与 Windows 桌面上的手绘线条桌宠**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Platform: macOS & Windows](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-lightgrey.svg)](https://github.com/MewemeW/HappyFoo/releases/latest)
[![Privacy: 零数据收集](https://img.shields.io/badge/Privacy-%E9%9B%B6%E6%95%B0%E6%8D%AE%E6%94%B6%E9%9B%86-brightgreen.svg)](#隐私与零数据收集)
[![Latest Release](https://img.shields.io/github/v/release/MewemeW/HappyFoo?label=Release)](https://github.com/MewemeW/HappyFoo/releases/latest)

<p>
  <img src="assets/readme/demo-hero.gif" alt="HappyFoo 桌面实录演示 — 线条猫 Mitten 与西高地小狗 Bingo 的连点互动、水池摸鱼、小笔记本共同奋战、下班小旗与线条换色" width="800" />
</p>

*Mitten 与 Bingo 活在你的桌面上 — 手绘骨骼动画互动、水池边摸鱼、小笔记本共同奋战、下班小旗与计划提醒，以及一键切换线条配色。*

</div>

---

**HappyFoo** 是一款手绘线条风格的桌面宠物，内置傲娇话少的线条猫 **Mitten** 与精神热情的西高地小狗 **Bingo**，支持 macOS 与 Windows。它在工作时段轻声提醒你喝水、起身、吃饭和按时下班，帮你记下「下班想做的事」、多国节假日与中国调休、节日全屏特效，以及安静的每日心情日记。它会陪你敲键盘共同奋战、偶尔在小水池边摸鱼、回应你的抚摸与小游戏，并且所有数据 100% 留在你的本机，零数据收集。

---

## 下载安装

安装包通过 [GitHub Releases](https://github.com/MewemeW/HappyFoo/releases/latest) 发布：

| 平台 | 安装包格式 | 下载链接 | 说明 |
| --- | --- | --- | --- |
| **macOS**（Apple Silicon 与 Intel） | `.dmg` | [下载 macOS 版](https://github.com/MewemeW/HappyFoo/releases/latest) | 初期未做代码签名 — 请见[首次打开放行指南](#首次打开放行指南未签名安装包) |
| **Windows**（x64） | `.exe`（NSIS 安装程序） | [下载 Windows 版](https://github.com/MewemeW/HappyFoo/releases/latest) | 初期未做代码签名 — 请见[首次打开放行指南](#首次打开放行指南未签名安装包) |

> **提示：** HappyFoo 采用透明、空白处鼠标穿透的桌面浮层，不占 macOS 程序坞与 Windows 任务栏，在全屏应用上方也能正常显示；可随时点击顶部菜单栏或系统托盘里的爪子图标操作。

---

## 核心功能

### 1. 健康提醒（仅在工作时段）
- 预设**喝水**（每 45 分钟）、**起身走走**（每 45 分钟）、**踮脚**（每 90 分钟）与午休开始时的**吃饭**提醒，所有默认提醒均可改名、改说法、改间隔或删除，也支持自定义新增提醒。
- 间隔相同的提醒会自动合并成同一个气泡一次说出，避免频繁打扰。
- 成熟自然的双宠物语调，不用叠词或小孩腔：**Mitten** 慵懒高冷（*「喝水了。」*），**Bingo** 热情有活力（*「喝水时间到！」*）。
- 只在工作日的工作时段提醒，午休、周末、主国家法定节假日、锁屏及全屏演示时自动暂停或静默。

### 2. 下班小旗与「下班想做的事」
- 自定义下班时间与提前提醒（默认提前 15 分钟提醒一次，正点再提醒一次）。
- 快下班时宠物身旁插起手绘小旗**「预备～」**，正点换上**「收工！」**，并列出你今天填好的下班想做的事（若今天未填，则读取日历中「每个工作日」重复的事件；都不填则只提醒时间，绝不替你随机挑一件）。
- 语气中性克制（*「下班之后就可以去{事}了。」*），也支持自定义下班提示语或关闭文字气泡、只留小旗。

### 3. 手绘速写本日历与节假日
- 手绘纸感月视图日历，节假日数据**完全离线内置**，无需联网。
- 支持同时选择多个国家（**中国、美国、英国、日本**）：由你指定的**主国家**决定放假（盖「休」章）与**中国法定调休补班**（盖「班」章，已收录 2027 年国务院安排）；其他国家的节日按你的标记选择「只显示」或提前提醒，不会误算成放假。
- 自动标注**农历日期**、传统节日与**二十四节气**，支持添加个人事件、标签、重复规则（不重复 / 每个工作日 / 每周 / 每月 / 每年）和提前提醒。

### 4. 抚摸、陪伴对话与小游戏
- **连点反应与轻抚手势：** 点 1 下好奇歪头，2–3 下开心蹦跳，4–6 下猫傲娇扭头、狗兴奋停不下来，7 下起犯困歇息；来回轻抚头、下巴或尾巴会触发不同反应，摸太久还会歇爪或趴下；眼睛和耳朵会轻轻跟随鼠标移动。
- **活在桌面的日常片段：** 上班时偶尔随口说一句；随机在手绘小水池边摸鱼（Mitten 爪子拨鱼、鼠标一靠近就假装看风景冒「…」，Bingo 趴着追鱼看）；待机时还有猫捉虫洗脸、狗玩球追尾等小片段。
- **陪伴与小游戏：** 长按宠物或右键点击「陪我一会儿」，可以聊聊「有点累」「好烦啊」，或玩 **逗猫棒**（Mitten）/ **扔球**（Bingo）、**捉迷藏**、**猜爪子**、**一起发呆**。
- **本机短期记忆（可选）：** 当天 6 小时内自然回问一次，仅暂存在本机内存中，可在 *设置 → 数据* 关闭，且不会写入任何备份或导出文件。

### 5. 心情日记、月度/年度简报与 Markdown 导出
- 右键或托盘打开宠物旁边的半透明**心情日记小框**（或在下班卡片里直接写），**不强制选心情**，支持补写与修改过去任意一天；同一天接着写自动空一行合并，日历里保留每次保存的**历史版本**并可随时恢复。
- 可选开启**月度 / 年度简报**，在每月 / 每年第一个工作日由宠物递上，汇总心情分布、健康打卡、共同奋战时长与宠物头像寄语。
- **为 Obsidian / Notion 友好设计：** 支持导出为**日记文件包**（一天一篇 `.md` 打包成 `.zip`，文件名如 `2026-12-08.md`，可直接拖进 **Obsidian** 当每日笔记或上传至 **Notion** 导入）或**月度合集**（一月一篇 `.md`）。完整配置与数据 JSON 备份/导入位于 *设置 → 数据*。

### 6. 一键隐身与开会自动隐身
- 默认全局快捷键 **`Ctrl+Alt+H`**（macOS 为 `⌃⌥H`，可自定义），按下后宠物、气泡与节日特效**瞬间消失**、无拖沓动画；再按一次或点菜单栏 / 托盘爪子即可恢复。
- 支持在设置中勾选**双击宠物隐身**（默认关闭，避免与连点互动冲突），并可选开启**开会或共享屏幕时自动隐身**（腾讯会议、Zoom、Teams，默认关闭）。

### 7. 「夜间黑板」深色模式、4 色线条与中英双语
- 提供**蓝、橘、粉、灰** 4 种线条颜色，界面强调色同步切换。
- 支持浅色米白手绘纸与**夜间黑板**深色主题（墨绿黑板底与粉笔质感，默认跟随系统外观）。
- 完整**简体中文 / English** 双语界面（默认跟随系统语言，春节英文统一显示为 **Chinese New Year**），内置约 1 分钟配完的 5 步首次设置向导，并自动适配系统的「减弱动态效果」设置。

---

## 节日画廊与手绘速写本日历

HappyFoo 用三层节奏陪你过节：**可自定义提前期的每日倒计时**（默认圣诞节与春节提前 1 个月、元旦提前 1 周）、**节前最后 7 天穿戴节日装扮与摆件**，以及**节日当天约 10 秒的鼠标穿透特效**（可选「全屏」「只在宠物周围」或「关闭」）—— 搭配 100% 离线的**手绘速写本日历**与**「夜间黑板」深色模式**。

<div align="center">
  <img src="assets/readme/demo-festivals.gif" alt="HappyFoo 节日特效、手绘速写本日历与夜间黑板模式 — Mitten 圣诞飘雪、Bingo 春节舞狮烟花红包，以及浅色手绘纸与夜间黑板双主题日历" width="800" />
  <br />
  <sub><em>Mitten 圣诞帽与手绘飘雪 → Bingo 舞狮帽与春节烟花红包 → 离线手绘速写本日历（浅色纸感 & 夜间黑板深色模式）。</em></sub>
</div>

<br />

| 节日 | 节前 7 天装扮与摆件 | 节日当天特效 |
| --- | --- | --- |
| **圣诞节（Christmas）** | 红色大绒球圣诞帽、身后小圣诞树、礼物堆、冬青与拐杖糖、闪烁小星星 | 线条配色的手绘六角飘雪 |
| **元旦（New Year's Day）** | 条纹彩点新年小纸帽 | 彩色手绘涂鸦烟花 |
| **春节（Chinese New Year）** | 舞狮帽、轻晃的红灯笼、会「噼啪」炸响的鞭炮、菱形福字、红包、金元宝与梅花 | 红金手绘烟花与翻滚飘落的红包 |

---

## 「共同奋战」

当你连续活跃操作约 10 分钟后，Mitten 或 Bingo 会趴到一台小笔记本前，交替抬起前爪陪你一起敲键盘、眼神跟着屏幕左右扫动；如果连续奋战超过 60 分钟，它们会露出疲惫的样子并邀请你一起伸个懒腰。下班时还会告诉你今天共同奋战了多久，并记入每日统计与心情日记。

**隐私实现说明：**
- 仅读取操作系统自带的**空闲时长接口**（macOS 使用 `CGEventSourceSecondsSinceLastEventType`，Windows 使用 `GetLastInputInfo`）。
- **绝不记录任何按键内容**，不截屏，不读取你正在使用的窗口文字。
- **无需授予 macOS 辅助功能（Accessibility）权限。**

---

## 隐私与零数据收集

HappyFoo 坚持彻底的本机优先设计：

- **所有数据只存本机：** 设置、日历事件、心情日记与每日统计全部保存在本地单一 `data.json` 文件中：
  - **macOS：** `~/Library/Application Support/HappyFoo/data.json`
  - **Windows：** `%APPDATA%\HappyFoo\data.json`
- **无账号、不上云、无统计埋点：** 不需要登录，没有第三方分析 SDK，不会上传任何日记、计划或使用行为。
- **唯一可选的联网行为：** 在 *设置 → 通用* 开启「启动时检查新版本」后，仅访问 **GitHub Releases**（`MewemeW/HappyFoo`）获取最新版本号并提醒你，绝不会自动下载或静默安装；随时可关闭。
- **透明可控的诊断信息：** 在 *设置 → 反馈* 中点击「复制诊断信息」时，会先完整展示将要复制的内容（仅含版本号、系统信息、屏幕分辨率、当前宠物、功能开关及脱敏后的近期错误日志），**绝不包含**日记内容、下班想做的事、日历事件标题或提醒话术。

---

## 首次打开放行指南（未签名安装包）

HappyFoo 早期开源版本暂未购买 Apple 开发者证书或 Windows 代码签名证书，首次安装打开时系统会弹出安全提示，属正常现象。请按以下步骤放行：

### macOS（Gatekeeper 放行）

1. 打开下载好的 `.dmg` 镜像，将 **HappyFoo.app** 拖入**应用程序（Applications）**文件夹。
2. **方式一（右键打开）：** 在访达 → **应用程序**中，**右键点击**（或按住 `Control` 点击）**HappyFoo.app** → 选择**打开** → 在弹窗中再次点击**打开**。
3. **方式二（系统设置，适用于 macOS Sequoia 及更新系统）：** 若直接双击被拦截，请打开 **系统设置 → 隐私与安全性**，向下滚动到「安全性」一栏，点击 HappyFoo 旁的**仍要打开**，并输入密码或验证触控 ID。
4. **方式三（终端兜底）：** 若提示「已损坏，无法打开」或仍被隔离属性拦截，可在终端运行以下命令清除隔离标记后再正常打开：
   ```bash
   xattr -cr /Applications/HappyFoo.app
   ```

### Windows（SmartScreen 放行）

1. 双击下载的 `HappyFoo_*.exe` 安装包。
2. 弹出 **「Windows 已保护你的电脑」** 提示时，点击左侧的 **更多信息**。
3. 点击底部的 **仍要运行** 即可继续安装。

---

## 社群与反馈

- **报告问题：** [GitHub Issues](https://github.com/MewemeW/HappyFoo/issues)
- **功能建议与交流：** [GitHub Discussions](https://github.com/MewemeW/HappyFoo/discussions)

反馈问题时可在 *设置 → 反馈* 中使用「复制诊断信息」，预览后复制到剪贴板附上。项目达到 30+ GitHub Stars 后将开放企业微信交流群与 Discord 社群。

---

## 从源码构建

### 环境要求
- [Node.js](https://nodejs.org/) 20+ 与 `npm`
- 构建桌面版还需安装 [Rust 工具链](https://rustup.rs/) 与 [Tauri 2 系统构建依赖](https://v2.tauri.app/start/prerequisites/)

### 常用命令

```bash
# 1. 安装依赖
npm install

# 2. 启动网页原型与时间机器调试面板（http://localhost:5288）
npm run dev

# 3. 启动 Tauri 2 桌面版开发模式
npm run desktop

# 4. 打包原生桌面安装包（macOS .dmg / Windows .exe）
npm run desktop:build
```

---

## 致谢与许可协议

- **HappyFoo** 基于 [MIT License](./LICENSE) 开源（`Copyright (c) 2026 MewemeW`）。
- **各国节假日数据署名（`date-holidays`）：** 美国、英国、日本等国家和地区的法定节假日数据来源于 [`date-holidays`](https://github.com/commenthol/date-holidays)，其节假日数据集采用 **知识共享署名-相同方式共享 4.0 国际许可协议（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）**（库代码为 MIT 许可），特此署名致谢。
- **中国节假日与调休（`chinese-days`）：** 中国法定节假日及调休补班安排由 [`chinese-days`](https://github.com/vsme/chinese-days) 提供（MIT 许可）。
- **农历与二十四节气（`tyme4ts`）：** 农历日期、传统节日与节气由 [`tyme4ts`](https://github.com/6tail/tyme4ts) 本地计算（MIT 许可）。
- **字体（`Noto Serif SC`）：** 标题使用开源免费的思源宋体 [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC)（**SIL Open Font License 1.1 / SIL OFL** 许可）；正文使用系统默认字体（苹方 / 微软雅黑 / Noto Sans SC）。
- **骨骼动画播放器：** 宠物骨骼动画由 HappyFoo 自研的轻量 WebGL 播放器（`src/petsv4/player.ts`）驱动，**安装包与源码中均不包含任何 Spine 官方专有运行时**，与 MIT 开源协议完全兼容。
