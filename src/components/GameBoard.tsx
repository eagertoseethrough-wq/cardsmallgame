import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Home,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { decideAiAction } from '../engine/aiPlayer';
import {
  canCardAttack,
  canPlayCard,
  declareAttack,
  endTurn,
  getEffectiveAttack,
  getThresholdResetTargets,
  getValidAttackTargets,
  getVisibleZoneThreshold,
  getZoneThreshold,
  playCardFromHand,
} from '../engine/gameEngine';
import type {
  AttackTarget,
  GameEvent,
  GameState,
  PlayerId,
} from '../engine/types';
import { sfx } from '../utils/audio';
import { BattleLog } from './BattleLog';
import { CardView } from './CardView';
import { FloatingFeedback, type FloatingItem } from './FloatingFeedback';
import { HealthBar } from './HealthBar';
import { ShieldIcon, SwordIcon } from './Icons';

interface ToastBanner {
  id: string;
  text: string;
  tone: 'reveal' | 'trap';
}

interface GameBoardProps {
  state: GameState;
  muted: boolean;
  onUpdateState: (next: GameState) => void;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export function GameBoard({
  state,
  muted,
  onUpdateState,
  onToggleMute,
  onOpenRules,
  onRestart,
  onBackToTitle,
}: GameBoardProps) {
  const [selectedAttackerUid, setSelectedAttackerUid] = useState<string | null>(null);
  const [mobileLogOpen, setMobileLogOpen] = useState(false);
  const [floaters, setFloaters] = useState<FloatingItem[]>([]);
  const [toast, setToast] = useState<ToastBanner | null>(null);
  const [shakeMode, setShakeMode] = useState<'none' | 'soft' | 'hard'>('none');
  const [hitFlash, setHitFlash] = useState<Record<PlayerId, boolean>>({
    player: false,
    ai: false,
  });

  const aiTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const triggerShake = useCallback((hard: boolean) => {
    setShakeMode(hard ? 'hard' : 'soft');
    window.setTimeout(() => setShakeMode('none'), hard ? 380 : 300);
  }, []);

  const showToast = useCallback((id: string, text: string, tone: ToastBanner['tone']) => {
    setToast({ id, text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const processEvents = useCallback(
    (events: GameEvent[]) => {
      if (events.length === 0) return;

      const newFloaters: FloatingItem[] = [];
      let shouldShakeSoft = false;
      let shouldShakeHard = false;

      for (const evt of events) {
        switch (evt.type) {
          case 'reveal_card': {
            const label = evt.label ?? `揭曉【${evt.cardName ?? '防禦卡'}】`;
            newFloaters.push({
              id: evt.id,
              text: label,
              tone: 'reveal',
              zone: evt.target ?? 'center',
            });
            showToast(evt.id, label, 'reveal');
            sfx.flip();
            break;
          }
          case 'trap': {
            const label = evt.label ?? '陷阱盾！同歸於盡';
            newFloaters.push({
              id: evt.id,
              text: label,
              tone: 'trap',
              zone: evt.target ?? 'center',
            });
            showToast(evt.id, label, 'trap');
            shouldShakeHard = true;
            sfx.trap();
            break;
          }
          case 'damage': {
            const target = evt.target ?? 'center';
            const amt = evt.amount ?? 0;
            newFloaters.push({
              id: evt.id,
              text: evt.label ?? `-${amt}`,
              tone: 'damage',
              zone: target,
            });
            if (evt.target === 'player' || evt.target === 'ai') {
              const t = evt.target;
              setHitFlash((prev) => ({ ...prev, [t]: true }));
              window.setTimeout(() => {
                setHitFlash((prev) => ({ ...prev, [t]: false }));
              }, 300);
            }
            if (amt >= 5) shouldShakeHard = true;
            else shouldShakeSoft = true;
            sfx.hit();
            break;
          }
          case 'heal': {
            newFloaters.push({
              id: evt.id,
              text: evt.label ?? `+${evt.amount ?? 0}`,
              tone: 'heal',
              zone: evt.target ?? 'center',
            });
            sfx.heal();
            break;
          }
          case 'block': {
            newFloaters.push({
              id: evt.id,
              text: '擋下!',
              tone: 'block',
              zone: evt.target ?? 'center',
            });
            sfx.block();
            break;
          }
          case 'thorns': {
            newFloaters.push({
              id: evt.id,
              text: evt.label ?? '棘盾 -2',
              tone: 'damage',
              zone: evt.target ?? 'center',
            });
            sfx.thorns();
            break;
          }
          case 'threshold_reset': {
            newFloaters.push({
              id: evt.id,
              text: '重置門檻',
              tone: 'reset',
              zone: evt.target ?? 'center',
            });
            shouldShakeSoft = true;
            sfx.resetThreshold();
            break;
          }
          case 'special_triggered': {
            newFloaters.push({
              id: evt.id,
              text: evt.label ?? '⚡ 觸發特殊牌',
              tone: 'special',
              zone: evt.target ?? 'center',
            });
            shouldShakeHard = true;
            sfx.specialTrigger();
            break;
          }
          case 'special_played': {
            newFloaters.push({
              id: evt.id,
              text: evt.cardName ? `【${evt.cardName}】` : '特殊牌',
              tone: 'special',
              zone: 'center',
            });
            sfx.specialTrigger();
            break;
          }
          case 'play_card':
            sfx.playCard();
            break;
          case 'destroy':
            sfx.destroy();
            break;
          case 'draw':
            sfx.draw();
            break;
          case 'game_over':
            if (evt.label === 'player') sfx.victory();
            else if (evt.label === 'ai') sfx.defeat();
            break;
          default:
            break;
        }
      }

      if (shouldShakeHard) triggerShake(true);
      else if (shouldShakeSoft) triggerShake(false);

      if (newFloaters.length > 0) {
        setFloaters((prev) => [...prev, ...newFloaters].slice(-8));
        const ids = new Set(newFloaters.map((f) => f.id));
        window.setTimeout(() => {
          setFloaters((prev) => prev.filter((item) => !ids.has(item.id)));
        }, 1200);
      }
    },
    [triggerShake, showToast]
  );

  // Clear selection if turn changes or selected card disappears
  useEffect(() => {
    if (state.activePlayer !== 'player' || state.phase !== 'playing') {
      setSelectedAttackerUid(null);
      return;
    }
    if (
      selectedAttackerUid &&
      !state.players.player.attackZone.some(
        (c) => c.uid === selectedAttackerUid && canCardAttack(state, c)
      )
    ) {
      setSelectedAttackerUid(null);
    }
  }, [state, selectedAttackerUid]);

  // Automated AI turn loop
  useEffect(() => {
    if (state.phase !== 'playing' || state.activePlayer !== 'ai') {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
      return;
    }

    aiTimerRef.current = window.setTimeout(() => {
      const current = stateRef.current;
      if (current.phase !== 'playing' || current.activePlayer !== 'ai') return;

      const action = decideAiAction(current);
      if (action.type === 'play') {
        const res = playCardFromHand(current, 'ai', action.cardUid);
        processEvents(res.events);
        onUpdateState(res.state);
      } else if (action.type === 'attack') {
        const res = declareAttack(
          current,
          'ai',
          action.attackerUid,
          action.target
        );
        processEvents(res.events);
        onUpdateState(res.state);
      } else {
        const res = endTurn(current, 'ai');
        processEvents(res.events);
        onUpdateState(res.state);
      }
    }, 680);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [state, onUpdateState, processEvents]);

  const handlePlayHandCard = (cardUid: string) => {
    if (state.activePlayer !== 'player' || state.phase !== 'playing') return;
    setSelectedAttackerUid(null);
    const res = playCardFromHand(state, 'player', cardUid);
    if (res.state !== state) {
      processEvents(res.events);
      onUpdateState(res.state);
    }
  };

  const handleSelectAttacker = (cardUid: string) => {
    if (state.activePlayer !== 'player' || state.phase !== 'playing') return;
    const card = state.players.player.attackZone.find((c) => c.uid === cardUid);
    if (!card || !canCardAttack(state, card)) return;
    sfx.click();
    setSelectedAttackerUid((prev) => (prev === cardUid ? null : cardUid));
  };

  const handleAttackTarget = (target: AttackTarget) => {
    if (!selectedAttackerUid || state.activePlayer !== 'player') return;
    const res = declareAttack(state, 'player', selectedAttackerUid, target);
    if (res.state !== state) {
      setSelectedAttackerUid(null);
      processEvents(res.events);
      onUpdateState(res.state);
    }
  };

  const handleEndTurn = () => {
    if (state.activePlayer !== 'player' || state.phase !== 'playing') return;
    setSelectedAttackerUid(null);
    sfx.click();
    const res = endTurn(state, 'player');
    processEvents(res.events);
    onUpdateState(res.state);
  };

  const player = state.players.player;
  const ai = state.players.ai;
  const isPlayerTurn = state.activePlayer === 'player' && state.phase === 'playing';

  const selectedAttacker = selectedAttackerUid
    ? player.attackZone.find((c) => c.uid === selectedAttackerUid) ?? null
    : null;
  const validTargets = selectedAttacker
    ? getValidAttackTargets(state, 'player', selectedAttacker)
    : [];
  const canTargetAiPlayer = validTargets.some((t) => t.kind === 'player');
  const targetableDefUids = new Set(
    validTargets
      .filter(
        (t): t is Extract<AttackTarget, { kind: 'card' }> =>
          t.kind === 'card' && t.zone === 'defense'
      )
      .map((t) => t.cardUid)
  );
  const targetableAtkUids = new Set(
    validTargets
      .filter(
        (t): t is Extract<AttackTarget, { kind: 'card' }> =>
          t.kind === 'card' && t.zone === 'attack'
      )
      .map((t) => t.cardUid)
  );

  const playerAtkThreshold = getZoneThreshold(player.attackZone);
  const aiAtkThreshold = getZoneThreshold(ai.attackZone);
  const playerDefInfo = getVisibleZoneThreshold(player.defenseZone, true);
  const aiDefInfo = getVisibleZoneThreshold(ai.defenseZone, false);

  const aiDefThresholdText =
    aiDefInfo.totalCount === 0
      ? '無阻擋'
      : aiDefInfo.max === 0
      ? `蓋牌?（${aiDefInfo.hiddenCount} 張）`
      : aiDefInfo.hiddenCount > 0
      ? `門檻 ${aiDefInfo.max} · ${aiDefInfo.hiddenCount} 蓋牌`
      : `門檻 ${aiDefInfo.max}`;

  const playerDefThresholdText =
    playerDefInfo.totalCount === 0
      ? '無阻擋'
      : playerDefInfo.hiddenCount > 0
      ? `門檻 ${playerDefInfo.max} · ${playerDefInfo.hiddenCount} 蓋牌`
      : `門檻 ${playerDefInfo.max}`;

  const readyAttackersCount = isPlayerTurn
    ? player.attackZone.filter((c) => canCardAttack(state, c)).length
    : 0;

  let turnHint = '對局結束';
  if (state.phase === 'playing') {
    if (!isPlayerTurn) {
      turnHint = '對手思考與行動中…';
    } else if (selectedAttacker) {
      if (selectedAttacker.skillId === 'ambush_bypass' && ai.defenseZone.length > 0) {
        turnHint = '奇襲：無視防禦阻擋，可直接攻擊對方玩家或攻擊卡！';
      } else {
        turnHint =
          ai.defenseZone.length > 0
            ? '對手有防禦卡，請點選對方防禦卡攻擊（蓋牌被打才顯現）'
            : '請點選對方生命條或攻擊卡發動攻擊';
      }
    } else if (state.playsRemaining > 0 && readyAttackersCount > 0) {
      turnHint = '可打出主牌，或點選亮框的攻擊卡發動攻擊';
    } else if (state.playsRemaining > 0) {
      turnHint = '請點擊手牌打出卡片（特殊牌免費不佔額度）';
    } else if (readyAttackersCount > 0) {
      turnHint = '本回合出牌已滿，可繼續發動攻擊或結束回合';
    } else {
      turnHint = '本回合行動已完成，請點選結束回合';
    }
  }

  const shakeClass =
    shakeMode === 'hard'
      ? 'animate-shake-hard'
      : shakeMode === 'soft'
      ? 'animate-shake-soft'
      : '';

  return (
    <div className="tabletop-bg flex h-screen w-full flex-col overflow-hidden">
      {/* Compact single-row top bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b101b]/95 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBackToTitle}
            aria-label="返回設定"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-900/70 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <Home className="h-4 w-4" />
          </button>
          <span className="truncate text-sm font-bold tracking-wide text-slate-100 sm:text-base">
            界限牌局
          </span>
          <span className="hidden font-mono text-xs tabular-nums text-slate-400 sm:inline">
            V1.2 · 第 {state.turn} 回合 · {state.options.attackImmediate ? '當回合可攻' : '下回合可攻'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/70 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">規則與牌組</span>
            <span className="sm:hidden">規則</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            aria-label="重新開局"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-slate-900/70 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '開啟音效' : '靜音'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-slate-900/70 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main layout: playfield + desktop right BattleLog sidebar */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className={`relative flex min-w-0 flex-1 flex-col overflow-hidden ${shakeClass}`}>
          <FloatingFeedback items={floaters} />

          {/* Reveal / Trap Toast Banner */}
          {toast && (
            <div
              key={toast.id}
              role="status"
              aria-live="polite"
              className={`animate-toast-pop pointer-events-none absolute top-3 left-1/2 z-50 rounded-xl border px-4 py-2 text-sm font-bold shadow-2xl whitespace-nowrap ${
                toast.tone === 'trap'
                  ? 'border-fuchsia-400/80 bg-fuchsia-950/95 text-fuchsia-100'
                  : 'border-cyan-300/80 bg-cyan-950/95 text-cyan-100'
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* Scrollable arena center on very small screens */}
          <div className="slim-scroll flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-y-auto px-2.5 py-2 sm:px-4 sm:py-3">
            {/* OPPONENT AREA */}
            <section aria-label="對手區域" className="mx-auto w-full max-w-4xl space-y-2">
              <HealthBar
                player={ai}
                hitFlash={hitFlash.ai}
                targetable={canTargetAiPlayer}
                onTargetClick={() => handleAttackTarget({ kind: 'player' })}
                compact
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {/* AI Attack Zone */}
                <div className="flex min-h-[120px] flex-col rounded-xl border border-rose-400/15 bg-slate-950/35 p-2 sm:min-h-[144px]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-300">
                      <SwordIcon className="h-3.5 w-3.5" />
                      對手攻擊區
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {aiAtkThreshold > 0 ? `門檻 ${aiAtkThreshold}` : '空場'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    {ai.attackZone.length === 0 ? (
                      <span className="mx-auto text-xs text-slate-500">無攻擊卡</span>
                    ) : (
                      ai.attackZone.map((card) => {
                        const isTarget = targetableAtkUids.has(card.uid);
                        return (
                          <CardView
                            key={card.uid}
                            card={card}
                            mode="field"
                            targetable={isTarget}
                            onClick={
                              isTarget
                                ? () =>
                                    handleAttackTarget({
                                      kind: 'card',
                                      cardUid: card.uid,
                                      zone: 'attack',
                                    })
                                : undefined
                            }
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* AI Defense Zone (Face-down hidden card backs until attacked/destroyed) */}
                <div className="flex min-h-[120px] flex-col rounded-xl border border-sky-400/15 bg-slate-950/35 p-2 sm:min-h-[144px]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-sky-300">
                      <ShieldIcon className="h-3.5 w-3.5" />
                      對手防禦區
                    </span>
                    <span className="font-mono tabular-nums text-slate-300">
                      防門檻：{aiDefThresholdText}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    {ai.defenseZone.length === 0 ? (
                      <span className="mx-auto text-xs text-slate-500">無防禦卡</span>
                    ) : (
                      ai.defenseZone.map((card) => {
                        const isTarget = targetableDefUids.has(card.uid);
                        const effAtk =
                          isTarget && selectedAttacker?.skillId === 'armor_break'
                            ? getEffectiveAttack(selectedAttacker, 'defense')
                            : null;
                        return (
                          <CardView
                            key={card.uid}
                            card={card}
                            mode="field"
                            hiddenEnemy={!card.revealed}
                            targetable={isTarget}
                            effectiveAtkPreview={effAtk}
                            onClick={
                              isTarget
                                ? () =>
                                    handleAttackTarget({
                                      kind: 'card',
                                      cardUid: card.uid,
                                      zone: 'defense',
                                    })
                                : undefined
                            }
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* CENTER STATUS STRIP */}
            <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d1422]/90 px-3 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`shrink-0 rounded px-2 py-0.5 font-semibold ${
                    isPlayerTurn
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                      : 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
                  }`}
                >
                  {isPlayerTurn ? '你的回合' : '對手回合'}
                </span>
                <span className="truncate text-slate-300">{turnHint}</span>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <span className="font-mono tabular-nums text-slate-300">
                  出牌{' '}
                  <strong className="text-amber-300">
                    {state.playsRemaining}
                  </strong>
                  /{state.maxPlaysPerTurn}
                </span>
                {selectedAttacker && (
                  <button
                    type="button"
                    onClick={() => setSelectedAttackerUid(null)}
                    className="rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    取消選取
                  </button>
                )}
              </div>
            </div>

            {/* PLAYER AREA */}
            <section aria-label="己方區域" className="mx-auto w-full max-w-4xl space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {/* Player Attack Zone */}
                <div className="flex min-h-[120px] flex-col rounded-xl border border-rose-400/15 bg-slate-950/35 p-2 sm:min-h-[144px]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-300">
                      <SwordIcon className="h-3.5 w-3.5" />
                      你的攻擊區
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {playerAtkThreshold > 0
                        ? `門檻 ${playerAtkThreshold}`
                        : '空場'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    {player.attackZone.length === 0 ? (
                      <span className="mx-auto text-xs text-slate-500">無攻擊卡</span>
                    ) : (
                      player.attackZone.map((card) => {
                        const ready = isPlayerTurn && canCardAttack(state, card);
                        return (
                          <CardView
                            key={card.uid}
                            card={card}
                            mode="field"
                            canAttackNow={ready}
                            hasAttacked={card.hasAttacked}
                            selected={selectedAttackerUid === card.uid}
                            onClick={
                              ready
                                ? () => handleSelectAttacker(card.uid)
                                : undefined
                            }
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Player Defense Zone (Own player sees full info + 蓋牌中/已翻開 label) */}
                <div className="flex min-h-[120px] flex-col rounded-xl border border-sky-400/15 bg-slate-950/35 p-2 sm:min-h-[144px]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-sky-300">
                      <ShieldIcon className="h-3.5 w-3.5" />
                      你的防禦區
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      防門檻：{playerDefThresholdText}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    {player.defenseZone.length === 0 ? (
                      <span className="mx-auto text-xs text-slate-500">無防禦卡</span>
                    ) : (
                      player.defenseZone.map((card) => (
                        <CardView key={card.uid} card={card} mode="field" />
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <div className="min-w-0 flex-1">
                  <HealthBar
                    player={player}
                    hitFlash={hitFlash.player}
                    compact
                  />
                </div>
                <button
                  type="button"
                  onClick={handleEndTurn}
                  disabled={!isPlayerTurn}
                  className={`flex min-h-[48px] shrink-0 items-center justify-center rounded-xl px-5 text-sm font-bold tracking-wide transition-colors sm:w-36 whitespace-nowrap ${
                    isPlayerTurn
                      ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 hover:from-amber-400 hover:to-amber-300 active:scale-[0.98]'
                      : 'cursor-not-allowed border border-white/10 bg-slate-900/70 text-slate-500'
                  }`}
                >
                  結束回合
                </button>
              </div>
            </section>
          </div>

          {/* Mobile collapsible battle log drawer */}
          <BattleLog
            variant="mobile"
            entries={state.log}
            mobileOpen={mobileLogOpen}
            onToggleMobile={() => setMobileLogOpen((v) => !v)}
          />

          {/* PLAYER HAND TRAY (Bottom fixed horizontal scroll-snap on mobile) */}
          <section
            aria-label="你的手牌"
            className="shrink-0 border-t border-white/10 bg-[#0a0f18]/95 px-2.5 py-2.5 sm:px-4 sm:py-3"
          >
            <div className="mx-auto mb-1.5 flex max-w-5xl items-center justify-between text-[11px] text-slate-400">
              <span>
                你的手牌（{player.hand.length} 張）
                {player.hand.some((c) => c.type === 'special') && (
                  <span className="ml-2 text-amber-300">含免費特殊牌</span>
                )}
              </span>
              <span className="font-mono tabular-nums">
                T{state.turn} · 庫 {player.deck.length} · 棄 {player.discard.length}
              </span>
            </div>

            <div className="hand-scroll slim-scroll mx-auto flex max-w-5xl gap-2.5 overflow-x-auto pb-1 sm:gap-3">
              {player.hand.length === 0 ? (
                <div className="flex min-h-[120px] w-full items-center justify-center text-xs text-slate-500">
                  手牌已清空
                </div>
              ) : (
                player.hand.map((card) => {
                  const playable = canPlayCard(state, 'player', card);
                  const resetCount =
                    card.type === 'attack'
                      ? getThresholdResetTargets(player.attackZone, card).length
                      : card.type === 'defense'
                      ? getThresholdResetTargets(player.defenseZone, card).length
                      : 0;

                  return (
                    <CardView
                      key={card.uid}
                      card={card}
                      mode="hand"
                      disabled={!playable}
                      resetCount={resetCount}
                      onClick={() => handlePlayHandCard(card.uid)}
                    />
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Desktop right sidebar BattleLog */}
        <div className="hidden lg:flex">
          <BattleLog variant="desktop" entries={state.log} />
        </div>
      </div>
    </div>
  );
}
