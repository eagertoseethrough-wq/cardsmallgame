import { useEffect } from 'react';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_DECK_CONFIG } from '../engine/gameEngine';
import type { Difficulty, GameOptions } from '../engine/types';
import { CardView } from './CardView';
import { TitleLockup } from './Icons';

interface TitleScreenProps {
  options: GameOptions;
  muted: boolean;
  onChangeDifficulty: (difficulty: Difficulty) => void;
  onChangeAttackImmediate: (immediate: boolean) => void;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onStart: () => void;
}

export function TitleScreen({
  options,
  muted,
  onChangeDifficulty,
  onChangeAttackImmediate,
  onToggleMute,
  onOpenRules,
  onStart,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  // Real cards from deck JSON for atmospheric tabletop showcase
  const sampleAtk = DEFAULT_DECK_CONFIG.mainDeck.find((c) => c.id === 'A-S3')!;
  const sampleDef = DEFAULT_DECK_CONFIG.mainDeck.find((c) => c.id === 'D-S3')!;
  const sampleSpec = DEFAULT_DECK_CONFIG.specialDeck.find((c) => c.id === 'SP-A')!;

  return (
    <div className="tabletop-bg relative flex min-h-screen w-full flex-col justify-between overflow-hidden px-4 py-6 sm:px-8 sm:py-8">
      {/* Subtle top utility bar */}
      <div className="mx-auto flex w-full max-w-6xl items-center justify-end gap-2">
        <button
          type="button"
          onClick={onOpenRules}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/10 bg-slate-900/70 px-3.5 text-sm font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
        >
          <BookOpen className="h-4 w-4 text-amber-300" />
          <span>規則與完整 40+5 牌組</span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? '開啟音效' : '靜音'}
          className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-white/10 bg-slate-900/70 text-slate-200 transition-colors hover:border-white/25 hover:text-white"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Main split hero: Lockup + Setup controls | Atmospheric fanned card trio */}
      <main className="mx-auto grid w-full max-w-6xl items-center gap-10 py-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div className="flex flex-col items-start">
          <TitleLockup className="h-auto w-full max-w-[400px]" />

          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">
            V1.2 新增防禦蓋牌制與破盾解場技：防禦卡上場蓋牌、被打或破壞才顯現；善用破甲、拆盾者、奇襲、爆破與陷阱盾進行心理博弈，並掌握 80/60/40/20% 血線特殊牌。
          </p>

          {/* Match setup controls */}
          <div className="mt-7 w-full max-w-md space-y-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium tracking-wider text-slate-400">
                AI 難度
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 p-1">
                <button
                  type="button"
                  onClick={() => onChangeDifficulty('easy')}
                  className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    options.difficulty === 'easy'
                      ? 'bg-slate-800 text-amber-200 border border-amber-300/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  輕鬆
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDifficulty('standard')}
                  className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    options.difficulty === 'standard'
                      ? 'bg-slate-800 text-amber-200 border border-amber-300/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  標準
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium tracking-wider text-slate-400">
                規則測試開關（進場攻擊時機）
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 p-1">
                <button
                  type="button"
                  onClick={() => onChangeAttackImmediate(true)}
                  className={`min-h-[44px] rounded-lg px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    options.attackImmediate
                      ? 'bg-slate-800 text-amber-200 border border-amber-300/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  攻擊卡當回合可攻
                </button>
                <button
                  type="button"
                  onClick={() => onChangeAttackImmediate(false)}
                  className={`min-h-[44px] rounded-lg px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    !options.attackImmediate
                      ? 'bg-slate-800 text-amber-200 border border-amber-300/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  下回合才可攻
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="mt-2 flex min-h-[52px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-6 text-base font-bold tracking-wide text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.28)] transition-transform duration-150 hover:from-amber-400 hover:to-amber-300 active:scale-[0.98]"
            >
              開始對戰
            </button>
          </div>
        </div>

        {/* Live sample card display (desktop / tablet visual centerpiece) */}
        <div className="relative hidden min-h-[300px] items-center justify-center sm:flex">
          <div className="relative h-[270px] w-[360px]">
            <div className="absolute left-0 top-10 -rotate-12 transition-transform duration-300 hover:-translate-y-2">
              <CardView
                card={{ ...sampleDef, uid: 'preview-def', owner: 'player', isFreeSpecial: false }}
                mode="hand"
              />
            </div>
            <div className="absolute left-[106px] top-0 z-10 transition-transform duration-300 hover:-translate-y-2">
              <CardView
                card={{ ...sampleSpec, uid: 'preview-spec', owner: 'player', isFreeSpecial: true }}
                mode="hand"
              />
            </div>
            <div className="absolute right-0 top-10 rotate-12 transition-transform duration-300 hover:-translate-y-2">
              <CardView
                card={{ ...sampleAtk, uid: 'preview-atk', owner: 'player', isFreeSpecial: false }}
                mode="hand"
              />
            </div>
          </div>
        </div>
      </main>

      {/* Quiet control hint line */}
      <footer className="mx-auto w-full max-w-6xl text-center text-xs text-slate-400 lg:text-left">
        點擊手牌打出 · 攻擊時先點己方攻擊卡再點目標 · 按 Enter 快速開始
      </footer>
    </div>
  );
}
