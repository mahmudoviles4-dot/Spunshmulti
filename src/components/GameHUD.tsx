import { AlertTriangle, Menu, Skull, Star, Volume2, VolumeX, Zap } from 'lucide-react';
import { DISASTER_INFO, GAME_MODES, ITEM_INFO } from '../shared/constants.ts';
import type {
  EmoteId,
  GameModeId,
  GameSettings,
  GameSnapshotPayload,
} from '../shared/types.ts';

interface Props {
  snapshot: GameSnapshotPayload | null;
  mode: GameModeId;
  matchDuration: number;
  localPlayerId: string;
  settings: GameSettings;
  emoteOpen: boolean;
  toastMessage: string | null;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onTriggerEmote: (e: EmoteId) => void;
  onCloseEmote: () => void;
  onTriggerBetray: () => void;
  onUseItemClick: () => void;
}

const EMOTES: Array<{ id: EmoteId; label: string; color: string }> = [
  { id: 'wave', label: 'Wave', color: '#2EC4B6' },
  { id: 'dance', label: 'Dance', color: '#FFD13B' },
  { id: 'spin', label: 'Spin', color: '#8B5CF6' },
  { id: 'laugh', label: 'Laugh', color: '#FF5A5F' },
];

export function GameHUD({
  snapshot,
  mode,
  matchDuration,
  localPlayerId,
  settings,
  emoteOpen,
  toastMessage,
  onToggleMute,
  onOpenPause,
  onTriggerEmote,
  onCloseEmote,
  onTriggerBetray,
  onUseItemClick,
}: Props) {
  const local = snapshot?.players.find((p) => p.id === localPlayerId);
  const aliveCount = snapshot?.players.filter((p) => p.status === 'alive').length ?? 0;
  const totalCount = snapshot?.players.length ?? 0;
  const timeLeft = Math.max(0, Math.ceil(matchDuration - (snapshot?.matchTime ?? 0)));
  const modeMeta = GAME_MODES.find((m) => m.id === mode);
  const activeDisaster = snapshot?.activeDisaster;
  const disasterInfo = activeDisaster ? DISASTER_INFO[activeDisaster.id] : null;
  const itemInfo = local?.item ? ITEM_INFO[local.item] : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top Bar: Minimal perimeter clusters */}
      <div className="flex items-start justify-between p-3 sm:p-4 gap-3">
        {/* Top-Left: Mode & Live Status */}
        <div className="flex flex-col gap-1.5">
          <div className="rounded-2xl border-2 border-slate-950 bg-[#13192D]/90 px-3.5 py-2 flex items-center gap-3">
            <span className="font-display text-sm sm:text-base font-bold" style={{ color: modeMeta?.accent ?? '#FFD13B' }}>
              {modeMeta?.shortName}
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-mono text-base sm:text-lg font-bold tabular-nums text-white">
              {timeLeft}s
            </span>
            {(mode === 'last-standing' || mode === 'dont-fall') && (
              <>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-xs sm:text-sm font-bold tabular-nums text-[#2EC4B6]">
                  {aliveCount}/{totalCount} alive
                </span>
              </>
            )}
            {(mode === 'team-chaos' || mode === 'friend-betrayal') && (
              <>
                <span className="text-slate-500">·</span>
                <span className="flex items-center gap-1 font-mono text-xs sm:text-sm font-bold tabular-nums text-[#FFD13B]">
                  <Star className="h-3.5 w-3.5 fill-[#FFD13B]" /> {snapshot?.teamScore ?? 0}/{snapshot?.teamGoal ?? 12}
                </span>
              </>
            )}
          </div>

          {/* Mini Player Standings */}
          {snapshot && snapshot.players.length > 0 && (
            <div className="flex flex-col gap-1">
              {snapshot.players.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-1 text-xs font-bold w-fit ${
                    p.id === localPlayerId
                      ? 'bg-[#FFD13B]/95 text-slate-950 border border-slate-950'
                      : 'bg-[#13192D]/82 text-white border border-white/10'
                  } ${p.status === 'eliminated' ? 'opacity-50 line-through' : ''}`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-slate-950 shrink-0"
                    style={{ backgroundColor: p.customization.shirtColor }}
                  />
                  <span className="max-w-[100px] truncate">{p.name}</span>
                  {(mode === 'team-chaos' || mode === 'friend-betrayal') && (
                    <span className="font-mono tabular-nums text-[11px]">{p.score}</span>
                  )}
                  {p.status === 'eliminated' && <Skull className="h-3 w-3 text-[#FF5A5F]" />}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right: Mute & Menu */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#13192D]/90 text-white hover:bg-slate-800"
            title={settings.muted ? 'Unmute' : 'Mute'}
          >
            {settings.muted ? <VolumeX className="h-5 w-5 text-[#FF5A5F]" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onOpenPause}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-950 bg-[#13192D]/90 text-white hover:bg-slate-800"
            title="Menu (Esc)"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Disaster Warning / Active Banner */}
      {activeDisaster && disasterInfo && (
        <div className="fixed top-16 sm:top-4 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <div
            className={`flex items-center gap-2 rounded-2xl border-[3px] border-slate-950 px-5 py-2 font-display text-sm sm:text-base font-bold text-slate-950 party-card ${
              activeDisaster.phase === 'warning' ? 'animate-warning-banner' : ''
            }`}
            style={{ backgroundColor: disasterInfo.color }}
          >
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              {activeDisaster.phase === 'warning' ? disasterInfo.warning : disasterInfo.name}
            </span>
            <span className="font-mono text-xs tabular-nums bg-slate-950/20 px-2 py-0.5 rounded-lg">
              {Math.ceil(activeDisaster.timeLeft)}s
            </span>
          </div>
        </div>
      )}

      {/* Toast message */}
      {toastMessage && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 rounded-xl border-2 border-slate-950 bg-[#13192D]/92 px-4 py-1.5 text-xs font-bold text-white">
          {toastMessage}
        </div>
      )}

      {/* Countdown Splash */}
      {snapshot?.phase === 'countdown' && (
        <div className="fixed inset-0 flex items-center justify-center">
          <div className="font-display text-[96px] sm:text-[140px] font-bold text-[#FFD13B] drop-shadow-[0_10px_0_#111827] animate-pop-in">
            {snapshot.countdown > 0.25 ? Math.ceil(snapshot.countdown) : 'GO!'}
          </div>
        </div>
      )}

      {/* Eliminated banner */}
      {local?.status === 'eliminated' && snapshot?.phase === 'playing' && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 rounded-2xl border-[3px] border-slate-950 bg-[#FF5A5F] px-6 py-2.5 font-display text-lg font-bold text-white party-card">
          Knocked Out · Spectating Squad
        </div>
      )}

      {/* Bottom Center: Item Slot & Betrayal Trap Button & Desktop Hint */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <div className="flex items-center gap-2.5">
          {itemInfo && local?.status === 'alive' && (
            <button
              type="button"
              onClick={onUseItemClick}
              className="pointer-events-auto flex items-center gap-2 rounded-2xl border-[3px] border-slate-950 px-4 py-2 font-display text-sm font-bold text-slate-950 party-card"
              style={{ backgroundColor: itemInfo.color }}
            >
              <Zap className="h-4 w-4" />
              <span>{itemInfo.name}</span>
              {local.itemTimer > 0 ? (
                <span className="font-mono text-xs tabular-nums">{local.itemTimer.toFixed(1)}s</span>
              ) : (
                <span className="text-[11px] bg-slate-950/20 px-1.5 py-0.5 rounded-md">E</span>
              )}
            </button>
          )}

          {mode === 'friend-betrayal' && local?.status === 'alive' && (
            <button
              type="button"
              disabled={(local.trapCooldown ?? 0) > 0}
              onClick={onTriggerBetray}
              className={`pointer-events-auto flex items-center gap-1.5 rounded-2xl border-[3px] border-slate-950 px-4 py-2 font-display text-sm font-bold party-card ${
                (local.trapCooldown ?? 0) > 0
                  ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                  : 'bg-[#EC4899] text-white'
              }`}
            >
              <Skull className="h-4 w-4" />
              <span>
                {(local.trapCooldown ?? 0) > 0
                  ? `Trap ${Math.ceil(local.trapCooldown)}s`
                  : 'Trigger Trap!'}
              </span>
            </button>
          )}
        </div>

        {settings.showControlsHint && (
          <div className="hidden md:block text-[11px] font-semibold text-white/85 bg-[#13192D]/70 px-3 py-1 rounded-lg">
            WASD Move · Shift Run · Space Jump · F Grab · E Item · Q Emote · Drag Mouse Camera
          </div>
        )}
      </div>

      {/* Emote Wheel */}
      {emoteOpen && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-2xl border-[3px] border-slate-950 bg-[#13192D] p-2.5 party-card animate-pop-in">
          {EMOTES.map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => {
                onTriggerEmote(em.id);
                onCloseEmote();
              }}
              className="party-btn rounded-xl border-2 border-slate-950 px-3.5 py-2 font-display text-xs font-bold text-slate-950"
              style={{ backgroundColor: em.color }}
            >
              {em.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
