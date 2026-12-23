import { Coins, Home, RotateCcw, Trophy, Users } from 'lucide-react';
import type { MatchResultsPayload } from '../shared/types.ts';

interface Props {
  results: MatchResultsPayload;
  localPlayerId: string;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
  onMainMenu: () => void;
}

export function ResultsOverlay({
  results,
  localPlayerId,
  isHost,
  onPlayAgain,
  onReturnLobby,
  onMainMenu,
}: Props) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/78 p-3 sm:p-6">
      <div className="animate-pop-in flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-950 bg-[#13192D] text-white party-card">
        <div className="bg-[#FFD13B] px-6 py-5 text-slate-950 border-b-[3px] border-slate-950 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <Trophy className="h-7 w-7" />
            <h2 className="font-display text-3xl sm:text-4xl font-bold">
              {results.teamWon === false ? 'Squad Defeated!' : `${results.winnerName} Wins!`}
            </h2>
          </div>
          <p className="text-sm font-bold text-slate-900/80">{results.reason}</p>
        </div>

        <div className="party-scroll flex-1 overflow-y-auto px-6 py-4 space-y-2.5">
          {results.entries.map((entry) => (
            <div
              key={entry.playerId}
              className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 ${
                entry.playerId === localPlayerId
                  ? 'border-[#FFD13B] bg-[#1E293B]'
                  : 'border-slate-700 bg-slate-800/70'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`font-display text-xl font-bold w-8 text-center tabular-nums ${
                    entry.rank === 1 ? 'text-[#FFD13B]' : 'text-slate-400'
                  }`}
                >
                  #{entry.rank}
                </div>
                <div
                  className="h-10 w-10 rounded-xl border-2 border-slate-950 flex items-center justify-center font-display font-bold text-slate-950 shrink-0"
                  style={{ backgroundColor: entry.customization.shirtColor }}
                >
                  {entry.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-bold truncate">{entry.name}</div>
                  <div className="text-xs text-slate-400 flex items-center gap-2 font-mono tabular-nums">
                    <span>{entry.score} pts</span>
                    {entry.finishTime !== null && <span>· {entry.finishTime.toFixed(1)}s</span>}
                    {entry.knockouts > 0 && <span>· {entry.knockouts} KO</span>}
                    {entry.betrayals > 0 && <span>· {entry.betrayals} trap</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 font-mono text-sm font-bold tabular-nums text-[#FFD13B]">
                <Coins className="h-4 w-4" /> +{entry.coinsEarned}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 p-4">
          {isHost && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="party-btn flex items-center gap-2 rounded-2xl border-2 border-slate-950 bg-[#2EC4B6] px-6 py-3 font-display text-base font-bold text-slate-950"
            >
              <RotateCcw className="h-4 w-4" /> Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onReturnLobby}
            className="party-btn flex items-center gap-2 rounded-2xl border-2 border-slate-950 bg-[#FFD13B] px-5 py-3 font-display text-base font-bold text-slate-950"
          >
            <Users className="h-4 w-4" /> Return to Lobby
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="party-btn flex items-center gap-2 rounded-2xl border-2 border-slate-950 bg-slate-800 px-5 py-3 font-display text-base font-bold text-white"
          >
            <Home className="h-4 w-4" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
