import { useState } from 'react';
import { X } from 'lucide-react';
import { validateDeckConfig } from '../engine/deckValidator';
import { DEFAULT_DECK_CONFIG } from '../engine/gameEngine';
import type { CardDefinition } from '../engine/types';
import { BoltIcon, HeartIcon, ShieldIcon, StarIcon, SwordIcon } from './Icons';

interface RulesDeckModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'rules' | 'deck';
}

function DeckRow({ card }: { card: CardDefinition }) {
  const valueText =
    card.type === 'life'
      ? card.value > 0
        ? `+${card.value}`
        : `${card.value}`
      : card.type === 'special'
      ? '特'
      : String(card.value);

  const badgeTone =
    card.type === 'attack'
      ? 'text-rose-200 border-rose-400/40 bg-rose-950/70'
      : card.type === 'defense'
      ? 'text-sky-200 border-sky-400/40 bg-sky-950/70'
      : card.type === 'life'
      ? card.value > 0
        ? 'text-emerald-200 border-emerald-400/40 bg-emerald-950/70'
        : 'text-fuchsia-200 border-fuchsia-400/40 bg-fuchsia-950/70'
      : 'text-amber-200 border-amber-300/50 bg-amber-950/70';

  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/5 py-2.5 last:border-b-0">
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          className={`mt-0.5 inline-flex h-7 min-w-[34px] shrink-0 items-center justify-center rounded-md border px-1.5 font-mono text-xs font-bold tabular-nums ${badgeTone}`}
        >
          {valueText}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <span className="font-mono text-xs text-slate-400">{card.id}</span>
            <span>{card.name}</span>
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-300/85">
            {card.description}
          </p>
        </div>
      </div>
      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-300">
        ×{card.copies}
      </span>
    </div>
  );
}

export function RulesDeckModal({
  open,
  onClose,
  initialTab = 'rules',
}: RulesDeckModalProps) {
  const [tab, setTab] = useState<'rules' | 'deck'>(initialTab);
  if (!open) return null;

  const summary = validateDeckConfig(DEFAULT_DECK_CONFIG);
  const attacks = DEFAULT_DECK_CONFIG.mainDeck.filter((c) => c.type === 'attack');
  const defenses = DEFAULT_DECK_CONFIG.mainDeck.filter((c) => c.type === 'defense');
  const lives = DEFAULT_DECK_CONFIG.mainDeck.filter((c) => c.type === 'life');
  const specials = DEFAULT_DECK_CONFIG.specialDeck;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="規則與完整 40+5 牌組"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0f1624] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-100">
              規則與完整 40+5 牌組
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              界限牌局 V{DEFAULT_DECK_CONFIG.version} · 主牌 {summary.mainCount} 張 · 特殊牌 {summary.specialCount} 張 · 初始生命 {summary.totalHp} HP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-900/70 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex gap-1 border-b border-white/10 bg-[#0b101b] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`min-h-[38px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === 'rules'
                ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            核心規則
          </button>
          <button
            type="button"
            onClick={() => setTab('deck')}
            className={`min-h-[38px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === 'deck'
                ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            40+5 牌組清單
          </button>
        </div>

        {/* Body */}
        <div className="slim-scroll flex-1 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-slate-200">
          {tab === 'rules' ? (
            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-semibold text-amber-200">1. 牌組結構與初始生命</h3>
                <p className="text-slate-300">
                  雙方使用同一副「40 張主牌 ＋ 5 張獨立特殊牌」。初始生命由主牌組內所有「生命卡」數值總和決定（正數相加、負數相減）；本測試牌組總和為 40 HP（組牌總生命必須大於 0）。
                </p>
              </section>

              <section className="space-y-1.5 border-t border-white/10 pt-3">
                <h3 className="font-semibold text-amber-200">2. 回合流程與免費特殊卡</h3>
                <p className="text-slate-300">
                  起始手牌各 5 張，每回合開始抽 1 張。每回合最多打出 2 張主牌（攻擊／防禦／生命）；從對手特殊牌堆抽到的「特殊卡」免費打出，不佔 2 張額度。
                </p>
              </section>

              <section className="space-y-1.5 border-t border-white/10 pt-3">
                <h3 className="font-semibold text-amber-200">3. 數值遞增駐留規則（攻、防分開計算）</h3>
                <ul className="list-disc space-y-1 pl-5 text-slate-300">
                  <li>攻擊區與防禦區各自獨立判斷，生命卡與特殊卡不受限制。</li>
                  <li>打出第一張後，同區後續打出的新卡數值必須「嚴格大於」場上現有同類卡。</li>
                  <li>若新卡數值 ≤ 場上現有同類卡，會自動破壞場上所有數值 ≥ 新卡的同類卡片（可作為主動重置門檻的戰術）。</li>
                  <li>若對手破壞了你的高數值卡，該區門檻會順勢退回場上剩下卡片的最大數值。</li>
                  <li>會觸發重置門檻的手牌會顯示「⚠ 重置門檻」提示。</li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-white/10 pt-3">
                <h3 className="font-semibold text-amber-200">4. 防禦卡蓋牌制（V1.2 新增）</h3>
                <ul className="list-disc space-y-1 pl-5 text-slate-300">
                  <li>所有防禦卡打出上場時皆預設為「蓋牌（未翻開）」。</li>
                  <li>己方看得到自己的防禦數值、效果與「蓋牌中 / 已翻開」標籤；對手只會看到卡背與「蓋牌?」提示（門檻只顯示已翻開卡片的最大值）。</li>
                  <li>防禦卡受到攻擊或被效果／重置破壞離場時，才會翻開並揭曉名稱與數值（播放翻牌音效、紀錄與 Toast 提示）。</li>
                  <li>AI 不會偷看玩家未翻開的蓋牌，只會以中低數值或破甲卡進行試探。</li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-white/10 pt-3">
                <h3 className="font-semibold text-amber-200">5. 戰鬥與傷害判定</h3>
                <ul className="list-disc space-y-1 pl-5 text-slate-300">
                  <li>阻擋規則：只要對方場上有防禦卡，攻擊卡就只能攻擊對方的防禦卡（【奇襲】除外）；沒有防禦卡時，才能直擊對方玩家或攻擊對方的攻擊卡。</li>
                  <li>攻擊卡 vs 攻擊卡：高攻破壞低攻，溢傷扣對手生命；同值同歸於盡；低攻打高攻則攻擊者被破壞。</li>
                  <li>攻擊卡 vs 防禦卡（打得破）：攻擊力嚴格大於防禦值才破壞防禦卡，溢傷不貫穿生命。</li>
                  <li>攻擊卡 vs 防禦卡（打不破）：攻擊力 ≤ 防禦值不會造成任何損傷（棘盾反傷 2 點與陷阱盾同歸於盡除外）。</li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-white/10 pt-3">
                <h3 className="font-semibold text-amber-200">6. 血線特殊牌觸發（80 / 60 / 40 / 20%）</h3>
                <p className="text-slate-300">
                  僅限「傷害來源為對手」造成的生命減少才計算（自行扣血不觸發）。每當某方首次跌破 32 / 24 / 16 / 8 HP（80% / 60% / 40% / 20%），對手即從受傷方的 5 張特殊牌堆隨機抽取 1 張。整場最多觸發 4 次，永遠保留 1 張未知變數；若單次跨兩線則連抽 2 張。
                </p>
              </section>

              <section className="space-y-1.5 border-t border-white/10 pt-3">
                <h3 className="font-semibold text-amber-200">7. 數值上限與攜帶限制</h3>
                <p className="text-slate-300">
                  生命卡無任何技能（正面回復上限 +8，負面直傷上限 -4）；有技能卡片同名最多 5 張；白板攻／防上限為 10，有技能則數值下修 2～3。
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-5">
              <section>
                <div className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-300">
                  <SwordIcon className="h-4 w-4" />
                  <span>攻擊卡（{summary.attackCount} 張）</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/50 px-3.5">
                  {attacks.map((card) => (
                    <DeckRow key={card.id} card={card} />
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center gap-2 text-sm font-bold text-sky-300">
                  <ShieldIcon className="h-4 w-4" />
                  <span>防禦卡（{summary.defenseCount} 張）</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/50 px-3.5">
                  {defenses.map((card) => (
                    <DeckRow key={card.id} card={card} />
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
                  <HeartIcon className="h-4 w-4" />
                  <span>
                    生命卡（{summary.lifeCount} 張 · 總和 = {summary.totalHp} HP）
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/50 px-3.5">
                  {lives.map((card) => (
                    <DeckRow key={card.id} card={card} />
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-300">
                  <StarIcon className="h-4 w-4" />
                  <span>獨立特殊牌堆（{summary.specialCount} 張 · 觸發給對手）</span>
                </div>
                <div className="rounded-xl border border-amber-300/20 bg-amber-950/15 px-3.5">
                  {specials.map((card) => (
                    <DeckRow key={card.id} card={card} />
                  ))}
                </div>
              </section>

              <div className="flex items-center gap-2 text-xs text-slate-400">
                <BoltIcon className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  牌組驗證狀態：{summary.valid ? '符合 V1.2 全部限制條件' : summary.errors.join('；')}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
