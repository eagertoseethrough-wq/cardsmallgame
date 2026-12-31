import { RotateCcw, Settings2, Trophy } from 'lucide-react';
import type { GameState } from '../engine/types';
import { SkullIcon } from './Icons';

interface GameOverModalProps {
  state: GameState;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export function GameOverModal({
  state,
  onRestart,
  onBackToTitle,
}: GameOverModalProps) {
  if (state.phase !== 'gameover') return null;

  const isWin = state.winner === 'player';
  const isDraw = state.winner === 'draw';
  const player = state.players.player;
  const ai = state.players.ai;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="對局結算"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f1624] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${
              isWin
                ? 'border-amber-300/60 bg-amber-950/60 text-amber-300'
                : isDraw
                ? 'border-sky-300/50 bg-sky-950/60 text-sky-300'
                : 'border-rose-400/50 bg-rose-950/60 text-rose-300'
            }`}
          >
            {isWin ? (
              <Trophy className="h-7 w-7" />
            ) : (
              <SkullIcon className="h-7 w-7" />
            )}
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-wide text-slate-100">
            {isWin ? '對局勝利' : isDraw ? '雙方平手' : '對局落敗'}
          </h2>
          <p className="mt-1 font-mono text-sm tabular-nums text-slate-400">
            第 {state.turn} 回合 · 你 {player.hp} HP · 對手 {ai.hp} HP
          </p>
        </div>

        {/* Clean tabular match stats */}
        <div className="mt-6 grid grid-cols-2 gap-y-3 gap-x-4 border-y border-white/10 py-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">打出主牌</span>
            <span className="font-mono font-semibold tabular-nums text-slate-100">
              {player.stats.cardsPlayed}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">發動特殊牌</span>
            <span className="font-mono font-semibold tabular-nums text-amber-200">
              {player.stats.specialsPlayed}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">造成總傷害</span>
            <span className="font-mono font-semibold tabular-nums text-rose-200">
              {player.stats.damageDealt}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">累計回復</span>
            <span className="font-mono font-semibold tabular-nums text-emerald-200">
              {player.stats.healingDone}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">破壞敵卡</span>
            <span className="font-mono font-semibold tabular-nums text-slate-100">
              {player.stats.cardsDestroyed}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">重置門檻</span>
            <span className="font-mono font-semibold tabular-nums text-amber-200">
              {player.stats.thresholdResets}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-4 text-sm font-bold text-slate-950 transition-transform active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>再來一局</span>
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900/70 px-4 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
          >
            <Settings2 className="h-4 w-4" />
            <span>返回設定</span>
          </button>
        </div>
      </div>
    </div>
  );
}
