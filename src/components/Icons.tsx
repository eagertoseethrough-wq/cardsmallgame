import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function SwordIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="M13 19l6-6" />
      <path d="M16 16l4 4" />
      <path d="M19 21l2-2" />
    </svg>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M12 8v8" opacity="0.45" />
    </svg>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M19.5 12.572 12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572" />
    </svg>
  );
}

export function BoltIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z" />
    </svg>
  );
}

export function StarIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M12 2.5 14.9 9l7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.6 9.1 9 12 2.5z" />
    </svg>
  );
}

export function SkullIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="9" cy="12" r="1" fill="currentColor" />
      <circle cx="15" cy="12" r="1" fill="currentColor" />
      <path d="M8 20v-2a8 8 0 1 1 8 0v2H8z" />
      <path d="M12 17v3" />
    </svg>
  );
}

export function TitleLockup({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 120"
      className={className}
      role="img"
      aria-label="界限牌局"
    >
      <defs>
        <linearGradient id="crestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f5c97a" />
          <stop offset="55%" stopColor="#d9973b" />
          <stop offset="100%" stopColor="#9c6119" />
        </linearGradient>
        <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f5c97a" stopOpacity="0" />
          <stop offset="50%" stopColor="#f5c97a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#f5c97a" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Subtle geometric card emblem on left */}
      <g transform="translate(22, 16)">
        <rect
          x="6"
          y="8"
          width="54"
          height="74"
          rx="8"
          fill="#111827"
          stroke="url(#crestGrad)"
          strokeWidth="2.2"
          opacity="0.65"
          transform="rotate(-9 33 45)"
        />
        <rect
          x="18"
          y="4"
          width="54"
          height="74"
          rx="8"
          fill="#0f172a"
          stroke="url(#crestGrad)"
          strokeWidth="2.5"
        />
        <path
          d="M45 20L59 41L45 62L31 41Z"
          fill="none"
          stroke="url(#crestGrad)"
          strokeWidth="2"
        />
        <circle cx="45" cy="41" r="4.5" fill="#f5c97a" />
      </g>
      {/* Title Typography */}
      <text
        x="118"
        y="68"
        fill="#f8fafc"
        fontSize="54"
        fontWeight="700"
        letterSpacing="8"
        fontFamily="'PingFang TC','Noto Sans TC','Microsoft JhengHei',sans-serif"
      >
        界限牌局
      </text>
      <rect x="118" y="84" width="276" height="1.5" fill="url(#lineGrad)" />
      <text
        x="120"
        y="106"
        fill="#cbd5e1"
        fontSize="14.5"
        fontWeight="500"
        letterSpacing="3"
        fontFamily="'PingFang TC','Noto Sans TC','Microsoft JhengHei',sans-serif"
      >
        40+5 遞增卡牌對戰原型
      </text>
    </svg>
  );
}
