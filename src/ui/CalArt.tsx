/**
 * Vector illustrations & UI icons for the Bento Calendar:
 * - Luminous festive 2×2 hero card scenes (Christmas Eve, Christmas, New Year, CNY, Mid-Autumn, etc.)
 * - Compact 1×1 festive emblems for Standard Month View
 * - Glowing 3D-style Countdown Banner artwork (gift box, lantern, moon, off-work dusk)
 * - Crisp minimalist icons (padlock, bento/month toggles, close)
 */
import type { ReactNode } from 'react';
import type { CountdownState, HeroTheme } from './calBento';

/* ---------- Minimalist UI icons ---------- */

export function LockIcon() {
  return (
    <svg className="cal-lock-ico" viewBox="0 0 16 16" width={13} height={13} aria-hidden="true">
      <path d="M5 7V5.2a3 3 0 0 1 6 0V7" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" />
      <rect x={3.2} y={7} width={9.6} height={6.8} rx={1.8} fill="none" stroke="currentColor" strokeWidth={1.35} />
    </svg>
  );
}

export function BentoIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <rect x={1.5} y={1.5} width={7} height={4.5} rx={1.3} fill="currentColor" opacity={0.85} />
      <rect x={10} y={1.5} width={4.5} height={4.5} rx={1.3} fill="currentColor" opacity={0.55} />
      <rect x={1.5} y={7.5} width={4.5} height={7} rx={1.3} fill="currentColor" opacity={0.55} />
      <rect x={7.5} y={7.5} width={7} height={7} rx={1.3} fill="currentColor" />
    </svg>
  );
}

export function GridIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      {[2, 6.5, 11].map((y) =>
        [2, 6.5, 11].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width={3} height={3} rx={0.8} fill="currentColor" opacity={y === 2 ? 0.55 : 0.9} />),
      )}
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

export function SwitchIcon() {
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} aria-hidden="true">
      <path d="M3 5.5h9.5m0 0L10 3m2.5 2.5L10 8M13 10.5H3.5m0 0L6 8m-2.5 2.5L6 13" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- Countdown Banner Illustration ---------- */

export function CountdownArt({ art }: { art: CountdownState['art'] }) {
  if (art === 'lantern') {
    return (
      <svg className="cal-cd-art" viewBox="0 0 76 68" aria-hidden="true">
        <defs>
          <radialGradient id="cd-lan-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff6b4a" stopOpacity={0.42} />
            <stop offset="100%" stopColor="#ff6b4a" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="cd-lan-body" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#ff6654" />
            <stop offset="65%" stopColor="#d92626" />
            <stop offset="100%" stopColor="#991418" />
          </radialGradient>
        </defs>
        <circle cx={38} cy={35} r={30} fill="url(#cd-lan-glow)" />
        <path d="M38 6v8" stroke="#f5c451" strokeWidth={2.2} strokeLinecap="round" />
        <rect x={30} y={13} width={16} height={5} rx={2} fill="#f0b63a" />
        <ellipse cx={38} cy={33} rx={19} ry={16} fill="url(#cd-lan-body)" />
        <path d="M38 17v32M38 17c-9 6-9 26 0 32M38 17c9 6 9 26 0 32" fill="none" stroke="#f7cb5c" strokeWidth={1.2} opacity={0.75} />
        <rect x={30} y={48} width={16} height={4.5} rx={2} fill="#f0b63a" />
        <path d="M34 52.5l-1.5 10M38 52.5v11.5M42 52.5l1.5 10" stroke="#e54434" strokeWidth={2} strokeLinecap="round" />
        <g fill="#ffe282">
          <circle cx={14} cy={22} r={2} />
          <circle cx={63} cy={20} r={1.8} />
          <circle cx={60} cy={46} r={1.5} />
        </g>
      </svg>
    );
  }

  if (art === 'moon') {
    return (
      <svg className="cal-cd-art" viewBox="0 0 76 68" aria-hidden="true">
        <defs>
          <radialGradient id="cd-moon-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffd978" stopOpacity={0.38} />
            <stop offset="100%" stopColor="#ffd978" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="cd-moon-disc" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fff4be" />
            <stop offset="65%" stopColor="#f5c84c" />
            <stop offset="100%" stopColor="#d99a26" />
          </radialGradient>
        </defs>
        <circle cx={39} cy={34} r={30} fill="url(#cd-moon-glow)" />
        <circle cx={39} cy={33} r={18} fill="url(#cd-moon-disc)" />
        <path d="M16 47c3-5 10-6 15-3 4-4 12-4 16 1 5-1 11 2 11 7H15c-2 0-2-4 1-5Z" fill="#fff7dc" opacity={0.85} />
        <g fill="#ffe99c">
          <circle cx={16} cy={20} r={1.8} />
          <circle cx={62} cy={22} r={2.1} />
          <circle cx={23} cy={14} r={1.2} />
        </g>
      </svg>
    );
  }

  if (art === 'offwork') {
    return (
      <svg className="cal-cd-art" viewBox="0 0 76 68" aria-hidden="true">
        <defs>
          <radialGradient id="cd-dusk-glow" cx="50%" cy="52%" r="50%">
            <stop offset="0%" stopColor="#ff9e5e" stopOpacity={0.38} />
            <stop offset="100%" stopColor="#ff9e5e" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="cd-sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffe17d" />
            <stop offset="55%" stopColor="#ff8e53" />
            <stop offset="100%" stopColor="#e8584d" />
          </linearGradient>
        </defs>
        <circle cx={40} cy={36} r={30} fill="url(#cd-dusk-glow)" />
        {/* Warm setting sun */}
        <circle cx={40} cy={38} r={15} fill="url(#cd-sun)" />
        {/* Soft horizon clouds */}
        <path d="M14 48c2-5 9-6 14-3 3-4 10-4 14 0 4-3 11-2 14 2 4 0 7 3 6 6H14c-3 0-3-4 0-5Z" fill="#fff3e0" opacity={0.92} />
        {/* Tiny twilight sparkles */}
        <g fill="#ffe28a">
          <path d="M22 18l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2Z" />
          <circle cx={59} cy={22} r={2} />
          <circle cx={54} cy={14} r={1.3} />
          <circle cx={15} cy={32} r={1.4} />
        </g>
      </svg>
    );
  }

  // Default: Glowing emerald gift box with red-gold ribbon & sparkles (honoring reference!)
  return (
    <svg className="cal-cd-art" viewBox="0 0 78 68" aria-hidden="true">
      <defs>
        <radialGradient id="cd-gift-glow" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#42d47e" stopOpacity={0.4} />
          <stop offset="55%" stopColor="#2ab062" stopOpacity={0.14} />
          <stop offset="100%" stopColor="#2ab062" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="cd-box-left" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#249e58" />
          <stop offset="100%" stopColor="#14693a" />
        </linearGradient>
        <linearGradient id="cd-box-right" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#35c470" />
          <stop offset="100%" stopColor="#1c8a4b" />
        </linearGradient>
        <linearGradient id="cd-box-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#52e08d" />
          <stop offset="100%" stopColor="#28ab5e" />
        </linearGradient>
        <linearGradient id="cd-ribbon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff745c" />
          <stop offset="100%" stopColor="#d63229" />
        </linearGradient>
      </defs>
      <circle cx={40} cy={38} r={30} fill="url(#cd-gift-glow)" />
      {/* Isometric 3D emerald gift box */}
      <polygon points="18,30 39,39 39,60 18,50" fill="url(#cd-box-left)" />
      <polygon points="39,39 60,30 60,50 39,60" fill="url(#cd-box-right)" />
      {/* Lid */}
      <polygon points="16,25 39,16 62,25 39,34" fill="url(#cd-box-top)" />
      <polygon points="16,25 39,34 39,40 16,31" fill="#1e8b4c" />
      <polygon points="39,34 62,25 62,31 39,40" fill="#2db866" />
      {/* Ribbons */}
      <polygon points="26,28.8 31,30.8 31,56.2 26,53.8" fill="url(#cd-ribbon)" />
      <polygon points="47,30.8 52,28.8 52,53.8 47,56.2" fill="url(#cd-ribbon)" />
      <polygon points="25,21.5 31,19.1 53,28.5 47,30.9" fill="#ff7d66" />
      <polygon points="25,28.5 47,19.1 53,21.5 31,30.9" fill="#f05543" />
      {/* Bow */}
      <path d="M39 24 C32 14 23 16 27 23 C29 26 36 25 39 24 Z" fill="#ff745c" stroke="#ffd27d" strokeWidth={0.9} />
      <path d="M39 24 C46 14 55 16 51 23 C49 26 42 25 39 24 Z" fill="#f04f3e" stroke="#ffd27d" strokeWidth={0.9} />
      <circle cx={39} cy={24} r={3} fill="#ffd27d" />
      {/* Floating golden sparkles */}
      <g fill="#ffe285">
        <path d="M13 20l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1Z" />
        <path d="M66 19l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2Z" />
        <circle cx={65} cy={43} r={1.8} />
        <circle cx={14} cy={45} r={1.5} />
        <circle cx={49} cy={12} r={1.4} />
        <circle cx={27} cy={12} r={1.2} />
      </g>
    </svg>
  );
}

/* ---------- 2×2 Hero Festival Card Illustrations ---------- */

export function HeroScene({ theme, banner }: { theme: HeroTheme; banner?: string }) {
  switch (theme) {
    case 'christmas-eve':
      return <ChristmasEveArt />;
    case 'christmas':
      return <ChristmasArt />;
    case 'newyear':
      return <NewYearArt banner={banner ?? 'HAPPY NEW YEAR'} />;
    case 'cny-eve':
      return <CnyArt eve />;
    case 'cny':
      return <CnyArt />;
    case 'lantern':
      return <LanternArt />;
    case 'midautumn':
      return <MidAutumnArt />;
    case 'national':
      return <NationalArt />;
    case 'dragonboat':
      return <DragonBoatArt />;
    case 'qingming':
      return <QingmingArt />;
    case 'labour':
      return <LabourArt />;
    case 'valentine':
    case 'qixi':
      return <RomanceArt qixi={theme === 'qixi'} />;
    case 'halloween':
      return <HalloweenArt />;
    default:
      return <GenericHolidayArt />;
  }
}

/** 24 平安夜: sun, stars, plump crescent moon, snowman with blue scarf & candle, reindeer on snowy hills */
function ChristmasEveArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="ce-moon" cx="35%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff0a6" />
          <stop offset="65%" stopColor="#ffc847" />
          <stop offset="100%" stopColor="#e59d1f" />
        </radialGradient>
        <radialGradient id="ce-snow" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#e8eef8" />
          <stop offset="100%" stopColor="#cfd9ec" />
        </radialGradient>
        <linearGradient id="ce-deer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c78b57" />
          <stop offset="100%" stopColor="#945b2f" />
        </linearGradient>
      </defs>
      {/* Snowy hills */}
      <path d="M0 148 Q58 130 120 146 T220 142 L220 175 L0 175 Z" fill="#eef4ff" opacity={0.85} />
      <path d="M0 158 Q90 144 165 156 T220 154 L220 175 L0 175 Z" fill="#ffffff" />

      {/* Top-left warm golden sun */}
      <g transform="translate(26 24)">
        <circle r={7.5} fill="#ffd24c" />
        <circle r={11} fill="#ffd24c" opacity={0.2} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1={0} y1={-10} x2={0} y2={-13} stroke="#f5b82e" strokeWidth={1.8} strokeLinecap="round" transform={`rotate(${a})`} />
        ))}
      </g>
      {/* Twinkling stars */}
      <g fill="#f6c438">
        <path d="M56 36l1.8 4.4 4.4 1.8-4.4 1.8-1.8 4.4-1.8-4.4-4.4-1.8 4.4-1.8Z" opacity={0.9} />
        <path d="M148 22l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4Z" opacity={0.85} />
      </g>
      {/* Top-right plump golden crescent moon */}
      <path d="M188 15 A19 19 0 1 1 163 40 A15 15 0 1 0 188 15 Z" fill="url(#ce-moon)" />

      {/* Bottom-left cute 3D snowman */}
      <g transform="translate(34 146)">
        <ellipse cx={0} cy={14} rx={17} ry={4} fill="#b7c6df" opacity={0.45} />
        <circle cx={0} cy={2} r={14.5} fill="url(#ce-snow)" />
        <circle cx={0} cy={-16} r={10.5} fill="url(#ce-snow)" />
        {/* Hat */}
        <rect x={-9} y={-27} width={18} height={3} rx={1.5} fill="#2f3b54" />
        <rect x={-6.5} y={-35} width={13} height={9} rx={2} fill="#3d4c6b" />
        <rect x={-6.5} y={-29} width={13} height={2.2} fill="#e05147" />
        {/* Face */}
        <circle cx={-3.5} cy={-18} r={1.3} fill="#253047" />
        <circle cx={3.5} cy={-18} r={1.3} fill="#253047" />
        <polygon points="0,-16 7,-14.5 0,-13.2" fill="#f07e2d" />
        {/* Blue scarf */}
        <path d="M-9.5 -8.5 Q0 -5 9.5 -8.5 L10 -4.5 Q0 -1 -10 -4.5 Z" fill="#4f79e8" />
        <path d="M4 -5.5 L7.5 6 L12 4.5 L8.5 -6.5 Z" fill="#3a63d4" />
        {/* Buttons */}
        <circle cx={0} cy={0} r={1.4} fill="#3b4d70" />
        <circle cx={0} cy={5.5} r={1.4} fill="#3b4d70" />
      </g>
      {/* Tiny candle beside snowman */}
      <g transform="translate(68 152)">
        <rect x={-3} y={-8} width={6} height={11} rx={1.5} fill="#fff3db" stroke="#e4cfa8" strokeWidth={0.8} />
        <path d="M0 -15 C2.8 -12 2.5 -8.5 0 -8.5 C-2.5 -8.5 -2.8 -12 0 -15 Z" fill="#ffb838" />
        <circle cx={0} cy={-12} r={5.5} fill="#ffcf5c" opacity={0.25} />
      </g>

      {/* Bottom-right cute reindeer */}
      <g transform="translate(182 144)">
        <ellipse cx={0} cy={17} rx={18} ry={4} fill="#b7c6df" opacity={0.4} />
        {/* Legs */}
        <rect x={-11} y={2} width={3.6} height={14} rx={1.8} fill="#8a5229" />
        <rect x={-3} y={3} width={3.6} height={13} rx={1.8} fill="#a86a3a" />
        <rect x={6} y={3} width={3.6} height={13} rx={1.8} fill="#8a5229" />
        <rect x={11} y={2} width={3.6} height={14} rx={1.8} fill="#a86a3a" />
        {/* Body */}
        <ellipse cx={2} cy={0} rx={16} ry={9.5} fill="url(#ce-deer)" />
        <ellipse cx={2} cy={2} rx={11} ry={5.5} fill="#e6be95" opacity={0.55} />
        {/* Tail */}
        <circle cx={17.5} cy={-4} r={3.2} fill="#f2dfc9" />
        {/* Neck & head */}
        <path d="M-12 -2 L-16 -18 L-6 -17 L-5 -2 Z" fill="url(#ce-deer)" />
        <ellipse cx={-14} cy={-19} rx={8.5} ry={6.5} fill="url(#ce-deer)" />
        <ellipse cx={-19} cy={-17.5} rx={4} ry={3} fill="#e6be95" />
        {/* Red nose & eye */}
        <circle cx={-22} cy={-18} r={2.2} fill="#e0433a" />
        <circle cx={-13} cy={-20.5} r={1.3} fill="#2a1d14" />
        {/* Antlers */}
        <path d="M-11 -25 L-9 -34 M-10 -30 L-5 -32 M-15 -24 L-18 -33 M-16.5 -29 L-21 -30" fill="none" stroke="#804b24" strokeWidth={2} strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** 25 圣诞节: snowflake, golden bell, tilted Santa hat perched on '25', decorated tree, gift boxes */
function ChristmasArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="cm-bell" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff1a3" />
          <stop offset="60%" stopColor="#f5b935" />
          <stop offset="100%" stopColor="#cc8516" />
        </radialGradient>
        <linearGradient id="cm-tree" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#56c768" />
          <stop offset="100%" stopColor="#268740" />
        </linearGradient>
        <linearGradient id="cm-hat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ef4340" />
          <stop offset="100%" stopColor="#b81a21" />
        </linearGradient>
      </defs>
      {/* Snowy hills */}
      <path d="M0 150 Q75 136 140 148 T220 144 L220 175 L0 175 Z" fill="#fff0ee" opacity={0.85} />
      <path d="M0 160 Q110 148 220 156 L220 175 L0 175 Z" fill="#ffffff" />

      {/* Top-left snowflake */}
      <g transform="translate(26 26)" stroke="#5c9cf0" strokeWidth={1.7} strokeLinecap="round">
        {[0, 60, 120].map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <line x1={0} y1={-10} x2={0} y2={10} />
            <path d="M-2.5 -7 L0 -4.8 L2.5 -7 M-2.5 7 L0 4.8 L2.5 7" fill="none" />
          </g>
        ))}
      </g>

      {/* Santa hat perched neatly on top-left of the '25' number */}
      <g transform="translate(81 49) rotate(-15)">
        <path d="M-20 4 C-16 -14 -2 -24 14 -16 C19 -13 22 -7 23 -2 C14 -6 10 -2 12 4 Z" fill="url(#cm-hat)" />
        <rect x={-23} y={0} width={38} height={8} rx={4} fill="#ffffff" stroke="#f0dede" strokeWidth={0.8} />
        <circle cx={23} cy={-2} r={5} fill="#ffffff" stroke="#f0dede" strokeWidth={0.8} />
      </g>

      {/* Top-right glossy golden bell */}
      <g transform="translate(186 28) rotate(10)">
        <circle cx={0} cy={-13} r={3} fill="#e09a1d" />
        <path d="M-11 6 C-11 -6 -7 -13 0 -13 C7 -13 11 -6 11 6 L14 11 H-14 Z" fill="url(#cm-bell)" />
        <ellipse cx={0} cy={11} rx={14} ry={3} fill="#d68f18" />
        <circle cx={0} cy={13.5} r={3.2} fill="#ffe587" />
      </g>

      {/* Bottom-left cute 3D Christmas tree */}
      <g transform="translate(38 148)">
        <ellipse cx={0} cy={15} rx={20} ry={4.5} fill="#d9c6c4" opacity={0.45} />
        <rect x={-5} y={4} width={10} height={11} rx={2} fill="#8c5830" />
        <path d="M0 -42 C8 -29 14 -22 19 -17 C15 -16 12 -16 10 -16 C16 -8 21 -1 25 5 C8 8 -8 8 -25 5 C-21 -1 -16 -8 -10 -16 C-12 -16 -15 -16 -19 -17 C-14 -22 -8 -29 0 -42 Z" fill="url(#cm-tree)" />
        {/* Star */}
        <path d="M0 -50 L2.2 -44.5 L8 -44 L3.5 -40.2 L5 -34.5 L0 -37.8 L-5 -34.5 L-3.5 -40.2 L-8 -44 L-2.2 -44.5 Z" fill="#ffd23f" />
        {/* Baubles */}
        <circle cx={-6} cy={-23} r={3} fill="#f04643" />
        <circle cx={6} cy={-16} r={2.8} fill="#ffd54a" />
        <circle cx={-9} cy={-6} r={3} fill="#4da0ff" />
        <circle cx={4} cy={-3} r={3} fill="#f04643" />
        <circle cx={12} cy={1} r={2.6} fill="#ffd54a" />
      </g>

      {/* Bottom-right pair of festive gift boxes */}
      <g transform="translate(178 148)">
        <ellipse cx={0} cy={14} rx={26} ry={4.5} fill="#d9c6c4" opacity={0.45} />
        {/* Smaller yellow box */}
        <g transform="translate(-17 0)">
          <rect x={-10} y={-8} width={20} height={19} rx={2.5} fill="#ffcf3f" />
          <rect x={-11.5} y={-11} width={23} height={5.5} rx={2} fill="#ffe066" />
          <rect x={-2.5} y={-11} width={5} height={22} fill="#e03a3e" />
          <path d="M0 -11 C-5 -18 -10 -15 -6 -11 Z M0 -11 C5 -18 10 -15 6 -11 Z" fill="#e03a3e" />
        </g>
        {/* Larger crimson box */}
        <g transform="translate(9 -3)">
          <rect x={-14} y={-12} width={28} height={26} rx={3} fill="#d92c3e" />
          <rect x={-15.5} y={-16} width={31} height={6.5} rx={2.2} fill="#ee4254" />
          <rect x={-3.2} y={-16} width={6.4} height={30} fill="#ffd247" />
          <path d="M0 -16 C-6 -24 -13 -21 -8 -16 Z M0 -16 C6 -24 13 -21 8 -16 Z" fill="#ffd247" />
        </g>
      </g>
    </svg>
  );
}

/** 1 元旦: curved golden HAPPY NEW YEAR arc, colorful fireworks, party popper & clinking champagne */
function NewYearArt({ banner }: { banner: string }) {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <path id="ny-arc" d="M44 66 Q110 22 176 66" />
        <linearGradient id="ny-champ" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe599" />
          <stop offset="100%" stopColor="#f7b940" />
        </linearGradient>
      </defs>
      {/* Curved golden text */}
      <text className="cal-ny-arc" fill="#c9881c" fontSize={13.5} fontWeight={700} letterSpacing="1.3">
        <textPath href="#ny-arc" startOffset="50%" textAnchor="middle">
          {banner}
        </textPath>
      </text>
      {/* Left firework (clear of arc text) */}
      <g transform="translate(22 72) scale(0.86)" stroke="#e5483f" strokeWidth={1.7} strokeLinecap="round">
        {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => (
          <line key={a} x1={0} y1={-6} x2={0} y2={-15} transform={`rotate(${a})`} stroke={a % 72 === 0 ? '#e5483f' : '#f4b531'} />
        ))}
      </g>
      {/* Right firework (clear of arc text & top-right holiday badge) */}
      <g transform="translate(196 76) scale(0.86)" stroke="#f4b531" strokeWidth={1.7} strokeLinecap="round">
        {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => (
          <line key={a} x1={0} y1={-5} x2={0} y2={-14} transform={`rotate(${a})`} stroke={a % 72 === 0 ? '#f4b531' : '#e86842'} />
        ))}
      </g>
      {/* Small emerald sparkle right of '1' */}
      <g transform="translate(160 98)" stroke="#3fa364" strokeWidth={1.5} strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1={0} y1={-4} x2={0} y2={-10} transform={`rotate(${a})`} />
        ))}
      </g>

      {/* Bottom-left confetti party popper */}
      <g transform="translate(34 146)">
        <polygon points="-14,14 -4,-12 14,4" fill="#f7be38" />
        <path d="M-8 1 L3 10 M-5 -5 L8 6" stroke="#e54b58" strokeWidth={2.5} />
        <ellipse cx={5} cy={-4} rx={3.5} ry={10.5} transform="rotate(-40 5 -4)" fill="#7d4ce0" />
        {/* Confetti streams */}
        <path d="M9 -12 Q16 -24 26 -20 M14 -6 Q24 -12 30 -4 M4 -16 Q4 -28 12 -32" fill="none" stroke="#4f8ef7" strokeWidth={2} strokeLinecap="round" />
        <path d="M12 -10 Q20 -18 22 -12" fill="none" stroke="#e54b58" strokeWidth={2} strokeLinecap="round" />
        <circle cx={24} cy={-26} r={2.5} fill="#e54b58" />
        <circle cx={32} cy={-12} r={2.2} fill="#3fa364" />
        <circle cx={14} cy={-32} r={2} fill="#f7be38" />
      </g>

      {/* Bottom-right clinking champagne flutes */}
      <g transform="translate(182 146)">
        <g transform="translate(-8 0) rotate(-14)">
          <path d="M-5 -24 H5 L3.5 -2 C3 4 -3 4 -3.5 -2 Z" fill="#e6f2ff" stroke="#bfd6f0" strokeWidth={1} />
          <path d="M-4 -14 H4 L3 -2 C2.5 3 -2.5 3 -3 -2 Z" fill="url(#ny-champ)" />
          <line x1={0} y1={3} x2={0} y2={16} stroke="#bfd6f0" strokeWidth={1.8} />
          <ellipse cx={0} cy={16} rx={6} ry={1.8} fill="#c8daf0" />
        </g>
        <g transform="translate(10 0) rotate(14)">
          <path d="M-5 -24 H5 L3.5 -2 C3 4 -3 4 -3.5 -2 Z" fill="#e6f2ff" stroke="#bfd6f0" strokeWidth={1} />
          <path d="M-4 -14 H4 L3 -2 C2.5 3 -2.5 3 -3 -2 Z" fill="url(#ny-champ)" />
          <line x1={0} y1={3} x2={0} y2={16} stroke="#bfd6f0" strokeWidth={1.8} />
          <ellipse cx={0} cy={16} rx={6} ry={1.8} fill="#c8daf0" />
        </g>
        {/* Clink sparkle */}
        <path d="M1 -32v6M-6 -29l4 3M8 -29l-4 3" stroke="#f5b82e" strokeWidth={1.7} strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** 除夕 / 春节: auspicious lanterns, gold ingots, hongbao & plum blossoms */
function CnyArt({ eve }: { eve?: boolean }) {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="cny-lan" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#ff6854" />
          <stop offset="68%" stopColor="#d92128" />
          <stop offset="100%" stopColor="#9c1018" />
        </radialGradient>
      </defs>
      {/* Warm clouds */}
      <path d="M0 154 Q60 142 120 154 T220 150 L220 175 L0 175 Z" fill="#ffe9df" opacity={0.8} />

      {/* Top-left hanging lantern */}
      <g transform="translate(30 32)">
        <line x1={0} y1={-32} x2={0} y2={-14} stroke="#d99a26" strokeWidth={1.8} />
        <rect x={-7} y={-15} width={14} height={4} rx={1.5} fill="#f2b838" />
        <ellipse cx={0} cy={0} rx={15} ry={12.5} fill="url(#cny-lan)" />
        <path d="M0 -12.5v25M0 -12.5c-7 5-7 20 0 25M0 -12.5c7 5 7 20 0 25" fill="none" stroke="#f7cc5c" strokeWidth={1} opacity={0.75} />
        <rect x={-7} y={11.5} width={14} height={3.5} rx={1.5} fill="#f2b838" />
        <path d="M-2.5 15l-1 9M0 15v10.5M2.5 15l1 9" stroke="#d92828" strokeWidth={1.6} strokeLinecap="round" />
      </g>

      {/* Top-right ornament: 福 diamond or second lantern (hung slightly lower to clear top-right holiday badge) */}
      {eve ? (
        <g transform="translate(184 56)">
          <line x1={0} y1={-56} x2={0} y2={-16} stroke="#d99a26" strokeWidth={1.5} />
          <rect x={-13} y={-13} width={26} height={26} rx={3} fill="#d9252b" transform="rotate(45)" />
          <rect x={-9.8} y={-9.8} width={19.6} height={19.6} fill="none" stroke="#f7cb5c" strokeWidth={1.2} transform="rotate(45)" />
          <text x={0} y={5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#ffe48c">
            福
          </text>
        </g>
      ) : (
        <g transform="translate(186 52)">
          <line x1={0} y1={-52} x2={0} y2={-12} stroke="#d99a26" strokeWidth={1.6} />
          <rect x={-6.5} y={-13} width={13} height={3.5} rx={1.5} fill="#f2b838" />
          <ellipse cx={0} cy={0} rx={13.5} ry={11} fill="url(#cny-lan)" />
          <path d="M0 -11v22M0 -11c-6.2 4.2-6.2 17.8 0 22M0 -11c6.2 4.2 6.2 17.8 0 22" fill="none" stroke="#f7cc5c" strokeWidth={1} opacity={0.75} />
          <rect x={-6.5} y={10} width={13} height={3.5} rx={1.5} fill="#f2b838" />
          <path d="M-2 13.5l-1 8M0 13.5v9M2 13.5l1 8" stroke="#d92828" strokeWidth={1.5} strokeLinecap="round" />
        </g>
      )}

      {/* Bottom-left red envelopes + gold ingot */}
      <g transform="translate(36 146)">
        <g transform="translate(-8 0) rotate(-12)">
          <rect x={-10} y={-22} width={20} height={28} rx={3} fill="#e03036" />
          <path d="M-10 -14 Q0 -6 10 -14" fill="none" stroke="#f7ca54" strokeWidth={1.5} />
          <circle cx={0} cy={-10} r={3.5} fill="#f7ca54" />
        </g>
        <g transform="translate(10 4) rotate(8)">
          <rect x={-9} y={-20} width={18} height={25} rx={2.5} fill="#c71f28" />
          <path d="M-9 -12 Q0 -5 9 -12" fill="none" stroke="#f7ca54" strokeWidth={1.4} />
          <circle cx={0} cy={-8.5} r={3} fill="#f7ca54" />
        </g>
        {/* Gold ingot */}
        <g transform="translate(22 10)">
          <ellipse cx={0} cy={-6} rx={7} ry={5} fill="#ffd554" />
          <path d="M-13 -6 Q-14 -1 -8 -3 H8 Q14 -1 13 -6 Q12 4 0 5 Q-12 4 -13 -6 Z" fill="#f0b429" />
        </g>
      </g>

      {/* Bottom-right firecrackers & plum blossom */}
      <g transform="translate(182 144)">
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${(i % 2 ? 1 : -1) * 6} ${-26 + i * 9}) rotate(${i % 2 ? 32 : -32})`}>
            <rect x={-4} y={0} width={8} height={14} rx={2} fill="#dc2930" />
            <rect x={-4} y={2} width={8} height={2} fill="#f5c647" />
            <rect x={-4} y={10} width={8} height={2} fill="#f5c647" />
          </g>
        ))}
        {/* Plum blossom */}
        <g transform="translate(-18 6)">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 5.2} cy={Math.sin((a * Math.PI) / 180) * 5.2} r={4.2} fill="#f0596c" />
          ))}
          <circle cx={0} cy={0} r={2.6} fill="#ffe48c" />
        </g>
      </g>
    </svg>
  );
}

function LanternArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* Warm soft sky glow */}
      <circle cx={36} cy={38} r={24} fill="#ffae5c" opacity={0.18} />
      <circle cx={184} cy={46} r={20} fill="#ffae5c" opacity={0.16} />
      <path d="M0 156 Q72 142 144 156 T220 150 L220 175 L0 175 Z" fill="#fff0e0" opacity={0.85} />
      {/* Glowing floating sky lanterns */}
      <g transform="translate(36 38) rotate(-6)">
        <path d="M-13 -13 Q0 -21 13 -13 L10 11 Q0 15 -10 11 Z" fill="#ff7648" />
        <ellipse cx={0} cy={10} rx={8.5} ry={3.2} fill="#ffe48c" />
        <circle cx={0} cy={8} r={2.6} fill="#fff7cc" />
      </g>
      <g transform="translate(184 46) rotate(7) scale(0.82)">
        <path d="M-13 -13 Q0 -21 13 -13 L10 11 Q0 15 -10 11 Z" fill="#ff944d" />
        <ellipse cx={0} cy={10} rx={8.5} ry={3.2} fill="#fff0ad" />
        <circle cx={0} cy={8} r={2.4} fill="#fff9db" />
      </g>
      {/* Cute bowl of tangyuan at bottom-right */}
      <g transform="translate(174 146)">
        <ellipse cx={0} cy={17} rx={20} ry={4} fill="#dfc5b2" opacity={0.45} />
        <circle cx={-8} cy={-8} r={7} fill="#fffdf8" stroke="#e6d6c3" strokeWidth={1} />
        <circle cx={7} cy={-9} r={7} fill="#fffdf8" stroke="#e6d6c3" strokeWidth={1} />
        <circle cx={0} cy={-3} r={7} fill="#fff5e6" stroke="#e6d6c3" strokeWidth={1} />
        <path d="M-22 -3 H22 C21 11 12 17 0 17 C-12 17 -21 11 -22 -3 Z" fill="#d94545" />
        <path d="M-13 5 Q0 9 13 5" fill="none" stroke="#ffd27d" strokeWidth={1.8} strokeLinecap="round" />
      </g>
      {/* Twinkles bottom-left */}
      <g fill="#f5b838">
        <path d="M32 134l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6Z" />
        <circle cx={52} cy={148} r={2.2} />
        <circle cx={148} cy={26} r={2} />
      </g>
    </svg>
  );
}

function MidAutumnArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="ma-moon" cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="62%" stopColor="#f8cc52" />
          <stop offset="100%" stopColor="#d99a26" />
        </radialGradient>
      </defs>
      {/* Golden full moon top-right */}
      <circle cx={180} cy={36} r={24} fill="#ffe48c" opacity={0.22} />
      <circle cx={180} cy={36} r={17} fill="url(#ma-moon)" />
      {/* Soft clouds */}
      <path d="M12 36c3-4 10-5 15-2 4-4 11-3 14 2 4 0 7 2 7 5H11c-2 0-2-4 1-5Z" fill="#e6ecfa" />
      <path d="M148 50c3-4 10-4 15-1 3-3 10-3 13 1 4 0 6 2 6 5h-35c-2 0-2-4 1-5Z" fill="#fff7df" opacity={0.9} />
      {/* Cute jade rabbit bottom-left */}
      <g transform="translate(38 148)">
        <ellipse cx={0} cy={12} rx={16} ry={4} fill="#cfd8eb" opacity={0.45} />
        <ellipse cx={-2} cy={2} rx={12} ry={9.5} fill="#ffffff" stroke="#dce3f2" strokeWidth={1} />
        <circle cx={7} cy={-8} r={7.5} fill="#ffffff" stroke="#dce3f2" strokeWidth={1} />
        <ellipse cx={4} cy={-21} rx={2.8} ry={8.5} transform="rotate(-14 4 -21)" fill="#ffffff" stroke="#dce3f2" strokeWidth={1} />
        <ellipse cx={9.5} cy={-20} rx={2.8} ry={8} transform="rotate(8 9.5 -20)" fill="#ffffff" stroke="#dce3f2" strokeWidth={1} />
        <circle cx={10} cy={-9} r={1.2} fill="#3a4563" />
        <circle cx={-14} cy={3} r={3.5} fill="#ffffff" />
      </g>
      {/* Golden mooncake bottom-right */}
      <g transform="translate(182 148)">
        <ellipse cx={0} cy={10} rx={16} ry={4} fill="#d6c7a9" opacity={0.45} />
        <rect x={-14} y={-8} width={28} height={18} rx={7} fill="#d98e32" />
        <ellipse cx={0} cy={-8} rx={14} ry={6} fill="#f0ad4e" />
        <ellipse cx={0} cy={-8} rx={9} ry={3.5} fill="none" stroke="#ffe09e" strokeWidth={1.2} />
      </g>
      {/* Osmanthus petals */}
      <g fill="#f5b82e" opacity={0.85}>
        <circle cx={56} cy={26} r={2.2} />
        <circle cx={140} cy={146} r={2.5} />
        <circle cx={78} cy={156} r={2} />
      </g>
    </svg>
  );
}

function NationalArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* Golden stars & fireworks */}
      <g transform="translate(30 30)" stroke="#e84338" strokeWidth={1.7} strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1={0} y1={-5} x2={0} y2={-13} transform={`rotate(${a})`} stroke={a % 90 === 0 ? '#e84338' : '#f5b82e'} />
        ))}
      </g>
      <g transform="translate(188 34)">
        <path d="M0 -13 L3.5 -4 L13 -3.5 L5.5 2.5 L8 12 L0 6.5 L-8 12 L-5.5 2.5 L-13 -3.5 L-3.5 -4 Z" fill="#f5b82e" />
      </g>
      {/* Flowing celebratory ribbons at bottom */}
      <path d="M-4 156 Q55 128 115 152 T224 142 L224 175 L-4 175 Z" fill="#ffe6df" opacity={0.75} />
      <path d="M12 152 Q65 134 115 150 T210 140" fill="none" stroke="#e53e38" strokeWidth={4} strokeLinecap="round" opacity={0.78} />
      <path d="M22 162 Q82 146 134 158 T212 152" fill="none" stroke="#f5b82e" strokeWidth={3} strokeLinecap="round" opacity={0.85} />
      <circle cx={58} cy={138} r={3} fill="#f5b82e" />
      <circle cx={166} cy={134} r={2.6} fill="#e53e38" />
    </svg>
  );
}

function DragonBoatArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* Gentle waves */}
      <path d="M0 152 Q28 142 56 152 T112 152 T168 152 T220 152 L220 175 L0 175 Z" fill="#dff5e7" />
      {/* Cute bamboo-leaf zongzi bottom-left */}
      <g transform="translate(42 142)">
        <path d="M0 -24 L20 12 Q0 18 -20 12 Z" fill="#3a9e5c" />
        <path d="M0 -24 L9 14 Q-6 16 -20 12 Z" fill="#52ba74" />
        <path d="M-12 -2 L13 2 M-8 -10 L10 -6" stroke="#e5533d" strokeWidth={2.2} strokeLinecap="round" />
      </g>
      {/* Bamboo leaves top-right */}
      <g transform="translate(184 28)" fill="#4cb36e">
        <ellipse cx={-8} cy={0} rx={14} ry={4.5} transform="rotate(-28 -8 0)" />
        <ellipse cx={6} cy={8} rx={12} ry={4} transform="rotate(24 6 8)" opacity={0.8} />
      </g>
      <circle cx={182} cy={146} r={4} fill="#f5b82e" opacity={0.7} />
    </svg>
  );
}

function QingmingArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* Swaying willow branch top-left */}
      <path d="M0 10 Q38 14 68 2" fill="none" stroke="#5ea878" strokeWidth={2} />
      <path d="M22 12 Q20 34 26 56 M46 9 Q44 28 50 46" fill="none" stroke="#7ec495" strokeWidth={1.4} />
      {[20, 32, 44].map((y, i) => (
        <ellipse key={i} cx={22 + i * 2} cy={y} rx={5.5} ry={2.4} transform={`rotate(24 ${22 + i * 2} ${y})`} fill="#54b375" />
      ))}
      {/* Spring swallow bottom-right */}
      <g transform="translate(180 144)">
        <path d="M-16 2 Q-4 -10 12 -4 Q2 2 14 10 Q0 6 -16 2 Z" fill="#325270" />
        <circle cx={-9} cy={0} r={1.3} fill="#ffffff" />
      </g>
      {/* Soft misty hill */}
      <path d="M0 156 Q72 138 144 154 T220 148 L220 175 L0 175 Z" fill="#e2f5e9" />
    </svg>
  );
}

function LabourArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* Warm radiant sun top-right */}
      <g transform="translate(184 30)">
        <circle r={14} fill="#ffd54f" />
        <circle r={20} fill="#ffd54f" opacity={0.22} />
      </g>
      {/* Puffy cloud top-left */}
      <path d="M16 32c3-5 10-6 15-2 4-5 12-4 16 1 5 0 8 3 8 7H15c-3 0-3-5 1-6Z" fill="#dceeff" />
      {/* Travel suitcase bottom-right */}
      <g transform="translate(180 146)">
        <rect x={-14} y={-12} width={28} height={22} rx={4} fill="#4c89e8" />
        <path d="M-6 -12v-5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5" fill="none" stroke="#2d5ea8" strokeWidth={2.2} />
        <line x1={-6} y1={-12} x2={-6} y2={10} stroke="#ffd247" strokeWidth={2.5} />
        <line x1={6} y1={-12} x2={6} y2={10} stroke="#ffd247" strokeWidth={2.5} />
      </g>
      {/* Green sprout bottom-left */}
      <g transform="translate(36 152)">
        <path d="M0 10V-4" stroke="#3da35d" strokeWidth={2.4} strokeLinecap="round" />
        <ellipse cx={-7} cy={-6} rx={7} ry={4} transform="rotate(-24 -7 -6)" fill="#52ba72" />
        <ellipse cx={7} cy={-8} rx={7} ry={4} transform="rotate(24 7 -8)" fill="#3da35d" />
      </g>
    </svg>
  );
}

function RomanceArt({ qixi }: { qixi?: boolean }) {
  const heart = (x: number, y: number, s: number, fill: string, rot = 0) => (
    <path
      key={`${x}-${y}`}
      d="M0 4 C-8 -4 -12 -11 -6 -15 C-2 -18 0 -13 0 -11 C0 -13 2 -18 6 -15 C12 -11 8 -4 0 4 Z"
      fill={fill}
      transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}
    />
  );
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {heart(32, 38, 1.05, '#f25c84', -14)}
      {heart(186, 36, 0.9, '#ff85a8', 16)}
      {heart(36, 150, 1.25, '#e33b6c', -8)}
      {heart(182, 148, 1.1, '#f77498', 12)}
      {qixi ? (
        <path d="M16 144 Q110 124 204 146" fill="none" stroke="#f5c451" strokeWidth={2} strokeDasharray="3 5" opacity={0.75} />
      ) : null}
      <g fill="#f5b838">
        <circle cx={60} cy={26} r={2.2} />
        <circle cx={158} cy={154} r={2} />
      </g>
    </svg>
  );
}

function HalloweenArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* Crescent moon top-right */}
      <path d="M188 18 A15 15 0 1 1 168 38 A12 12 0 1 0 188 18 Z" fill="#f7c948" />
      {/* Cute little ghost top-left */}
      <g transform="translate(32 36)">
        <path d="M-11 10 V-4 A11 11 0 0 1 11 -4 V10 L6 6 L0 10 L-6 6 Z" fill="#ffffff" stroke="#d9d0ec" strokeWidth={1} />
        <circle cx={-3.5} cy={-4} r={1.5} fill="#3c2b59" />
        <circle cx={3.5} cy={-4} r={1.5} fill="#3c2b59" />
      </g>
      {/* Smiling pumpkin bottom-right */}
      <g transform="translate(180 146)">
        <rect x={-2.5} y={-20} width={5} height={7} rx={1.5} fill="#4d8a47" />
        <ellipse cx={-8} cy={0} rx={11} ry={13} fill="#eb7323" />
        <ellipse cx={8} cy={0} rx={11} ry={13} fill="#eb7323" />
        <ellipse cx={0} cy={0} rx={10} ry={14} fill="#ff8e2b" />
        <polygon points="-6,-4 -2,-4 -4,-8" fill="#3a1e0e" />
        <polygon points="2,-4 6,-4 4,-8" fill="#3a1e0e" />
        <path d="M-7 4 Q0 9 7 4" fill="none" stroke="#3a1e0e" strokeWidth={2} strokeLinecap="round" />
      </g>
      <circle cx={34} cy={146} r={3} fill="#a07ae6" opacity={0.45} />
    </svg>
  );
}

function GenericHolidayArt() {
  return (
    <svg className="cal-hero-svg" viewBox="0 0 220 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g transform="translate(30 30)">
        <path d="M0 -10 L2.6 -3 L10 -2.6 L4.2 2 L6 9.5 L0 5.2 L-6 9.5 L-4.2 2 L-10 -2.6 L-2.6 -3 Z" fill="#f5b82e" />
      </g>
      <g transform="translate(186 32)" stroke="#e85d52" strokeWidth={1.6} strokeLinecap="round">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <line key={a} x1={0} y1={-4} x2={0} y2={-11} transform={`rotate(${a})`} />
        ))}
      </g>
      <path d="M12 152 Q52 134 94 150" fill="none" stroke="#4f8ef7" strokeWidth={3} strokeLinecap="round" opacity={0.65} />
      <path d="M132 148 Q170 132 208 148" fill="none" stroke="#f5b82e" strokeWidth={3} strokeLinecap="round" opacity={0.75} />
      <circle cx={38} cy={142} r={3.2} fill="#e85d52" opacity={0.8} />
      <circle cx={182} cy={146} r={3} fill="#3fa364" opacity={0.8} />
    </svg>
  );
}

/* ---------- Compact 1×1 Festive Mini Emblems (for Standard Month View) ---------- */

const MINI_ART: Record<HeroTheme, ReactNode> = {
  'christmas-eve': (
    <>
      <path d="M13 3 A6 6 0 1 1 5 11 A4.8 4.8 0 1 0 13 3 Z" fill="#f5b82e" />
      <circle cx={5} cy={5} r={1.6} fill="#7baaf7" />
    </>
  ),
  christmas: (
    <>
      <path d="M9 2 L14.5 12.5 H3.5 Z" fill="#34a853" />
      <rect x={7.8} y={12.5} width={2.4} height={2.5} fill="#8c5830" />
      <circle cx={9} cy={2} r={1.7} fill="#ffd23f" />
    </>
  ),
  newyear: (
    <g stroke="#e5483f" strokeWidth={1.5} strokeLinecap="round">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <line key={a} x1={9} y1={4.5} x2={9} y2={2} transform={`rotate(${a} 9 9)`} stroke={a % 90 === 0 ? '#e5483f' : '#f5b82e'} />
      ))}
    </g>
  ),
  'cny-eve': (
    <>
      <rect x={4} y={4} width={10} height={10} rx={1.5} fill="#d9252b" transform="rotate(45 9 9)" />
      <circle cx={9} cy={9} r={2.2} fill="#ffd54f" />
    </>
  ),
  cny: (
    <>
      <ellipse cx={9} cy={9} rx={5.8} ry={4.8} fill="#d9252b" />
      <rect x={6.5} y={3.2} width={5} height={1.8} rx={0.8} fill="#f5b82e" />
      <rect x={6.5} y={13} width={5} height={1.8} rx={0.8} fill="#f5b82e" />
    </>
  ),
  lantern: (
    <>
      <rect x={5} y={3} width={8} height={10} rx={4} fill="#ff7648" />
      <ellipse cx={9} cy={12} rx={3} ry={1.3} fill="#ffe285" />
    </>
  ),
  midautumn: <circle cx={9} cy={9} r={5.8} fill="#f5c23e" />,
  national: <path d="M9 2.5 L10.8 7 L15.5 7.3 L11.8 10.4 L13 15 L9 12.4 L5 15 L6.2 10.4 L2.5 7.3 L7.2 7 Z" fill="#e53e38" />,
  dragonboat: <path d="M9 2.5 L15 13.5 Q9 15.5 3 13.5 Z" fill="#3a9e5c" />,
  qingming: <ellipse cx={9} cy={9} rx={6} ry={3.2} transform="rotate(-30 9 9)" fill="#4cb36e" />,
  labour: <circle cx={9} cy={9} r={5.2} fill="#ffbf36" />,
  valentine: <path d="M9 14.5 C4 10.5 2 6.5 5 4.2 C7 2.8 8.6 4.4 9 5.6 C9.4 4.4 11 2.8 13 4.2 C16 6.5 14 10.5 9 14.5 Z" fill="#e33b6c" />,
  qixi: <path d="M9 14.5 C4 10.5 2 6.5 5 4.2 C7 2.8 8.6 4.4 9 5.6 C9.4 4.4 11 2.8 13 4.2 C16 6.5 14 10.5 9 14.5 Z" fill="#f25c84" />,
  halloween: <ellipse cx={9} cy={9.5} rx={6} ry={5} fill="#ff8a26" />,
  holiday: <path d="M9 2.5 L10.8 7 L15.5 7.3 L11.8 10.4 L13 15 L9 12.4 L5 15 L6.2 10.4 L2.5 7.3 L7.2 7 Z" fill="#f5b82e" />,
};

export function MiniHeroIcon({ theme }: { theme: HeroTheme }) {
  return (
    <svg className="cal-mini-art" viewBox="0 0 18 18" width={16} height={16} aria-hidden="true">
      {MINI_ART[theme]}
    </svg>
  );
}
