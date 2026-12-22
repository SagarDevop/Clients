import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Client } from '../models/Client.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.js';

let wss = null;
let heartbeatInterval = null;

function parseCookies(cookieHeader = '') {
  const map = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    map[key] = val;
  }
  return map;
}

async function authenticateSocketRequest(req) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const queryToken = url.searchParams.get('token');
  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[AUTH_COOKIE_NAME] || queryToken;

  if (!token) return null;

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    return null;
  }

  const user = await User.findById(decoded.sub).lean();
  if (!user || !user.isActive) return null;

  let clientId = null;
  if (user.role === 'client') {
    const client = await Client.findOne({ userId: user._id }).lean();
    if (!client || client.status !== 'active') return null;
    clientId = client._id.toString();
  }

  return {
    userId: user._id.toString(),
    role: user.role,
    clientId,
  };
}

export function initWebSocketServer(httpServer) {
  if (wss) return wss;

  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const authUser = await authenticateSocketRequest(req);
    if (!authUser) {
      ws.close(1008, 'Unauthorized');
      return;
    }

    ws.auth = authUser;
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg?.type === 'ping') {
          ws.send(JSON.stringify({ event: 'pong', timestamp: Date.now() }));
        }
      } catch {
        // Ignore malformed client messages
      }
    });

    ws.send(
      JSON.stringify({
        event: 'ws:connected',
        data: { role: authUser.role, clientId: authUser.clientId },
        timestamp: Date.now(),
      })
    );
  });

  heartbeatInterval = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 30000);

  wss.on('close', () => {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  });

  return wss;
}

export function closeWebSocketServer() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
  if (wss) {
    wss.close();
    wss = null;
  }
}

export function broadcastPortalEvent({ clientId, event, adminPayload, clientPayload = null }) {
  if (!wss) return;
  const targetClientId = clientId ? clientId.toString() : null;
  const timestamp = Date.now();

  for (const socket of wss.clients) {
    if (socket.readyState !== 1 || !socket.auth) continue;

    if (socket.auth.role === 'admin') {
      socket.send(JSON.stringify({ event, data: adminPayload, timestamp }));
    } else if (
      socket.auth.role === 'client' &&
      targetClientId &&
      socket.auth.clientId === targetClientId &&
      clientPayload !== null
    ) {
      socket.send(JSON.stringify({ event, data: clientPayload, timestamp }));
    }
  }
}
