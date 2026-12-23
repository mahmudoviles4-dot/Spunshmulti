import { useState } from 'react';
import { Check, Copy, Crown, LogOut, Play, Users } from 'lucide-react';
import { GAME_MODES, MAX_PLAYERS_PER_ROOM, MIN_ONLINE_PLAYERS } from '../shared/constants.ts';
import { MAP_LIST } from '../shared/maps.ts';
import type { GameModeId, MapId, RoomStatePayload } from '../shared/types.ts';

interface Props {
  room: RoomStatePayload;
  localPlayerId: string;
  errorMsg: string | null;
  onToggleReady: () => void;
  onStartMatch: (practice: boolean) => void;
  onChangeConfig: (map: MapId, mode: GameModeId) => void;
  onLeave: () => void;
}

export function LobbyOverlay({
  room,
  localPlayerId,
  errorMsg,
  onToggleReady,
  onStartMatch,
  onChangeConfig,
  onLeave,
}: Props) {
  const [copied, setCopied] = useState(false);
  const local = room.players.find((p) => p.id === localPlayerId);
  const isHost = room.hostId === localPlayerId;
  const connectedCount = room.players.filter((p) => p.connected).length;
  const canStartOnline = connectedCount >= MIN_ONLINE_PLAYERS;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/72 p-3 sm:p-5">
      <div className="animate-pop-in flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-950 bg-[#13192D] text-white party-card">
        {/* Header with Room Code */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 sm:px-6 py-4">
          <div className="flex items-center gap-3">
            <Users className="h-6 w-6 text-[#2EC4B6]" />
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight">Squad Lobby</h2>
              <p className="text-xs text-slate-400">
                {connectedCount}/{MAX_PLAYERS_PER_ROOM} players connected · Share code to invite friends
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyCode}
              className="party-btn flex items-center gap-2 rounded-2xl border-2 border-slate-950 bg-[#FFD13B] px-4 py-2 font-mono text-lg font-bold tracking-widest text-slate-950"
              title="Copy room code"
            >
              <span>{room.code}</span>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="party-btn flex h-11 items-center gap-1.5 rounded-2xl border-2 border-slate-950 bg-slate-800 px-3.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" /> Leave
            </button>
          </div>
        </div>

        <div className="party-scroll flex-1 overflow-y-auto px-5 sm:px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Player slots */}
          <div className="md:col-span-6 space-y-2.5">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Players</div>
            <div className="grid grid-cols-1 gap-2.5">
              {Array.from({ length: MAX_PLAYERS_PER_ROOM }).map((_, idx) => {
                const p = room.players[idx];
                if (!p) {
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-center rounded-2xl border-2 border-dashed border-slate-700/80 bg-slate-900/50 py-4 text-xs font-semibold text-slate-500"
                    >
                      Waiting for player...
                    </div>
                  );
                }
                return (
                  <div
                    key={p.sessionId}
                    className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 ${
                      p.id === localPlayerId
                        ? 'border-[#FFD13B] bg-[#1E293B]'
                        : 'border-slate-700 bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-11 w-11 rounded-xl border-2 border-slate-950 flex items-center justify-center shrink-0 font-display text-lg font-bold text-slate-950"
                        style={{ backgroundColor: p.customization.shirtColor }}
                      >
                        {p.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display text-base font-bold truncate">{p.name}</span>
                          {p.isHost && <Crown className="h-4 w-4 text-[#FFD13B] shrink-0" />}
                        </div>
                        <div className="text-xs text-slate-400">
                          {p.connected ? `${p.wins} win${p.wins === 1 ? '' : 's'}` : 'Reconnecting...'}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`text-xs font-bold px-3 py-1 rounded-xl ${
                        p.ready
                          ? 'bg-[#2EC4B6] text-slate-950'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {p.ready ? 'Ready' : 'Not Ready'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Match config (Host editable, live synced) */}
          <div className="md:col-span-6 space-y-4">
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Arena {isHost ? '' : '(Host chooses)'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {MAP_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onChangeConfig(m.id, room.mode)}
                    className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-colors ${
                      room.map === m.id
                        ? 'border-[#FFD13B] bg-[#FFD13B] text-slate-950'
                        : 'border-slate-700 bg-slate-800/80 text-white hover:bg-slate-700 disabled:hover:bg-slate-800/80'
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Game Mode {isHost ? '' : '(Host chooses)'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {GAME_MODES.map((gm) => (
                  <button
                    key={gm.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onChangeConfig(room.map, gm.id)}
                    className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-colors ${
                      room.mode === gm.id
                        ? 'border-[#2EC4B6] bg-[#2EC4B6] text-slate-950'
                        : 'border-slate-700 bg-slate-800/80 text-white hover:bg-slate-700 disabled:hover:bg-slate-800/80'
                    }`}
                  >
                    {gm.shortName}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-6 mb-2 rounded-xl bg-[#FF5A5F]/20 border border-[#FF5A5F] px-4 py-2 text-xs font-bold text-[#FFADAD]">
            {errorMsg}
          </div>
        )}

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 sm:px-6 py-4">
          <button
            type="button"
            onClick={onToggleReady}
            className={`party-btn rounded-2xl border-2 border-slate-950 px-6 py-3 font-display text-base font-bold ${
              local?.ready ? 'bg-slate-700 text-white' : 'bg-[#2EC4B6] text-slate-950'
            }`}
          >
            {local?.ready ? 'Unready' : 'Ready Up'}
          </button>

          {isHost ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {!canStartOnline && (
                <button
                  type="button"
                  onClick={() => onStartMatch(true)}
                  className="party-btn flex items-center gap-1.5 rounded-2xl border-2 border-slate-950 bg-[#8B5CF6] px-5 py-3 font-display text-base font-bold text-white"
                >
                  <Play className="h-4 w-4 fill-white" /> Practice Solo
                </button>
              )}
              <button
                type="button"
                disabled={!canStartOnline}
                onClick={() => onStartMatch(false)}
                className={`party-btn flex items-center gap-2 rounded-2xl border-2 border-slate-950 px-7 py-3 font-display text-lg font-bold ${
                  canStartOnline
                    ? 'bg-[#FFD13B] text-slate-950'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Play className="h-5 w-5 fill-current" /> Start Match ({connectedCount}/2+)
              </button>
            </div>
          ) : (
            <div className="text-sm font-bold text-slate-300">
              Waiting for host to start the match...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
