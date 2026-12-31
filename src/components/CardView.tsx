import type { CardInstance, FieldCard } from '../engine/types';
import { BoltIcon, HeartIcon, ShieldIcon, StarIcon, SwordIcon } from './Icons';

interface CardViewProps {
  card: CardInstance | FieldCard;
  mode: 'hand' | 'field' | 'preview';
  disabled?: boolean;
  selected?: boolean;
  targetable?: boolean;
  canAttackNow?: boolean;
  hasAttacked?: boolean;
  resetCount?: number;
  effectiveAtkPreview?: number | null;
  /** True for unrevealed enemy defense cards (renders card back with zero info leak) */
  hiddenEnemy?: boolean;
  onClick?: () => void;
}

function getCardPalette(card: CardInstance | FieldCard) {
  if (card.type === 'attack') {
    return {
      surface:
        'bg-gradient-to-br from-[#34161b] via-[#1d1318] to-[#111218]',
      border: 'border-rose-400/35 hover:border-rose-300/70',
      badge: 'bg-rose-950/90 text-rose-200 border-rose-400/50',
      iconWrap: 'text-rose-300/90',
      typeLabel: '攻擊',
      badgeText: String(card.value),
    };
  }
  if (card.type === 'defense') {
    return {
      surface:
        'bg-gradient-to-br from-[#132539] via-[#111a26] to-[#0f131a]',
      border: 'border-sky-400/35 hover:border-sky-300/70',
      badge: 'bg-sky-950/90 text-sky-200 border-sky-400/50',
      iconWrap: 'text-sky-300/90',
      typeLabel: '防禦',
      badgeText: String(card.value),
    };
  }
  if (card.type === 'life') {
    const isPositive = card.value > 0;
    if (isPositive) {
      return {
        surface:
          'bg-gradient-to-br from-[#102d24] via-[#101e1c] to-[#0e1417]',
        border: 'border-emerald-400/35 hover:border-emerald-300/70',
        badge: 'bg-emerald-950/90 text-emerald-200 border-emerald-400/50',
        iconWrap: 'text-emerald-300/90',
        typeLabel: '回復',
        badgeText: `+${card.value}`,
      };
    }
    return {
      surface:
        'bg-gradient-to-br from-[#30162b] via-[#1d121d] to-[#121118]',
      border: 'border-fuchsia-400/35 hover:border-fuchsia-300/70',
      badge: 'bg-fuchsia-950/90 text-fuchsia-200 border-fuchsia-400/50',
      iconWrap: 'text-fuchsia-300/90',
      typeLabel: '直傷',
      badgeText: `${card.value}`,
    };
  }
  return {
    surface:
      'bg-gradient-to-br from-[#352811] via-[#1f1911] to-[#131216]',
    border: 'border-amber-300/55 hover:border-amber-200/85',
    badge: 'bg-amber-950/90 text-amber-200 border-amber-300/60',
    iconWrap: 'text-amber-300',
    typeLabel: '特殊',
    badgeText: '特',
  };
}

function renderCardIcon(card: CardInstance | FieldCard, className: string) {
  if (card.type === 'attack') return <SwordIcon className={className} />;
  if (card.type === 'defense') return <ShieldIcon className={className} />;
  if (card.type === 'life') {
    return card.value > 0 ? (
      <HeartIcon className={className} />
    ) : (
      <BoltIcon className={className} />
    );
  }
  return <StarIcon className={className} />;
}

export function CardView({
  card,
  mode,
  disabled = false,
  selected = false,
  targetable = false,
  canAttackNow = false,
  hasAttacked = false,
  resetCount = 0,
  effectiveAtkPreview = null,
  hiddenEnemy = false,
  onClick,
}: CardViewProps) {
  const isField = mode === 'field';
  const isHand = mode === 'hand';
  const isInteractive = Boolean(onClick) && !disabled;

  const sizeClass = isField
    ? 'w-[96px] sm:w-[116px] md:w-[126px] min-h-[122px] sm:min-h-[138px] p-2 sm:p-2.5'
    : isHand
    ? 'w-[124px] sm:w-[136px] md:w-[144px] min-h-[164px] sm:min-h-[178px] p-2.5 sm:p-3 shrink-0'
    : 'w-full min-h-[110px] p-3';

  const ringClass = selected
    ? 'ring-2 ring-amber-300 -translate-y-2 shadow-[0_12px_28px_rgba(245,158,11,0.28)]'
    : targetable
    ? 'ring-2 ring-rose-400 animate-target-glow shadow-[0_0_24px_rgba(244,63,94,0.38)]'
    : canAttackNow
    ? 'ring-1 ring-amber-300/75 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
    : '';

  const interactiveClass = isInteractive
    ? 'cursor-pointer transition-transform duration-150 ease-out active:scale-[0.97] hover:-translate-y-1.5'
    : 'cursor-default';

  // V1.2: Face-down enemy defense card back (strictly hides name, value, ID, and skill)
  if (hiddenEnemy) {
    return (
      <button
        type="button"
        onClick={isInteractive ? onClick : undefined}
        disabled={!isInteractive}
        aria-label="敵方蓋牌防禦"
        className={`animate-card-enter relative flex flex-col items-center justify-between rounded-xl border border-sky-400/35 bg-gradient-to-br from-[#162235] via-[#101827] to-[#0b101b] text-center select-none shadow-lg ${sizeClass} ${ringClass} ${interactiveClass}`}
      >
        <div className="flex w-full items-center justify-between text-[10px] font-medium text-sky-300/80">
          <span className="inline-flex items-center gap-1">
            <ShieldIcon className="h-3.5 w-3.5" />
            蓋牌
          </span>
          <span className="font-mono text-slate-400">?</span>
        </div>

        <div className="my-1 flex h-12 w-12 items-center justify-center rounded-xl border border-sky-300/25 bg-sky-950/40">
          <svg
            viewBox="0 0 36 36"
            className="h-8 w-8 text-sky-300/70"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M18 3L31 18L18 33L5 18Z" />
            <path d="M18 9L25 18L18 27L11 18Z" opacity="0.55" />
            <circle cx="18" cy="18" r="2.2" fill="currentColor" />
          </svg>
        </div>

        <div className="w-full space-y-0.5">
          <div className="text-[11px] font-semibold text-sky-100">
            蓋牌防禦
          </div>
          <div className="text-[10px] text-slate-400">
            被打才顯現
          </div>
          {targetable && effectiveAtkPreview !== null && (
            <div className="pt-0.5 font-mono text-[10px] font-semibold text-rose-200">
              破甲 {effectiveAtkPreview}
            </div>
          )}
        </div>
      </button>
    );
  }

  const p = getCardPalette(card);
  const dimClass =
    hasAttacked && isField
      ? 'opacity-65'
      : disabled && isHand
      ? 'opacity-50 grayscale-[20%]'
      : '';

  const isOwnFieldDefense = isField && card.type === 'defense' && 'revealed' in card;
  const flipAnim =
    isOwnFieldDefense && card.revealed ? 'animate-card-flip' : 'animate-card-enter';

  const isDemolitionTrigger =
    isHand && resetCount > 0 && card.skillId === 'demolition_reset';

  return (
    <button
      type="button"
      onClick={isInteractive ? onClick : undefined}
      disabled={!isInteractive && mode !== 'preview'}
      aria-label={`${card.name} ${p.typeLabel} ${p.badgeText}`}
      className={`${flipAnim} relative flex flex-col justify-between rounded-xl border text-left select-none shadow-lg ${p.surface} ${p.border} ${sizeClass} ${ringClass} ${interactiveClass} ${dimClass}`}
    >
      {/* Top row: card type icon & label + unified top-right value badge */}
      <div className="flex w-full items-start justify-between gap-1">
        <div className="flex min-w-0 flex-col">
          <div className={`flex items-center gap-1 ${p.iconWrap}`}>
            {renderCardIcon(card, 'h-4 w-4 shrink-0')}
            <span className="truncate text-[11px] font-semibold tracking-wide">
              {p.typeLabel}
            </span>
          </div>
          <span
            className={`mt-0.5 truncate font-bold text-slate-100 ${
              isField ? 'text-[12px] sm:text-[13px]' : 'text-[13px] sm:text-[14px]'
            }`}
          >
            {card.name}
          </span>
        </div>

        {/* Unified Top-Right Value Badge */}
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-lg border font-mono font-bold tabular-nums leading-none ${
            isField ? 'h-7 min-w-[28px] px-1.5 text-[15px]' : 'h-8 min-w-[32px] px-1.5 text-[17px]'
          } ${p.badge}`}
        >
          {effectiveAtkPreview !== null && effectiveAtkPreview !== card.value
            ? effectiveAtkPreview
            : p.badgeText}
        </span>
      </div>

      {/* Middle metadata */}
      <div className="my-1 flex items-center justify-between gap-1">
        <span className="font-mono text-[10px] tracking-wider text-slate-400">
          {card.id}
        </span>
        {card.type === 'special' && (
          <span className="text-[10px] font-semibold text-amber-300">
            免費發動
          </span>
        )}
        {isOwnFieldDefense && (
          <span
            className={`text-[10px] font-semibold ${
              card.revealed ? 'text-sky-300' : 'text-amber-300'
            }`}
          >
            {card.revealed ? '已翻開' : '蓋牌中'}
          </span>
        )}
        {isField && card.type === 'attack' && canAttackNow && (
          <span className="text-[10px] font-semibold text-amber-300">
            可攻擊
          </span>
        )}
        {isField && card.type === 'attack' && hasAttacked && (
          <span className="text-[10px] font-medium text-slate-400">
            已行動
          </span>
        )}
        {isField &&
          card.type === 'attack' &&
          !canAttackNow &&
          !hasAttacked &&
          'summonedTurn' in card && (
            <span className="text-[10px] font-medium text-slate-400">
              待機中
            </span>
          )}
      </div>

      {/* Description */}
      <div
        className={`w-full border-t border-white/10 pt-1.5 leading-snug text-slate-200/90 ${
          isField ? 'text-[10px] sm:text-[11px] line-clamp-2' : 'text-[11px] sm:text-[11.5px]'
        }`}
      >
        {card.description}
      </div>

      {/* Threshold reset warning banner on hand cards */}
      {isHand && resetCount > 0 && (
        <div className="mt-1.5 flex w-full items-center justify-center rounded-md border border-amber-400/50 bg-amber-950/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
          {isDemolitionTrigger
            ? `⚠ 重置(${resetCount})＋爆破敵盾`
            : `⚠ 重置門檻（毀 ${resetCount}）`}
        </div>
      )}

      {/* Special preview bonus indicator when targeting defense with 破甲 */}
      {targetable && effectiveAtkPreview !== null && (
        <div className="mt-1 w-full text-center font-mono text-[10px] font-semibold text-rose-200">
          破甲 {effectiveAtkPreview}
        </div>
      )}
    </button>
  );
}
