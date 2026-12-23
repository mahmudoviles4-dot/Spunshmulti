import { Check, X } from 'lucide-react';
import { GAME_MODES } from '../shared/constants.ts';
import { MAP_LIST } from '../shared/maps.ts';
import type { GameModeId, MapId } from '../shared/types.ts';

interface Props {
  selectedMap: MapId;
  selectedMode: GameModeId;
  onSelectMap: (m: MapId) => void;
  onSelectMode: (m: GameModeId) => void;
  onClose: () => void;
}

export function MapAndModeModal({
  selectedMap,
  selectedMode,
  onSelectMap,
  onSelectMode,
  onClose,
}: Props) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/72 p-3 sm:p-6">
      <div className="animate-pop-in flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-950 bg-[#13192D] text-white party-card">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Select Map & Mode</h2>
            <p className="text-xs sm:text-sm text-slate-400">5 unique 3D arenas · 5 chaotic party game modes</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="party-btn flex h-11 w-11 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#FF5A5F] text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="party-scroll flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <div>
            <h3 className="mb-2.5 font-display text-lg font-bold text-[#FFD13B]">Arenas</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {MAP_LIST.map((m) => {
                const active = selectedMap === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMap(m.id)}
                    className={`relative text-left overflow-hidden rounded-2xl border-[3px] p-4 transition-transform hover:-translate-y-0.5 ${
                      active
                        ? 'border-[#FFD13B] bg-[#1E293B]'
                        : 'border-slate-800 bg-[#182038] hover:border-slate-600'
                    }`}
                  >
                    <div
                      className="mb-3 h-14 w-full rounded-xl flex items-end p-2.5"
                      style={{
                        background: `linear-gradient(160deg, ${m.skyTop}, ${m.accentColor})`,
                      }}
                    >
                      <span className="font-display text-sm font-bold text-slate-950 bg-white/85 px-2.5 py-0.5 rounded-lg">
                        {m.name}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-300 leading-snug">{m.subtitle}</p>
                    {active && (
                      <div className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#FFD13B] text-slate-950">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 font-display text-lg font-bold text-[#2EC4B6]">Game Modes</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {GAME_MODES.map((gm) => {
                const active = selectedMode === gm.id;
                return (
                  <button
                    key={gm.id}
                    type="button"
                    onClick={() => onSelectMode(gm.id)}
                    className={`relative text-left rounded-2xl border-[3px] p-4 transition-transform hover:-translate-y-0.5 ${
                      active
                        ? 'border-[#2EC4B6] bg-[#1E293B]'
                        : 'border-slate-800 bg-[#182038] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-display text-base font-bold" style={{ color: gm.accent }}>
                        {gm.name}
                      </span>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">{gm.duration}s</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-snug">{gm.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 p-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="party-btn rounded-2xl border-2 border-slate-950 bg-[#FFD13B] px-8 py-3 font-display text-lg font-bold text-slate-950"
          >
            Confirm Selection
          </button>
        </div>
      </div>
    </div>
  );
}
