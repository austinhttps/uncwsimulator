import { DurableObject } from 'cloudflare:workers';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const DEFAULT_ROCK = { color: '#006666', text: 'GO SEAHAWKS!', updatedAt: 0 };
const BANNED_WORDS = ['fuck', 'shit', 'bitch', 'cunt', 'nigger', 'faggot', 'retard', 'whore', 'slut'];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

function sanitizeText(raw, maxLen) {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, maxLen);
}

function hasProfanity(text) {
  const lower = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  return BANNED_WORDS.some(w => lower.includes(w));
}

export class CampusRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.peers = new Map();
    this.cooldowns = new Map();
  }

  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    const url = new URL(request.url);

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected WebSocket', { status: 426, headers: CORS });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const id = crypto.randomUUID().slice(0, 8);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ id });

      const rock = (await this.ctx.storage.get('rock')) || DEFAULT_ROCK;
      const peersList = [];
      for (const [pid, pdata] of this.peers) {
        if (pid !== id) peersList.push({ id: pid, ...pdata });
      }
      server.send(JSON.stringify({ type: 'init', id, rock, peers: peersList }));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === '/api/rock' && request.method === 'GET') {
      const rock = (await this.ctx.storage.get('rock')) || DEFAULT_ROCK;
      return json(rock);
    }

    if (url.pathname === '/api/rock' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }

      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const now = Date.now();
      const last = this.cooldowns.get(ip) || 0;
      if (now - last < 15_000) {
        const wait = Math.ceil((15_000 - (now - last)) / 1000);
        return json({ error: `Please wait ${wait}s before repainting.` }, 429);
      }

      const color = typeof body?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color.trim())
        ? body.color.trim().toLowerCase()
        : null;
      if (!color) return json({ error: 'Invalid hex color' }, 400);

      const text = sanitizeText(body?.text, 24);
      if (hasProfanity(text)) {
        return json({ error: 'Keep the Spirit Rock clean!' }, 400);
      }

      const rock = { color, text, updatedAt: now };
      await this.ctx.storage.put('rock', rock);
      this.cooldowns.set(ip, now);
      this.broadcast({ type: 'rock', rock });
      return json({ ok: true, rock });
    }

    if (url.pathname === '/api/leaderboard' && request.method === 'GET') {
      const leaderboard = ((await this.ctx.storage.get('leaderboard')) || []).slice(0, 10);
      return json({ leaderboard });
    }

    if (url.pathname === '/api/leaderboard' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
      const name = sanitizeText(body?.name, 16) || 'Seahawk';
      if (hasProfanity(name)) return json({ error: 'Keep names clean!' }, 400);
      const ms = Math.round(Number(body?.ms));
      if (!Number.isFinite(ms) || ms < 15_000 || ms > 180_000) {
        return json({ error: 'Invalid time' }, 400);
      }

      const list = (await this.ctx.storage.get('leaderboard')) || [];
      list.push({ name, ms, date: Date.now() });
      list.sort((a, b) => a.ms - b.ms);
      const trimmed = list.slice(0, 15);
      await this.ctx.storage.put('leaderboard', trimmed);
      return json({ ok: true, leaderboard: trimmed.slice(0, 10) });
    }

    return json({ error: 'Not found' }, 404);
  }

  broadcast(msg, excludeId = null) {
    const payload = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (excludeId && att?.id === excludeId) continue;
      try { ws.send(payload); } catch {}
    }
  }

  async webSocketMessage(ws, message) {
    const att = ws.deserializeAttachment();
    const id = att?.id;
    if (!id) return;
    let data;
    try { data = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)); } catch { return; }
    if (data?.type === 'state' && Number.isFinite(data.x) && Number.isFinite(data.z)) {
      const peer = {
        x: Math.round(data.x * 100) / 100,
        y: Math.round((data.y || 0) * 100) / 100,
        z: Math.round(data.z * 100) / 100,
        yaw: Math.round((data.yaw || 0) * 1000) / 1000,
        riding: Boolean(data.riding),
        lean: Math.round((data.lean || 0) * 100) / 100,
        phase: Math.round((data.phase || 0) * 100) / 100,
        appearance: data.appearance || null,
        ts: Date.now(),
      };
      this.peers.set(id, peer);
      this.broadcast({ type: 'state', id, ...peer }, id);
    }
  }

  async webSocketClose(ws) {
    const id = ws.deserializeAttachment()?.id;
    if (id) {
      this.peers.delete(id);
      this.broadcast({ type: 'leave', id }, id);
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    const stub = env.CAMPUS.get(env.CAMPUS.idFromName('main-campus'));
    return stub.fetch(request);
  },
};
