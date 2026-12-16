<div align="center">

[English](./README.md) | **简体中文**

# HappyFoo

**一只陪你上班、摸鱼、准点下班的手绘桌宠（macOS & Windows）**

[![最新版本](https://img.shields.io/github/v/release/MewemeW/HappyFoo?label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC)](https://github.com/MewemeW/HappyFoo/releases/latest)
[![macOS & Windows](https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-macOS%20%26%20Windows-lightgrey.svg)](https://github.com/MewemeW/HappyFoo/releases/latest)
[![100% 本机 · MIT](https://img.shields.io/badge/100%25%20%E6%9C%AC%E6%9C%BA-MIT-brightgreen.svg)](#隐私承诺)

<p>
  <img src="assets/readme/hero.gif" alt="HappyFoo 桌面展示 — 线条猫 Mitten 与西高地小狗 Bingo 的日常互动、水池边摸鱼与小笔记本共同奋战" width="800" />
</p>

认识一下住在你桌面上的两位小家伙：高冷话少的线条猫 **Mitten**，和精神热情的西高地小狗 **Bingo**。它们陪你敲键盘、在鱼池边摸鱼、陪你过每个节日，所有记录都只留在你的电脑里。

</div>

---

## 下载安装

| 平台 | 下载 |
| --- | --- |
| **macOS** | [下载 `.dmg` 安装包](https://github.com/MewemeW/HappyFoo/releases/latest) |
| **Windows** | [下载 `.exe` 安装包](https://github.com/MewemeW/HappyFoo/releases/latest) |

安静待在桌面上，不会挡住你的点击；随时点顶部菜单栏或系统托盘里的小爪子呼出。

<details>
<summary>首次打开遇到系统拦截？点此查看放行步骤</summary>

HappyFoo 是免费开源应用，首次安装打开时系统可能会弹出安全确认提示，按下面步骤放行即可：

**macOS**
1. 打开下载的 `.dmg`，将 **HappyFoo.app** 拖进 **应用程序（Applications）**。
2. 在访达 → **应用程序** 中，**右键点击** **HappyFoo.app** → 选择 **打开** → 弹窗里再点一次 **打开**。
3. 若在较新的 macOS 上仍被拦截，请打开 **系统设置 → 隐私与安全性**，滑到底部点击 HappyFoo 旁的 **仍要打开**。
4. 若提示「已损坏」或无法打开，请打开 **终端** 运行下面这行命令后再正常打开：
   ```bash
   xattr -cr /Applications/HappyFoo.app
   ```

**Windows**
1. 双击下载的 `HappyFoo_*.exe`。
2. 弹出 **「Windows 已保护你的电脑」** 时，点击 **更多信息**。
3. 点击 **仍要运行** 即可继续安装。

</details>

---

## 功能一览

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="assets/readme/feat-play-zh.gif" width="100%" alt="摸摸戳戳 Mitten 与 Bingo，长按玩逗猫棒等小游戏" />
      <p><strong>摸摸戳戳 &amp; 陪我一会儿</strong><br />
      点一点戳戳它，或来回轻抚头、下巴和尾巴。<strong>长按宠物</strong>（或右键 → <em>陪我一会儿</em>）就能聊两句，或玩逗猫棒、扔球、捉迷藏、猜爪子。</p>
    </td>
    <td width="50%" valign="top">
      <img src="assets/readme/feat-work-zh.gif" width="100%" alt="工作时段健康提醒与搬出小笔记本共同奋战" />
      <p><strong>健康提醒 &amp; 共同奋战</strong><br />
      在 <em>设置</em> 里定好上下班与喝水、起身、吃饭提醒（午休与节假日自动静音）。专心干活时，它也会搬出小笔记本陪你一起敲键盘。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="assets/readme/feat-offwork-zh.png" width="100%" alt="手绘下班小旗与下班想做的事提醒" />
      <p><strong>下班小旗 &amp; 下班想做的事</strong><br />
      右键 → <em>今天</em>，写下今晚下班想做的事。快到点时它会插起手绘小旗，准点喊你收工去过自己的生活。</p>
    </td>
    <td width="50%" valign="top">
      <img src="assets/readme/feat-festivals-zh.gif" width="100%" alt="圣诞飘雪、春节烟花红包与节日装扮" />
      <p><strong>手绘节假日日历 &amp; 节日特效</strong><br />
      右键 → <em>日历</em> 查看离线多国节假日、中国调休、农历节气与个人安排。圣诞、元旦、春节前 7 天换上节日装扮，当天还有飘雪或烟花特效。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="assets/readme/feat-diary-zh.png" width="100%" alt="离线手绘速写本日历、心情日记与导出按钮" />
      <p><strong>心情日记、简报 &amp; 导出笔记</strong><br />
      右键 → <em>心情日记</em> 随时记一句（心情可选），按月和按年收到宠物小简报；在日历里点 <em>导出…</em>，即可获取 Obsidian / Notion Markdown。</p>
    </td>
    <td width="50%" valign="top">
      <img src="assets/readme/feat-themes-zh.png" width="100%" alt="夜间黑板深色模式、Mitten 与 Bingo 切换及 4 种线条配色" />
      <p><strong>4 色线条、夜间黑板 &amp; 一键隐身</strong><br />
      在 <em>设置</em> 里随时切换 Mitten / Bingo、4 种线条配色与「<em>夜间黑板</em>」深色模式；按 <code>Ctrl+Alt+H</code>（macOS 为 <code>⌃⌥H</code>）瞬间隐身与恢复。</p>
    </td>
  </tr>
</table>

---

## 怎么用（30 秒上手）

| 操作 | 效果 |
| --- | --- |
| **拖动** | 把宠物挪到桌面任意位置 |
| **点击 / 轻抚** | 戳一戳看互动反应，或来回轻抚头、下巴、尾巴 |
| **长按** | 打开「陪我一会儿」，聊天或玩小游戏 |
| **右键宠物**（或点菜单栏 / 托盘爪子） | 打开 *今天*、*日历*、*心情日记* 或 *设置* |
| **`Ctrl+Alt+H`**（macOS 为 `⌃⌥H`） | 瞬间隐身 / 恢复（设置里还可选开会自动隐身） |

首次打开会有约 1 分钟的引导，帮你选好宠物、工作时间和节假日；之后随时都能在 **设置** 里调整。

---

## 隐私承诺

- **100% 本地离线：** 你的心情日记、计划、日历与设置全部保存在本机，不上云。
- **免登录、零追踪：** 无需账号，不收集使用数据，绝不读取你的按键内容或屏幕画面。
- **更新提醒完全可选：** 仅在你开启 *设置 → 通用* 里的版本检查时，提醒你 GitHub Releases 有新版本，绝不自动下载或静默安装。

---

## 反馈与交流

- **报告问题：** [GitHub Issues](https://github.com/MewemeW/HappyFoo/issues)
- **提建议 & 闲聊：** [GitHub Discussions](https://github.com/MewemeW/HappyFoo/discussions)

遇到问题也可以在应用内打开 **设置 → 反馈**，一键复制基础环境信息附上。项目达到 30+ Stars 后将开放交流社群。

---

<details>
<summary>开发者：从源码运行与构建</summary>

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

</details>

<details>
<summary>开源致谢与许可协议</summary>

- **HappyFoo** 基于 [MIT License](./LICENSE) 开源（`Copyright (c) 2026 MewemeW`）。
- **各国节假日数据署名（`date-holidays`）：** 美国、英国、日本等国家和地区的法定节假日数据来源于 [`date-holidays`](https://github.com/commenthol/date-holidays)，其节假日数据集采用 **知识共享署名-相同方式共享 4.0 国际许可协议（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）**（库代码为 MIT 许可），特此署名致谢。
- **中国节假日与调休（`chinese-days`）：** 中国法定节假日及调休补班安排由 [`chinese-days`](https://github.com/vsme/chinese-days) 提供（MIT 许可）。
- **农历与二十四节气（`tyme4ts`）：** 农历日期、传统节日与节气由 [`tyme4ts`](https://github.com/6tail/tyme4ts) 本地计算（MIT 许可）。
- **字体（`Noto Serif SC`）：** 标题使用开源免费的思源宋体 [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC)（**SIL Open Font License 1.1 / SIL OFL** 许可）；正文使用系统默认字体（苹方 / 微软雅黑 / Noto Sans SC）。
- **动画播放器：** 宠物动画由 HappyFoo 自研的轻量 WebGL 播放器（`src/petsv4/player.ts`）驱动，安装包与源码中均不包含任何 Spine 官方专有运行时，与 MIT 开源协议完全兼容。

</details>
