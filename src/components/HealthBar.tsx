import type { PlayerState } from '../engine/types';
import { BoltIcon, HeartIcon } from './Icons';

interface HealthBarProps {
  player: PlayerState;
  hitFlash?: boolean;
  targetable?: boolean;
  onTargetClick?: () => void;
  compact?: boolean;
}

const PCT_LABELS = [80, 60, 40, 20];

export function HealthBar({
  player,
  hitFlash = false,
  targetable = false,
  onTargetClick,
  compact = false,
}: HealthBarProps) {
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const isLow = hpPct <= 30;
  const barColor = isLow
    ? 'from-rose-600 to-rose-400'
    : player.id === 'player'
    ? 'from-emerald-600 to-teal-400'
    : 'from-rose-700 to-amber-500';

  const content = (
    <div
      className={`relative w-full rounded-xl border px-3 py-2 transition-colors ${
        targetable
          ? 'border-rose-400 bg-rose-950/35 ring-2 ring-rose-400 animate-target-glow cursor-pointer'
          : 'border-white/10 bg-slate-900/75'
      } ${hitFlash ? 'animate-hit-flash' : ''}`}
    >
      {/* Header line: name, HP numeric, deck counts */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <HeartIcon
            className={`h-4 w-4 shrink-0 ${
              isLow ? 'text-rose-400' : 'text-emerald-400'
            }`}
          />
          <span className="truncate text-sm font-semibold text-slate-100">
            {player.name}
          </span>
          {targetable && (
            <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-rose-200">
              直擊目標
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-sm font-bold text-slate-100">
            {player.hp}
            <span className="font-normal text-slate-400">/{player.maxHp}</span>
          </span>
          {!compact && (
            <span className="hidden text-slate-400 sm:inline">
              牌庫 {player.deck.length} · 手牌 {player.hand.length} · 特殊{' '}
              {player.specialDeck.length}
            </span>
          )}
        </div>
      </div>

      {/* Bar with 80 / 60 / 40 / 20% ticks */}
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800/90">
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ease-out ${barColor}`}
          style={{ width: `${hpPct}%` }}
        />
        {PCT_LABELS.map((pct) => (
          <div
            key={pct}
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-slate-950/85"
            style={{ left: `${pct}%` }}
          />
        ))}
      </div>

      {/* Threshold ticks & lightning indicators (untriggered = lit amber, triggered = dim) */}
      <div className="relative mt-1.5 flex items-center justify-between gap-1 font-mono text-[10px] tabular-nums">
        <span className="text-slate-400">
          {compact
            ? `庫 ${player.deck.length} · 手 ${player.hand.length} · 特 ${player.specialDeck.length}`
            : '血線特殊牌'}
        </span>
        <div className="flex items-center gap-2 sm:gap-3">
          {PCT_LABELS.map((pct, i) => {
            const triggered = player.thresholdsTriggered[i];
            const val = player.thresholds[i];
            return (
              <span
                key={pct}
                title={`${pct}% 門檻（${val} HP）${triggered ? '已觸發' : '未觸發'}`}
                className={`inline-flex items-center gap-0.5 transition-opacity ${
                  triggered
                    ? 'text-slate-600 line-through opacity-60'
                    : 'text-amber-300'
                }`}
              >
                <BoltIcon className="h-3 w-3 shrink-0" />
                <span>{pct}%</span>
                <span className="hidden text-slate-400 md:inline">
                  ({val})
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (targetable && onTargetClick) {
    return (
      <button
        type="button"
        onClick={onTargetClick}
        className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 rounded-xl"
      >
        {content}
      </button>
    );
  }

  return content;
}
