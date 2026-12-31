export interface FloatingItem {
  id: string;
  text: string;
  tone: 'damage' | 'heal' | 'block' | 'special' | 'reset' | 'reveal' | 'trap';
  zone: 'ai' | 'player' | 'center';
}

interface FloatingFeedbackProps {
  items: FloatingItem[];
}

function toneStyle(tone: FloatingItem['tone']): string {
  switch (tone) {
    case 'damage':
      return 'border-rose-400/70 bg-rose-950/95 text-rose-100';
    case 'heal':
      return 'border-emerald-400/70 bg-emerald-950/95 text-emerald-100';
    case 'block':
      return 'border-sky-400/70 bg-sky-950/95 text-sky-100';
    case 'special':
      return 'border-amber-300/80 bg-amber-950/95 text-amber-100';
    case 'reset':
      return 'border-amber-400/70 bg-slate-900/95 text-amber-200';
    case 'reveal':
      return 'border-cyan-300/80 bg-cyan-950/95 text-cyan-100';
    case 'trap':
      return 'border-fuchsia-400/85 bg-fuchsia-950/95 text-fuchsia-100';
  }
}

function zonePosition(zone: FloatingItem['zone']): string {
  if (zone === 'ai') return 'top-[18%] left-1/2';
  if (zone === 'player') return 'bottom-[28%] left-1/2';
  return 'top-1/2 left-1/2';
}

export function FloatingFeedback({ items }: FloatingFeedbackProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-0 z-40 overflow-hidden"
    >
      {items.map((item, idx) => (
        <div
          key={item.id}
          style={{ marginTop: `${(idx % 3) * 28}px` }}
          className={`animate-float-pop absolute rounded-lg border px-3 py-1 font-mono text-base font-bold shadow-xl whitespace-nowrap ${zonePosition(
            item.zone
          )} ${toneStyle(item.tone)}`}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
}
