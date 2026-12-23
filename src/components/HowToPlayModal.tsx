import { X } from 'lucide-react';
import { DISASTER_INFO, GAME_MODES, ITEM_INFO } from '../shared/constants.ts';

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/72 p-3 sm:p-6">
      <div className="animate-pop-in flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-950 bg-[#13192D] text-white party-card">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-2xl font-bold">How to Play</h2>
          <button
            type="button"
            onClick={onClose}
            className="party-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#FF5A5F] text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="party-scroll flex-1 overflow-y-auto px-6 py-4 space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-800/80 p-4 border border-white/10">
              <h3 className="font-display text-lg font-bold text-[#FFD13B] mb-2">Desktop Controls</h3>
              <ul className="space-y-1.5 text-xs text-slate-200">
                <li><strong>WASD / Arrows</strong> · Move character</li>
                <li><strong>Space</strong> · Jump (double-height with Spring Boots)</li>
                <li><strong>Shift</strong> · Sprint faster</li>
                <li><strong>E</strong> · Use picked-up item</li>
                <li><strong>F</strong> · Grab & shove nearby friends</li>
                <li><strong>Q</strong> · Funny emote wheel</li>
                <li><strong>Mouse Drag</strong> · Rotate camera</li>
                <li><strong>Esc</strong> · Pause / Menu</li>
              </ul>
            </div>
            <div className="rounded-2xl bg-slate-800/80 p-4 border border-white/10">
              <h3 className="font-display text-lg font-bold text-[#2EC4B6] mb-2">Mobile & Touch</h3>
              <ul className="space-y-1.5 text-xs text-slate-200">
                <li><strong>Left Joystick</strong> · Move in any direction</li>
                <li><strong>Jump / Run / Grab / Action</strong> · Large thumb buttons</li>
                <li><strong>Swipe Right Side</strong> · Rotate camera smoothly</li>
                <li><strong>Emote Button</strong> · Wave, spin, dance, or laugh</li>
                <li><strong>Settings</strong> · Reposition buttons & adjust sensitivity</li>
              </ul>
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-[#FF70A6] mb-2">Game Modes</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GAME_MODES.map((m) => (
                <div key={m.id} className="rounded-xl bg-slate-800/60 px-3.5 py-2.5 border border-white/5">
                  <div className="font-bold text-xs" style={{ color: m.accent }}>{m.name}</div>
                  <div className="text-xs text-slate-300 mt-0.5">{m.description}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-[#38BDF8] mb-2">Funny Items & Weapons</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(ITEM_INFO).map(([id, info]) => (
                <div key={id} className="rounded-xl bg-slate-800/60 px-3 py-2 border border-white/5">
                  <div className="font-bold text-xs" style={{ color: info.color }}>{info.name}</div>
                  <div className="text-[11px] text-slate-400">{info.actionHint}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-[#FB8500] mb-2">Random Disasters</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Every 25–40 seconds a disaster warning flashes across the arena:{' '}
              {Object.values(DISASTER_INFO).map((d) => d.name).join(' · ')}.
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 p-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="party-btn rounded-2xl border-2 border-slate-950 bg-[#2EC4B6] px-8 py-2.5 font-display text-lg font-bold text-slate-950"
          >
            Got It!
          </button>
        </div>
      </div>
    </div>
  );
}
