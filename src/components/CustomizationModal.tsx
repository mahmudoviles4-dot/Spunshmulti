import { useState } from 'react';
import { Check, Coins, Lock, RotateCcw, Shuffle, X } from 'lucide-react';
import {
  ACCESSORY_STYLES,
  CLOTH_COLORS,
  FACE_STYLES,
  GLASSES_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HAT_STYLES,
  SHIRT_PATTERNS,
  SKIN_COLORS,
} from '../shared/constants.ts';
import type { CharacterCustomization, PlayerProgress } from '../shared/types.ts';

interface Props {
  customization: CharacterCustomization;
  progress: PlayerProgress;
  playerName: string;
  onNameChange: (name: string) => void;
  onChange: (c: CharacterCustomization) => void;
  onUnlock: (itemKey: string, cost: number) => void;
  onRotate: (deltaYaw: number) => void;
  onClose: () => void;
}

type TabId = 'face' | 'head' | 'outfit' | 'gear';

export function CustomizationModal({
  customization,
  progress,
  playerName,
  onNameChange,
  onChange,
  onUnlock,
  onRotate,
  onClose,
}: Props) {
  const [tab, setTab] = useState<TabId>('head');

  const isUnlocked = (prefix: string, id: string, cost: number) =>
    cost === 0 || progress.unlockedItems.includes(`${prefix}:${id}`);

  const pickOrUnlock = <K extends keyof CharacterCustomization>(
    prefix: string,
    key: K,
    value: CharacterCustomization[K],
    cost: number,
  ) => {
    const token = `${prefix}:${String(value)}`;
    if (cost === 0 || progress.unlockedItems.includes(token)) {
      onChange({ ...customization, [key]: value });
      return;
    }
    if (progress.coins >= cost) {
      onUnlock(token, cost);
      onChange({ ...customization, [key]: value });
    }
  };

  const randomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const freeHair = HAIR_STYLES.filter((h) => isUnlocked('hair', h.id, h.cost));
    const freeHat = HAT_STYLES.filter((h) => isUnlocked('hat', h.id, h.cost));
    const freeGlasses = GLASSES_STYLES.filter((g) => isUnlocked('glasses', g.id, g.cost));
    const freeFaces = FACE_STYLES.filter((f) => isUnlocked('face', f.id, f.cost));
    const freeAcc = ACCESSORY_STYLES.filter((a) => isUnlocked('acc', a.id, a.cost));
    onChange({
      skinColor: pick(SKIN_COLORS),
      hairStyle: pick(freeHair).id,
      hairColor: pick(HAIR_COLORS),
      hatStyle: pick(freeHat).id,
      hatColor: pick(CLOTH_COLORS),
      glassesStyle: pick(freeGlasses).id,
      shirtColor: pick(CLOTH_COLORS),
      shirtPattern: pick(SHIRT_PATTERNS).id,
      pantsColor: pick(CLOTH_COLORS),
      shoesColor: pick(CLOTH_COLORS),
      faceStyle: pick(freeFaces).id,
      accessoryStyle: pick(freeAcc).id,
    });
  };

  const renderSwatchRow = (label: string, colors: string[], active: string, onPick: (c: string) => void) => (
    <div className="mb-3">
      <div className="mb-1.5 text-xs font-bold text-slate-300">{label}</div>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onPick(c)}
            style={{ backgroundColor: c }}
            className={`h-8 w-8 rounded-lg border-2 transition-transform hover:scale-110 ${
              active.toLowerCase() === c.toLowerCase()
                ? 'border-white scale-110 shadow-[0_0_0_2px_#111827]'
                : 'border-slate-900/60'
            }`}
            aria-label={`${label} ${c}`}
          />
        ))}
      </div>
    </div>
  );

  const renderOptionGrid = <T extends string>(
    label: string,
    prefix: string,
    key: keyof CharacterCustomization,
    options: Array<{ id: T; label: string; cost: number }>,
    current: T,
  ) => (
    <div className="mb-4">
      <div className="mb-1.5 text-xs font-bold text-slate-300">{label}</div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const unlocked = isUnlocked(prefix, opt.id, opt.cost);
          const selected = current === opt.id;
          const canAfford = progress.coins >= opt.cost;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => pickOrUnlock(prefix, key, opt.id as never, opt.cost)}
              disabled={!unlocked && !canAfford}
              className={`relative flex flex-col items-center justify-center rounded-xl border-2 px-2 py-2.5 text-xs font-bold transition-colors ${
                selected
                  ? 'border-[#FFD13B] bg-[#FFD13B] text-slate-950'
                  : unlocked
                    ? 'border-white/15 bg-slate-800 text-white hover:bg-slate-700'
                    : canAfford
                      ? 'border-amber-400/60 bg-slate-800 text-amber-300 hover:bg-slate-700'
                      : 'border-white/10 bg-slate-900/80 text-slate-500 cursor-not-allowed'
              }`}
            >
              <span className="truncate max-w-full">{opt.label}</span>
              {!unlocked && (
                <span className="mt-0.5 flex items-center gap-1 text-[11px] font-mono tabular-nums">
                  <Lock className="h-3 w-3" /> {opt.cost}
                </span>
              )}
              {selected && unlocked && (
                <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-30 flex items-stretch justify-between pointer-events-none p-3 sm:p-5">
      {/* Left side: transparent viewport over live 3D turntable character with spin buttons */}
      <div className="flex flex-col justify-between pointer-events-none w-[42%] max-w-[440px]">
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="rounded-2xl border-2 border-slate-900 bg-[#151C33] px-4 py-2 party-card flex items-center gap-2">
            <Coins className="h-5 w-5 text-[#FFD13B]" />
            <span className="font-mono text-base font-bold tabular-nums text-[#FFD13B]">{progress.coins}</span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-bold text-slate-300">{progress.wins} Wins</span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center justify-center gap-3 pb-3">
          <button
            type="button"
            onClick={() => onRotate(-0.55)}
            className="party-btn flex h-11 items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-[#1E293B] px-4 text-sm font-bold text-white"
          >
            <RotateCcw className="h-4 w-4" /> Turn Left
          </button>
          <button
            type="button"
            onClick={() => onRotate(0.55)}
            className="party-btn flex h-11 items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-[#1E293B] px-4 text-sm font-bold text-white"
          >
            Turn Right <RotateCcw className="h-4 w-4 scale-x-[-1]" />
          </button>
        </div>
      </div>

      {/* Right side: crisp customization drawer */}
      <div className="pointer-events-auto flex h-full w-[56%] max-w-[500px] flex-col rounded-3xl border-[3px] border-slate-950 bg-[#13192D] text-white party-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight">Customize Squad Member</h2>
            <p className="text-xs text-slate-400">Saved automatically · Win matches for coins</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={randomize}
              className="party-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#2EC4B6] text-slate-950"
              title="Randomize look"
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="party-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#FF5A5F] text-white"
              title="Done"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Name Input */}
        <div className="px-5 pt-3 pb-2">
          <label className="mb-1 block text-xs font-bold text-slate-300">Player Name</label>
          <input
            type="text"
            maxLength={18}
            value={playerName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Enter funny name..."
            className="w-full rounded-xl border-2 border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-bold text-white outline-none focus:border-[#FFD13B]"
          />
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-5 py-2">
          {(
            [
              { id: 'head', label: 'Head' },
              { id: 'face', label: 'Face' },
              { id: 'outfit', label: 'Outfit' },
              { id: 'gear', label: 'Gear' },
            ] as Array<{ id: TabId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#FFD13B] text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable content */}
        <div className="party-scroll flex-1 overflow-y-auto px-5 py-3">
          {tab === 'head' && (
            <>
              {renderOptionGrid('Hairstyle', 'hair', 'hairStyle', HAIR_STYLES, customization.hairStyle)}
              {renderSwatchRow('Hair Color', HAIR_COLORS, customization.hairColor, (c) =>
                onChange({ ...customization, hairColor: c }),
              )}
              {renderOptionGrid('Hat', 'hat', 'hatStyle', HAT_STYLES, customization.hatStyle)}
              {renderSwatchRow('Hat Color', CLOTH_COLORS, customization.hatColor, (c) =>
                onChange({ ...customization, hatColor: c }),
              )}
            </>
          )}
          {tab === 'face' && (
            <>
              {renderOptionGrid('Expression', 'face', 'faceStyle', FACE_STYLES, customization.faceStyle)}
              {renderSwatchRow('Skin Tone', SKIN_COLORS, customization.skinColor, (c) =>
                onChange({ ...customization, skinColor: c }),
              )}
            </>
          )}
          {tab === 'outfit' && (
            <>
              <div className="mb-3">
                <div className="mb-1.5 text-xs font-bold text-slate-300">Shirt Pattern</div>
                <div className="grid grid-cols-4 gap-2">
                  {SHIRT_PATTERNS.map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => onChange({ ...customization, shirtPattern: pt.id })}
                      className={`rounded-xl border-2 py-2 text-xs font-bold ${
                        customization.shirtPattern === pt.id
                          ? 'border-[#FFD13B] bg-[#FFD13B] text-slate-950'
                          : 'border-white/15 bg-slate-800 text-white hover:bg-slate-700'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
              </div>
              {renderSwatchRow('Shirt Color', CLOTH_COLORS, customization.shirtColor, (c) =>
                onChange({ ...customization, shirtColor: c }),
              )}
              {renderSwatchRow('Pants Color', CLOTH_COLORS, customization.pantsColor, (c) =>
                onChange({ ...customization, pantsColor: c }),
              )}
              {renderSwatchRow('Shoes Color', CLOTH_COLORS, customization.shoesColor, (c) =>
                onChange({ ...customization, shoesColor: c }),
              )}
            </>
          )}
          {tab === 'gear' && (
            <>
              {renderOptionGrid('Glasses', 'glasses', 'glassesStyle', GLASSES_STYLES, customization.glassesStyle)}
              {renderOptionGrid('Accessory', 'acc', 'accessoryStyle', ACCESSORY_STYLES, customization.accessoryStyle)}
            </>
          )}
        </div>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={onClose}
            className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#2EC4B6] py-3 font-display text-lg font-bold text-slate-950"
          >
            Save & Back
          </button>
        </div>
      </div>
    </div>
  );
}
