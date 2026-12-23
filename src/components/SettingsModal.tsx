import { RotateCcw, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../shared/constants.ts';
import type { GameSettings, GraphicsQuality } from '../shared/types.ts';

interface Props {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onEditMobileLayout?: () => void;
  onClose: () => void;
}

const QUALITIES: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
  { id: 'low', label: 'Low', desc: 'Fastest for older phones' },
  { id: 'medium', label: 'Medium', desc: 'Balanced shadows' },
  { id: 'high', label: 'High', desc: 'Crisp PBR rendering' },
  { id: 'ultra', label: 'Ultra', desc: '2K shadows & max DPR' },
];

export function SettingsModal({ settings, onChange, onEditMobileLayout, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/72 p-3 sm:p-6">
      <div className="animate-pop-in flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-950 bg-[#13192D] text-white party-card">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-2xl font-bold">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="party-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#FF5A5F] text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="party-scroll flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Graphics */}
          <div>
            <div className="mb-2 text-sm font-bold text-[#FFD13B]">Graphics Quality</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUALITIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChange({ ...settings, graphics: q.id })}
                  className={`rounded-xl border-2 px-2 py-2.5 text-center transition-colors ${
                    settings.graphics === q.id
                      ? 'border-[#FFD13B] bg-[#FFD13B] text-slate-950'
                      : 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{q.label}</div>
                  <div className={`text-[11px] leading-tight mt-0.5 ${settings.graphics === q.id ? 'text-slate-800' : 'text-slate-400'}`}>
                    {q.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Audio */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-[#2EC4B6]">Audio</div>
              <button
                type="button"
                onClick={() => onChange({ ...settings, muted: !settings.muted })}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  settings.muted ? 'bg-[#FF5A5F] text-white' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {settings.muted ? 'Muted' : 'Sound On'}
              </button>
            </div>

            {(
              [
                { key: 'masterVolume', label: 'Master Volume' },
                { key: 'sfxVolume', label: 'Sound Effects' },
                { key: 'musicVolume', label: 'Party Music' },
              ] as const
            ).map((row) => (
              <label key={row.key} className="block">
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300">
                  <span>{row.label}</span>
                  <span className="font-mono tabular-nums">{Math.round(settings[row.key] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings[row.key]}
                  onChange={(e) => onChange({ ...settings, [row.key]: Number(e.target.value) })}
                  className="w-full accent-[#FFD13B]"
                />
              </label>
            ))}
          </div>

          {/* Controls */}
          <div className="space-y-3">
            <div className="text-sm font-bold text-[#A78BFA]">Camera & Controls</div>
            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-300">
                <span>Camera Sensitivity</span>
                <span className="font-mono tabular-nums">{settings.cameraSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.4}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(e) => onChange({ ...settings, cameraSensitivity: Number(e.target.value) })}
                className="w-full accent-[#2EC4B6]"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...settings, invertY: !settings.invertY })}
                className={`rounded-xl border-2 px-3.5 py-2 text-xs font-bold ${
                  settings.invertY
                    ? 'border-[#FFD13B] bg-[#FFD13B] text-slate-950'
                    : 'border-slate-700 bg-slate-800 text-slate-200'
                }`}
              >
                Invert Camera Y: {settings.invertY ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...settings, showControlsHint: !settings.showControlsHint })}
                className={`rounded-xl border-2 px-3.5 py-2 text-xs font-bold ${
                  settings.showControlsHint
                    ? 'border-[#2EC4B6] bg-[#2EC4B6] text-slate-950'
                    : 'border-slate-700 bg-slate-800 text-slate-200'
                }`}
              >
                HUD Hints: {settings.showControlsHint ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {onEditMobileLayout && (
                <button
                  type="button"
                  onClick={() => {
                    onEditMobileLayout();
                    onClose();
                  }}
                  className="party-btn flex items-center gap-1.5 rounded-xl border-2 border-slate-950 bg-[#8B5CF6] px-4 py-2 text-xs font-bold text-white"
                >
                  <Smartphone className="h-4 w-4" /> Customize Mobile Buttons
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onChange({ ...settings, mobileLayout: { ...DEFAULT_SETTINGS.mobileLayout } })
                }
                className="flex items-center gap-1.5 rounded-xl border-2 border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Button Positions
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 p-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="party-btn rounded-2xl border-2 border-slate-950 bg-[#FFD13B] px-8 py-2.5 font-display text-lg font-bold text-slate-950"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
