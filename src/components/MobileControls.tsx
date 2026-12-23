import { useRef, useState } from 'react';
import { ArrowUp, Check, Flame, Hand, Smile, Zap } from 'lucide-react';
import type { GameSettings, MobileButtonOffset } from '../shared/types.ts';

interface Props {
  settings: GameSettings;
  editMode: boolean;
  onMoveVector: (mx: number, mz: number) => void;
  onButtonState: (key: 'jump' | 'grab' | 'run' | 'action', pressed: boolean) => void;
  onToggleEmote: () => void;
  onUpdateLayout: (layout: GameSettings['mobileLayout']) => void;
  onExitEdit: () => void;
}

type BtnKey = keyof GameSettings['mobileLayout'];

export function MobileControls({
  settings,
  editMode,
  onMoveVector,
  onButtonState,
  onToggleEmote,
  onUpdateLayout,
  onExitEdit,
}: Props) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const dragBtn = useRef<{ key: BtnKey; startX: number; startY: number; orig: MobileButtonOffset } | null>(null);

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    setKnob({ x: nx * clamped, y: ny * clamped });
    // Forward is negative screen Y -> positive moveZ
    onMoveVector((nx * clamped) / maxR, (-ny * clamped) / maxR);
  };

  const endJoy = () => {
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  const renderBtn = (
    key: BtnKey,
    label: string,
    defaultPos: string,
    colorCls: string,
    sizeCls: string,
    icon: React.ReactNode,
  ) => {
    const offset = settings.mobileLayout[key];
    return (
      <button
        key={key}
        type="button"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px)`,
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          if (editMode) {
            dragBtn.current = {
              key,
              startX: e.clientX,
              startY: e.clientY,
              orig: { ...offset },
            };
            return;
          }
          if (key === 'emote') {
            onToggleEmote();
          } else {
            onButtonState(key, true);
          }
        }}
        onPointerMove={(e) => {
          if (!editMode || !dragBtn.current || dragBtn.current.key !== key) return;
          const dx = e.clientX - dragBtn.current.startX;
          const dy = e.clientY - dragBtn.current.startY;
          onUpdateLayout({
            ...settings.mobileLayout,
            [key]: {
              x: Math.round(dragBtn.current.orig.x + dx),
              y: Math.round(dragBtn.current.orig.y + dy),
            },
          });
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (editMode) {
            dragBtn.current = null;
            return;
          }
          if (key !== 'emote') onButtonState(key, false);
        }}
        onPointerCancel={() => {
          dragBtn.current = null;
          if (key !== 'emote') onButtonState(key, false);
        }}
        className={`pointer-events-auto absolute ${defaultPos} ${sizeCls} ${colorCls} flex flex-col items-center justify-center rounded-full border-[3px] border-slate-950/90 text-white font-display font-bold shadow-[0_5px_0_rgba(9,13,30,0.7)] active:translate-y-0.5 touch-none select-none ${
          editMode ? 'ring-4 ring-[#FFD13B]' : ''
        }`}
      >
        {icon}
        <span className="text-[10px] leading-none mt-0.5 tracking-wide">{label}</span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {editMode && (
        <div className="pointer-events-auto fixed top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-2xl border-2 border-slate-950 bg-[#13192D] px-4 py-2.5 text-white party-card">
          <span className="text-xs font-bold">Drag buttons to reposition</span>
          <button
            type="button"
            onClick={onExitEdit}
            className="flex items-center gap-1 rounded-xl bg-[#2EC4B6] px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            <Check className="h-4 w-4" /> Save
          </button>
        </div>
      )}

      {/* Left Virtual Joystick */}
      <div
        ref={joyRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          joyPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          handleJoyMove(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          handleJoyMove(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) endJoy();
        }}
        onPointerCancel={() => endJoy()}
        className="pointer-events-auto fixed bottom-5 left-5 h-32 w-32 rounded-full border-[3px] border-white/35 bg-slate-950/40 flex items-center justify-center touch-none"
      >
        <div
          className="h-14 w-14 rounded-full border-[3px] border-slate-950 bg-[#FFD13B]/90 shadow-lg"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Action Buttons Cluster */}
      {renderBtn(
        'jump',
        'JUMP',
        'bottom-5 right-5',
        'bg-[#2EC4B6]/92',
        'h-20 w-20',
        <ArrowUp className="h-7 w-7 stroke-[3]" />,
      )}
      {renderBtn(
        'action',
        'ITEM',
        'bottom-24 right-7',
        'bg-[#FF5A5F]/92',
        'h-16 w-16',
        <Zap className="h-6 w-6" />,
      )}
      {renderBtn(
        'grab',
        'GRAB',
        'bottom-7 right-28',
        'bg-[#8B5CF6]/92',
        'h-16 w-16',
        <Hand className="h-6 w-6" />,
      )}
      {renderBtn(
        'run',
        'RUN',
        'bottom-28 right-24',
        'bg-[#FB8500]/92',
        'h-14 w-14',
        <Flame className="h-5 w-5" />,
      )}
      {renderBtn(
        'emote',
        'EMOTE',
        'bottom-44 right-8',
        'bg-[#EC4899]/92',
        'h-12 w-12',
        <Smile className="h-5 w-5" />,
      )}
    </div>
  );
}
