import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';
import RAPIER from '@dimforge/rapier3d-compat';
import { GameRoom, sanitizeCustomization, sanitizeName } from './server/gameRoom.ts';
import { GAME_MODES } from './src/shared/constants.ts';
import { MAPS } from './src/shared/maps.ts';
import type { CharacterCustomization, GameModeId, MapId, PlayerInputState } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `SQ${Math.floor(1000 + Math.random() * 8999)}`;
}

function isValidRoomCode(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Z0-9]{4,8}$/.test(raw.toUpperCase());
}

async function main() {
  // Initialize Rapier WASM once for all rooms
  await RAPIER.init();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: true,
      credentials: false,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  const rooms = new Map<string, GameRoom>();
  const socketToRoom = new Map<string, string>();

  const roomCallbacks = {
    onState: (code: string, state: ReturnType<GameRoom['getRoomState']>) => {
      io.to(code).emit('room:state', state);
    },
    onSnapshot: (code: string, snap: ReturnType<GameRoom['buildSnapshot']>) => {
      io.to(code).volatile.emit('game:snapshot', snap);
    },
    onEvent: (code: string, evt: unknown) => {
      io.to(code).emit('game:event', evt);
    },
    onEmpty: (code: string) => {
      rooms.delete(code);
    },
  };

  function leaveCurrentRoom(socketId: string): void {
    const prevCode = socketToRoom.get(socketId);
    if (!prevCode) return;
    socketToRoom.delete(socketId);
    const room = rooms.get(prevCode);
    if (room) {
      room.leaveRoom(socketId);
    }
  }

  function validMap(raw: unknown): MapId {
    return typeof raw === 'string' && raw in MAPS ? (raw as MapId) : 'crazy-park';
  }

  function validMode(raw: unknown): GameModeId {
    return typeof raw === 'string' && GAME_MODES.some((m) => m.id === raw)
      ? (raw as GameModeId)
      : 'last-standing';
  }

  // Lightweight health & live room count endpoint
  app.get('/api/health', (_req, res) => {
    let players = 0;
    for (const r of rooms.values()) players += r.playerCount;
    res.json({ ok: true, rooms: rooms.size, players });
  });

  io.on('connection', (socket) => {
    let lastInputAt = 0;

    socket.on(
      'room:create',
      (
        payload: {
          name?: string;
          sessionId?: string;
          customization?: CharacterCustomization;
          map?: MapId;
          mode?: GameModeId;
        },
        ack?: (res: { ok: boolean; code?: string; error?: string; state?: unknown }) => void,
      ) => {
        try {
          leaveCurrentRoom(socket.id);
          const existingCodes = new Set(rooms.keys());
          const code = generateRoomCode(existingCodes);
          const map = validMap(payload?.map);
          const mode = validMode(payload?.mode);
          const sessionId =
            typeof payload?.sessionId === 'string' && payload.sessionId.length >= 4
              ? payload.sessionId.slice(0, 48)
              : socket.id;

          const room = new GameRoom(code, map, mode, roomCallbacks);
          rooms.set(code, room);
          socket.join(code);
          socketToRoom.set(socket.id, code);
          const result = room.addOrReconnectPlayer(
            socket.id,
            sessionId,
            sanitizeName(payload?.name),
            sanitizeCustomization(payload?.customization),
          );
          if (!result.ok) {
            ack?.({ ok: false, error: result.error });
            return;
          }
          ack?.({ ok: true, code, state: room.getRoomState() });
        } catch (err) {
          console.error('room:create error', err);
          ack?.({ ok: false, error: 'Failed to create room.' });
        }
      },
    );

    socket.on(
      'room:join',
      (
        payload: {
          code?: string;
          name?: string;
          sessionId?: string;
          customization?: CharacterCustomization;
        },
        ack?: (res: { ok: boolean; code?: string; error?: string; state?: unknown }) => void,
      ) => {
        try {
          const rawCode = typeof payload?.code === 'string' ? payload.code.trim().toUpperCase() : '';
          if (!isValidRoomCode(rawCode)) {
            ack?.({ ok: false, error: 'Please enter a valid 6-character room code.' });
            return;
          }
          const room = rooms.get(rawCode);
          if (!room) {
            ack?.({ ok: false, error: `Room "${rawCode}" was not found.` });
            return;
          }
          const prevCode = socketToRoom.get(socket.id);
          if (prevCode && prevCode !== rawCode) {
            leaveCurrentRoom(socket.id);
          }
          const sessionId =
            typeof payload?.sessionId === 'string' && payload.sessionId.length >= 4
              ? payload.sessionId.slice(0, 48)
              : socket.id;

          const result = room.addOrReconnectPlayer(
            socket.id,
            sessionId,
            sanitizeName(payload?.name),
            sanitizeCustomization(payload?.customization),
          );
          if (!result.ok) {
            ack?.({ ok: false, error: result.error });
            return;
          }
          socket.join(rawCode);
          socketToRoom.set(socket.id, rawCode);
          ack?.({ ok: true, code: rawCode, state: room.getRoomState() });
          if (room.phase === 'playing' || room.phase === 'countdown') {
            socket.emit('game:snapshot', room.buildSnapshot());
          }
        } catch (err) {
          console.error('room:join error', err);
          ack?.({ ok: false, error: 'Failed to join room.' });
        }
      },
    );

    socket.on(
      'room:quick-match',
      (
        payload: {
          name?: string;
          sessionId?: string;
          customization?: CharacterCustomization;
          map?: MapId;
          mode?: GameModeId;
        },
        ack?: (res: { ok: boolean; code?: string; error?: string; state?: unknown }) => void,
      ) => {
        try {
          leaveCurrentRoom(socket.id);
          const sessionId =
            typeof payload?.sessionId === 'string' && payload.sessionId.length >= 4
              ? payload.sessionId.slice(0, 48)
              : socket.id;

          // Find an open waiting room first (real players only!)
          let target: GameRoom | undefined;
          for (const r of rooms.values()) {
            if (r.hasOpenSlot()) {
              target = r;
              break;
            }
          }
          if (!target) {
            const code = generateRoomCode(new Set(rooms.keys()));
            target = new GameRoom(code, validMap(payload?.map), validMode(payload?.mode), roomCallbacks);
            rooms.set(code, target);
          }
          const result = target.addOrReconnectPlayer(
            socket.id,
            sessionId,
            sanitizeName(payload?.name),
            sanitizeCustomization(payload?.customization),
          );
          if (!result.ok) {
            ack?.({ ok: false, error: result.error });
            return;
          }
          socket.join(target.code);
          socketToRoom.set(socket.id, target.code);
          ack?.({ ok: true, code: target.code, state: target.getRoomState() });
        } catch (err) {
          console.error('room:quick-match error', err);
          ack?.({ ok: false, error: 'Quick match failed.' });
        }
      },
    );

    socket.on('room:leave', () => {
      const code = socketToRoom.get(socket.id);
      if (code) {
        socket.leave(code);
        leaveCurrentRoom(socket.id);
      }
    });

    socket.on('room:ready', (ready: boolean) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? rooms.get(code) : undefined;
      room?.setReady(socket.id, Boolean(ready));
    });

    socket.on('room:config', (payload: { map?: MapId; mode?: GameModeId }) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? rooms.get(code) : undefined;
      if (!room) return;
      room.setConfig(
        socket.id,
        payload?.map && payload.map in MAPS ? payload.map : undefined,
        payload?.mode && GAME_MODES.some((m) => m.id === payload.mode) ? payload.mode : undefined,
      );
    });

    socket.on(
      'room:customize',
      (payload: { customization?: CharacterCustomization; name?: string }) => {
        const code = socketToRoom.get(socket.id);
        const room = code ? rooms.get(code) : undefined;
        if (!room) return;
        room.updateCustomization(socket.id, sanitizeCustomization(payload?.customization), payload?.name);
      },
    );

    socket.on(
      'room:start',
      (payload: { practice?: boolean } | undefined, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const code = socketToRoom.get(socket.id);
        const room = code ? rooms.get(code) : undefined;
        if (!room) {
          ack?.({ ok: false, error: 'Not in a room.' });
          return;
        }
        const res = room.startMatch(socket.id, Boolean(payload?.practice));
        ack?.(res);
      },
    );

    socket.on('room:lobby', () => {
      const code = socketToRoom.get(socket.id);
      const room = code ? rooms.get(code) : undefined;
      room?.returnToLobby(socket.id);
    });

    socket.on('player:input', (input: Partial<PlayerInputState>) => {
      const now = Date.now();
      if (now - lastInputAt < 12) return; // gentle 80Hz max guard
      lastInputAt = now;
      const code = socketToRoom.get(socket.id);
      const room = code ? rooms.get(code) : undefined;
      room?.handleInput(socket.id, input);
    });

    socket.on('player:betray', () => {
      const code = socketToRoom.get(socket.id);
      const room = code ? rooms.get(code) : undefined;
      room?.triggerBetrayalTrap(socket.id);
    });

    socket.on('disconnect', () => {
      const code = socketToRoom.get(socket.id);
      if (code) {
        socketToRoom.delete(socket.id);
        const room = rooms.get(code);
        room?.handleDisconnect(socket.id);
      }
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`IDIOT SQUAD server listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
