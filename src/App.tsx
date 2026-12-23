import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  BookOpen,
  Coins,
  KeyRound,
  Map as MapIcon,
  Pause,
  Play,
  Plus,
  Settings,
  Shirt,
  Smartphone,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { CustomizationModal } from './components/CustomizationModal.tsx';
import { GameHUD } from './components/GameHUD.tsx';
import { HowToPlayModal } from './components/HowToPlayModal.tsx';
import { LobbyOverlay } from './components/LobbyOverlay.tsx';
import { MapAndModeModal } from './components/MapAndModeModal.tsx';
import { MobileControls } from './components/MobileControls.tsx';
import { ResultsOverlay } from './components/ResultsOverlay.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { TitleLockup } from './components/TitleLockup.tsx';
import { soundManager } from './game/audio.ts';
import { GameEngine } from './game/GameEngine.ts';
import {
  getOrCreateSessionId,
  loadCustomization,
  loadPlayerName,
  loadProgress,
  loadSettings,
  saveCustomization,
  savePlayerName,
  saveProgress,
  saveSettings,
} from './game/storage.ts';
import { GAME_MODES } from './shared/constants.ts';
import { MAPS } from './shared/maps.ts';
import type {
  CharacterCustomization,
  EmoteId,
  GameEventPayload,
  GameModeId,
  GameSettings,
  GameSnapshotPayload,
  MapId,
  PlayerInputState,
  PlayerProgress,
  RoomStatePayload,
} from './shared/types.ts';

type ActiveModal =
  | null
  | 'play-hub'
  | 'join'
  | 'customize'
  | 'maps'
  | 'settings'
  | 'how-to-play'
  | 'pause';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName());
  const [customization, setCustomization] = useState<CharacterCustomization>(() => loadCustomization());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());

  const [selectedMap, setSelectedMap] = useState<MapId>('crazy-park');
  const [selectedMode, setSelectedMode] = useState<GameModeId>('last-standing');
  const [modal, setModal] = useState<ActiveModal>(null);
  const [joinCode, setJoinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [socketId, setSocketId] = useState('');

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshotPayload | null>(null);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mobileEditMode, setMobileEditMode] = useState(false);
  const [isTouch] = useState<boolean>(() => detectTouchDevice());

  // Refs for live input loop without re-rendering
  const heldKeysRef = useRef<Set<string>>(new Set());
  const mobileVecRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const mobileBtnsRef = useRef<{ jump: boolean; grab: boolean; run: boolean; action: boolean }>({
    jump: false,
    grab: false,
    run: false,
    action: false,
  });
  const pendingEmoteRef = useRef<EmoteId | null>(null);
  const cameraYawRef = useRef(0);
  const cameraPitchRef = useRef(0.42);
  const inputSeqRef = useRef(0);
  const roomRef = useRef<RoomStatePayload | null>(null);
  const settingsRef = useRef<GameSettings>(settings);
  const socketIdRef = useRef('');
  const rewardedResultsRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  roomRef.current = room;
  settingsRef.current = settings;
  socketIdRef.current = socketId;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Initialize Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new GameEngine(mount, selectedMap, settingsRef.current);
    engineRef.current = engine;

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Audio settings
  useEffect(() => {
    soundManager.updateSettings(settings);
    saveSettings(settings);
    engineRef.current?.applyGraphics(settings.graphics);
  }, [settings]);

  // Connect real Socket.IO multiplayer server
  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 900,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setSocketId(socket.id || '');
      engineRef.current?.setLocalPlayerId(socket.id || '');
      // Auto-reclaim room slot after transient disconnect
      if (roomRef.current?.code) {
        socket.emit('room:join', {
          code: roomRef.current.code,
          name: loadPlayerName(),
          sessionId,
          customization: loadCustomization(),
        });
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState: RoomStatePayload) => {
      setRoom(nextState);
      setErrorMsg(null);
      engineRef.current?.loadMap(nextState.map, nextState.mode);

      if (nextState.phase === 'lobby') {
        setSnapshot(null);
        setModal(null);
        engineRef.current?.setViewMode('menu');
      } else if (nextState.phase === 'countdown' || nextState.phase === 'playing') {
        setModal(null);
        engineRef.current?.setViewMode('game');
      } else if (nextState.phase === 'results' && nextState.results) {
        const key = `${nextState.code}_${nextState.results.duration.toFixed(2)}_${nextState.results.winnerId}`;
        if (rewardedResultsRef.current !== key) {
          rewardedResultsRef.current = key;
          const myEntry = nextState.results.entries.find(
            (e) => e.playerId === socketIdRef.current,
          );
          if (myEntry) {
            setProgress((prev) => {
              const updated: PlayerProgress = {
                coins: prev.coins + myEntry.coinsEarned,
                wins: prev.wins + (myEntry.rank === 1 ? 1 : 0),
                matches: prev.matches + 1,
                unlockedItems: prev.unlockedItems,
              };
              saveProgress(updated);
              return updated;
            });
          }
        }
      }
    });

    socket.on('game:snapshot', (snap: GameSnapshotPayload) => {
      setSnapshot(snap);
      engineRef.current?.onSnapshot(snap);
    });

    socket.on('game:event', (evt: GameEventPayload) => {
      engineRef.current?.onEvent(evt);
      if (evt.message && ['disaster-warning', 'eliminate', 'finish', 'trap-activate'].includes(evt.type)) {
        showToast(evt.message);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [sessionId, showToast]);

  // Keep engine viewMode & map synced when browsing menus
  useEffect(() => {
    if (!engineRef.current) return;
    if (room && (room.phase === 'playing' || room.phase === 'countdown' || room.phase === 'results')) {
      return;
    }
    if (modal === 'customize') {
      engineRef.current.setViewMode('customize', customization);
    } else {
      engineRef.current.setViewMode('menu');
      engineRef.current.loadMap(selectedMap, selectedMode);
    }
  }, [modal, customization, selectedMap, selectedMode, room]);

  // Keyboard & mouse camera input handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Escape') {
        if (roomRef.current && (roomRef.current.phase === 'playing' || roomRef.current.phase === 'countdown')) {
          setModal((m) => (m === 'pause' ? null : 'pause'));
        } else {
          setModal(null);
        }
        return;
      }

      if (e.code === 'KeyQ' && roomRef.current?.phase === 'playing') {
        setEmoteOpen((o) => !o);
        return;
      }

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (roomRef.current?.phase === 'playing' || roomRef.current?.phase === 'countdown') {
          e.preventDefault();
        }
      }
      heldKeysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      mobileBtnsRef.current = { jump: false, grab: false, run: false, action: false };
      mobileVecRef.current = { x: 0, z: 0 };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Mouse drag & touch swipe camera orbit on gameplay canvas
  useEffect(() => {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      const activePhase = roomRef.current?.phase;
      if (activePhase !== 'playing' && activePhase !== 'countdown') return;
      if ((e.target as HTMLElement)?.closest('button, input, [data-ui="true"]')) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const sens = settingsRef.current.cameraSensitivity;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      cameraYawRef.current -= dx * 0.0055 * sens;
      const signY = settingsRef.current.invertY ? -1 : 1;
      cameraPitchRef.current = Math.max(
        0.18,
        Math.min(1.05, cameraPitchRef.current + dy * 0.004 * sens * signY),
      );
      engineRef.current?.setCameraAngles(cameraYawRef.current, cameraPitchRef.current);
    };

    const onPointerUp = () => {
      dragging = false;
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  // 30Hz input emitter to server during active matches
  useEffect(() => {
    const timer = window.setInterval(() => {
      const r = roomRef.current;
      const sock = socketRef.current;
      if (!sock || !r || (r.phase !== 'playing' && r.phase !== 'countdown')) return;

      const keys = heldKeysRef.current;
      let mx = mobileVecRef.current.x;
      let mz = mobileVecRef.current.z;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;

      const input: PlayerInputState = {
        seq: ++inputSeqRef.current,
        moveX: Math.max(-1, Math.min(1, mx)),
        moveZ: Math.max(-1, Math.min(1, mz)),
        yaw: cameraYawRef.current,
        jump: keys.has('Space') || mobileBtnsRef.current.jump,
        run: keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileBtnsRef.current.run,
        grab: keys.has('KeyF') || mobileBtnsRef.current.grab,
        action: keys.has('KeyE') || mobileBtnsRef.current.action,
        emote: pendingEmoteRef.current,
      };
      pendingEmoteRef.current = null;
      sock.emit('player:input', input);
    }, 33);
    return () => window.clearInterval(timer);
  }, []);

  // Actions
  const handleCreateRoom = () => {
    soundManager.click();
    const sock = socketRef.current;
    if (!sock || !connected) {
      setErrorMsg('Connecting to multiplayer server... try again in a second.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    sock.emit(
      'room:create',
      { name: playerName, sessionId, customization, map: selectedMap, mode: selectedMode },
      (res: { ok: boolean; error?: string; state?: RoomStatePayload }) => {
        setBusy(false);
        if (!res.ok) {
          setErrorMsg(res.error || 'Could not create room.');
          return;
        }
        if (res.state) setRoom(res.state);
        setModal(null);
      },
    );
  };

  const handleJoinRoom = () => {
    soundManager.click();
    const sock = socketRef.current;
    if (!sock || !connected) {
      setErrorMsg('Connecting to server...');
      return;
    }
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setErrorMsg('Enter the 6-character room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    sock.emit(
      'room:join',
      { code: clean, name: playerName, sessionId, customization },
      (res: { ok: boolean; error?: string; state?: RoomStatePayload }) => {
        setBusy(false);
        if (!res.ok) {
          setErrorMsg(res.error || 'Could not join room.');
          return;
        }
        if (res.state) setRoom(res.state);
        setModal(null);
      },
    );
  };

  const handleQuickMatch = () => {
    soundManager.click();
    const sock = socketRef.current;
    if (!sock || !connected) {
      setErrorMsg('Connecting to multiplayer server...');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    sock.emit(
      'room:quick-match',
      { name: playerName, sessionId, customization, map: selectedMap, mode: selectedMode },
      (res: { ok: boolean; error?: string; state?: RoomStatePayload }) => {
        setBusy(false);
        if (!res.ok) {
          setErrorMsg(res.error || 'Quick match failed.');
          return;
        }
        if (res.state) setRoom(res.state);
        setModal(null);
      },
    );
  };

  const handleLeaveRoom = () => {
    soundManager.click();
    socketRef.current?.emit('room:leave');
    setRoom(null);
    setSnapshot(null);
    setModal(null);
    setErrorMsg(null);
    soundManager.startMusic('menu');
    engineRef.current?.setViewMode('menu');
  };

  const handleStartMatch = (practice: boolean) => {
    soundManager.click();
    socketRef.current?.emit(
      'room:start',
      { practice },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setErrorMsg(res.error || 'Cannot start match.');
      },
    );
  };

  const handleCustomizationChange = (next: CharacterCustomization) => {
    setCustomization(next);
    saveCustomization(next);
    engineRef.current?.updatePreviewCharacter(next);
    if (roomRef.current) {
      socketRef.current?.emit('room:customize', { customization: next, name: playerName });
    }
  };

  const handleNameChange = (name: string) => {
    setPlayerName(name);
    savePlayerName(name);
    if (roomRef.current) {
      socketRef.current?.emit('room:customize', { customization, name });
    }
  };

  const handleUnlock = (itemKey: string, cost: number) => {
    setProgress((prev) => {
      if (prev.unlockedItems.includes(itemKey) || prev.coins < cost) return prev;
      const updated: PlayerProgress = {
        ...prev,
        coins: prev.coins - cost,
        unlockedItems: [...prev.unlockedItems, itemKey],
      };
      saveProgress(updated);
      return updated;
    });
    soundManager.score();
  };

  const inActiveMatch = room && (room.phase === 'playing' || room.phase === 'countdown');
  const activeMapMeta = MAPS[selectedMap];
  const activeModeMeta = GAME_MODES.find((m) => m.id === selectedMode);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#121629] text-white">
      {/* Isolated Full-Viewport 3D WebGL Canvas */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Landscape hint for narrow portrait phones */}
      <div className="portrait-tip hidden fixed inset-x-3 top-3 z-50 items-center justify-center gap-2 rounded-2xl border-2 border-slate-950 bg-[#FFD13B] px-4 py-2 text-xs font-bold text-slate-950 party-card">
        <Smartphone className="h-4 w-4" />
        <span>Rotate your phone to landscape for the best 3D gameplay!</span>
      </div>

      {/* MAIN MENU (Only when not in a room & no modal covers it) */}
      {!room && modal !== 'customize' && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
          {/* Top-left compact coin/player bar + top-right audio */}
          <div className="flex items-start justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 border-slate-950 bg-[#13192D]/90 px-4 py-2 party-card">
              <div
                className="h-8 w-8 rounded-lg border-2 border-slate-950 flex items-center justify-center font-display text-sm font-bold text-slate-950"
                style={{ backgroundColor: customization.shirtColor }}
              >
                {playerName.slice(0, 1).toUpperCase()}
              </div>
              <span className="font-display text-sm font-bold text-white max-w-[130px] truncate">{playerName}</span>
              <span className="text-slate-500">·</span>
              <span className="flex items-center gap-1 font-mono text-sm font-bold tabular-nums text-[#FFD13B]">
                <Coins className="h-4 w-4" /> {progress.coins}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                setSettings((s) => ({ ...s, muted: !s.muted }));
              }}
              className="pointer-events-auto party-btn flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-slate-950 bg-[#13192D]/90 text-white"
              title="Toggle sound"
            >
              {settings.muted ? <VolumeX className="h-5 w-5 text-[#FF5A5F]" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          {/* Center-top bespoke SVG Title Lockup */}
          <div className="flex flex-col items-center -mt-4 sm:-mt-8">
            <TitleLockup />
            <div className="mt-1 rounded-xl bg-[#13192D]/80 px-3.5 py-1 text-xs font-bold text-slate-200">
              {activeMapMeta.name} · {activeModeMeta?.shortName} · Real 2–4 Player Online
            </div>
          </div>

          {/* Bottom Menu Action Dock — unobstructed view of dancing squad in center! */}
          <div className="pointer-events-auto mx-auto w-full max-w-4xl flex flex-col items-center gap-2.5">
            {errorMsg && !modal && (
              <div className="rounded-xl border-2 border-slate-950 bg-[#FF5A5F] px-4 py-1.5 text-xs font-bold text-white">
                {errorMsg}
              </div>
            )}

            {/* Primary Online Play Row */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundManager.click();
                  setModal('play-hub');
                }}
                className="party-btn flex items-center gap-2 rounded-2xl border-[3px] border-slate-950 bg-[#FFD13B] px-6 py-3 font-display text-lg font-bold text-slate-950 whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-slate-950" /> Play Online
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateRoom}
                className="party-btn flex items-center gap-1.5 rounded-2xl border-[3px] border-slate-950 bg-[#2EC4B6] px-5 py-3 font-display text-base font-bold text-slate-950 whitespace-nowrap"
              >
                <Plus className="h-5 w-5 stroke-[2.5]" /> Create Room
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.click();
                  setErrorMsg(null);
                  setModal('join');
                }}
                className="party-btn flex items-center gap-1.5 rounded-2xl border-[3px] border-slate-950 bg-[#38BDF8] px-5 py-3 font-display text-base font-bold text-slate-950 whitespace-nowrap"
              >
                <KeyRound className="h-4 w-4 stroke-[2.5]" /> Join Room
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleQuickMatch}
                className="party-btn flex items-center gap-1.5 rounded-2xl border-[3px] border-slate-950 bg-[#FF5A5F] px-5 py-3 font-display text-base font-bold text-white whitespace-nowrap"
              >
                <Zap className="h-4 w-4 fill-white" /> Quick Match
              </button>
            </div>

            {/* Secondary Utility Row */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundManager.click();
                  setModal('customize');
                }}
                className="party-btn flex items-center gap-1.5 rounded-xl border-2 border-slate-950 bg-[#13192D] px-4 py-2 text-xs sm:text-sm font-bold text-white whitespace-nowrap"
              >
                <Shirt className="h-4 w-4 text-[#FF70A6]" /> Character
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.click();
                  setModal('maps');
                }}
                className="party-btn flex items-center gap-1.5 rounded-xl border-2 border-slate-950 bg-[#13192D] px-4 py-2 text-xs sm:text-sm font-bold text-white whitespace-nowrap"
              >
                <MapIcon className="h-4 w-4 text-[#2EC4B6]" /> Map Selection
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.click();
                  setModal('settings');
                }}
                className="party-btn flex items-center gap-1.5 rounded-xl border-2 border-slate-950 bg-[#13192D] px-4 py-2 text-xs sm:text-sm font-bold text-white whitespace-nowrap"
              >
                <Settings className="h-4 w-4 text-[#FFD13B]" /> Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.click();
                  setModal('how-to-play');
                }}
                className="party-btn flex items-center gap-1.5 rounded-xl border-2 border-slate-950 bg-[#13192D] px-4 py-2 text-xs sm:text-sm font-bold text-white whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4 text-[#A78BFA]" /> How to Play
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PLAY ONLINE HUB MODAL */}
      {modal === 'play-hub' && !room && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/72 p-4">
          <div className="animate-pop-in w-full max-w-md rounded-3xl border-[3px] border-slate-950 bg-[#13192D] p-6 party-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Play Online</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Play live with 2–4 real friends using private 6-character room codes or jump into an open squad lobby.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleQuickMatch}
                className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#FF5A5F] py-3 font-display text-lg font-bold text-white"
              >
                Quick Match
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateRoom}
                className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#2EC4B6] py-3 font-display text-lg font-bold text-slate-950"
              >
                Create Private Room
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setModal('join');
                }}
                className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#FFD13B] py-3 font-display text-lg font-bold text-slate-950"
              >
                Join with Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* JOIN ROOM MODAL */}
      {modal === 'join' && !room && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090D1E]/72 p-4">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border-[3px] border-slate-950 bg-[#13192D] p-6 party-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Join Room</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ABC123"
              className="w-full rounded-2xl border-2 border-slate-700 bg-slate-950 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#FFD13B] outline-none focus:border-[#FFD13B]"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleJoinRoom();
              }}
            />
            {errorMsg && <div className="text-xs font-bold text-[#FF8FA3] text-center">{errorMsg}</div>}
            <button
              type="button"
              disabled={busy}
              onClick={handleJoinRoom}
              className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#2EC4B6] py-3 font-display text-lg font-bold text-slate-950"
            >
              Join Squad
            </button>
          </div>
        </div>
      )}

      {/* CHARACTER CUSTOMIZATION */}
      {modal === 'customize' && (
        <CustomizationModal
          customization={customization}
          progress={progress}
          playerName={playerName}
          onNameChange={handleNameChange}
          onChange={handleCustomizationChange}
          onUnlock={handleUnlock}
          onRotate={(d) => engineRef.current?.rotatePreview(d)}
          onClose={() => setModal(null)}
        />
      )}

      {/* MAP & MODE SELECTION */}
      {modal === 'maps' && (
        <MapAndModeModal
          selectedMap={selectedMap}
          selectedMode={selectedMode}
          onSelectMap={(m) => {
            soundManager.click();
            setSelectedMap(m);
          }}
          onSelectMode={(m) => {
            soundManager.click();
            setSelectedMode(m);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {/* SETTINGS */}
      {modal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onEditMobileLayout={() => setMobileEditMode(true)}
          onClose={() => setModal(null)}
        />
      )}

      {/* HOW TO PLAY */}
      {modal === 'how-to-play' && <HowToPlayModal onClose={() => setModal(null)} />}

      {/* LOBBY OVERLAY */}
      {room && room.phase === 'lobby' && (
        <LobbyOverlay
          room={room}
          localPlayerId={socketId}
          errorMsg={errorMsg}
          onToggleReady={() => {
            const me = room.players.find((p) => p.id === socketId);
            socketRef.current?.emit('room:ready', !me?.ready);
          }}
          onStartMatch={handleStartMatch}
          onChangeConfig={(map, mode) => {
            setSelectedMap(map);
            setSelectedMode(mode);
            socketRef.current?.emit('room:config', { map, mode });
          }}
          onLeave={handleLeaveRoom}
        />
      )}

      {/* IN-GAME HUD & MOBILE CONTROLS */}
      {inActiveMatch && (
        <>
          <GameHUD
            snapshot={snapshot}
            mode={room.mode}
            matchDuration={room.matchDuration}
            localPlayerId={socketId}
            settings={settings}
            emoteOpen={emoteOpen}
            toastMessage={toastMsg}
            onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
            onOpenPause={() => setModal('pause')}
            onTriggerEmote={(em) => {
              pendingEmoteRef.current = em;
            }}
            onCloseEmote={() => setEmoteOpen(false)}
            onTriggerBetray={() => socketRef.current?.emit('player:betray')}
            onUseItemClick={() => {
              mobileBtnsRef.current.action = true;
              window.setTimeout(() => {
                mobileBtnsRef.current.action = false;
              }, 120);
            }}
          />
          {(isTouch || mobileEditMode) && (
            <MobileControls
              settings={settings}
              editMode={mobileEditMode}
              onMoveVector={(x, z) => {
                mobileVecRef.current = { x, z };
              }}
              onButtonState={(k, pressed) => {
                mobileBtnsRef.current[k] = pressed;
              }}
              onToggleEmote={() => setEmoteOpen((o) => !o)}
              onUpdateLayout={(layout) => setSettings((s) => ({ ...s, mobileLayout: layout }))}
              onExitEdit={() => setMobileEditMode(false)}
            />
          )}
        </>
      )}

      {/* Mobile Edit Mode outside active match */}
      {!inActiveMatch && mobileEditMode && (
        <MobileControls
          settings={settings}
          editMode={true}
          onMoveVector={() => {}}
          onButtonState={() => {}}
          onToggleEmote={() => {}}
          onUpdateLayout={(layout) => setSettings((s) => ({ ...s, mobileLayout: layout }))}
          onExitEdit={() => setMobileEditMode(false)}
        />
      )}

      {/* PAUSE MODAL */}
      {modal === 'pause' && inActiveMatch && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090D1E]/72 p-4">
          <div className="animate-pop-in w-full max-w-xs rounded-3xl border-[3px] border-slate-950 bg-[#13192D] p-6 text-center party-card space-y-3">
            <div className="flex items-center justify-center gap-2 font-display text-2xl font-bold mb-1">
              <Pause className="h-6 w-6 text-[#FFD13B]" /> Paused
            </div>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#2EC4B6] py-3 font-display text-lg font-bold text-slate-950"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => setModal('settings')}
              className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-slate-800 py-2.5 font-display text-base font-bold text-white"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="party-btn w-full rounded-2xl border-2 border-slate-950 bg-[#FF5A5F] py-2.5 font-display text-base font-bold text-white"
            >
              Leave Match
            </button>
          </div>
        </div>
      )}

      {/* MATCH RESULTS OVERLAY */}
      {room && room.phase === 'results' && room.results && (
        <ResultsOverlay
          results={room.results}
          localPlayerId={socketId}
          isHost={room.hostId === socketId}
          onPlayAgain={() => handleStartMatch(room.isPractice)}
          onReturnLobby={() => socketRef.current?.emit('room:lobby')}
          onMainMenu={handleLeaveRoom}
        />
      )}
    </div>
  );
}
