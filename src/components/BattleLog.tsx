import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, ScrollText } from 'lucide-react';
import type { LogEntry } from '../engine/types';

interface BattleLogProps {
  entries: LogEntry[];
  variant: 'desktop' | 'mobile';
  mobileOpen?: boolean;
  onToggleMobile?: () => void;
}

function getEntryColor(entry: LogEntry): string {
  switch (entry.category) {
    case 'turn':
      return 'text-slate-300 font-semibold border-t border-white/10 pt-2 mt-2';
    case 'special':
      return 'text-amber-300';
    case 'reset':
      return 'text-amber-200';
    case 'reveal':
      return 'text-cyan-200 font-medium';
    case 'combat':
      return 'text-rose-200';
    case 'life':
      return 'text-emerald-200';
    case 'draw':
      return 'text-sky-200/85';
    default:
      return 'text-slate-300';
  }
}

export function BattleLog({
  entries,
  variant,
  mobileOpen = false,
  onToggleMobile,
}: BattleLogProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (variant === 'desktop' || mobileOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [entries.length, mobileOpen, variant]);

  if (variant === 'desktop') {
    return (
      <aside
        aria-label="對戰紀錄"
        className="flex h-full w-72 xl:w-80 shrink-0 flex-col border-l border-white/10 bg-[#0d1320]/90"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ScrollText className="h-4 w-4 text-amber-300" />
            <span>對戰紀錄</span>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {entries.length} 筆
          </span>
        </div>

        <div className="slim-scroll flex-1 overflow-y-auto px-4 py-3 space-y-1.5 text-xs leading-relaxed">
          {entries.map((entry) => (
            <div key={entry.id} className={getEntryColor(entry)}>
              {entry.category !== 'turn' && (
                <span className="mr-1.5 font-mono text-[10px] text-slate-500">
                  T{entry.turn}
                </span>
              )}
              <span>{entry.message}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>
      </aside>
    );
  }

  const latest = entries[entries.length - 1];

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={onToggleMobile}
        aria-expanded={mobileOpen}
        className="flex w-full items-center justify-between gap-2 border-t border-white/10 bg-[#0e1523] px-3 py-2 text-left text-xs text-slate-200 min-h-[40px]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <ScrollText className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="truncate text-slate-300">
            {latest ? latest.message : '尚無對戰紀錄'}
          </span>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-400">
          {mobileOpen ? '收合' : '紀錄'}
          {mobileOpen ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {mobileOpen && (
        <div className="slim-scroll max-h-48 overflow-y-auto border-t border-white/10 bg-[#0a0f1a]/95 px-3 py-2.5 space-y-1.5 text-xs leading-relaxed">
          {entries.map((entry) => (
            <div key={entry.id} className={getEntryColor(entry)}>
              {entry.category !== 'turn' && (
                <span className="mr-1 font-mono text-[10px] text-slate-500">
                  T{entry.turn}
                </span>
              )}
              <span>{entry.message}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
