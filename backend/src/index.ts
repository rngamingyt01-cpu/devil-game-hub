import { randomBytes } from 'node:crypto';
// Note: Workers use Web Crypto, adjust below
export interface Env {
  DB: D1Database;
  FIREBASE_PROJECT_ID: string;
}

const corsHeaders = (origin: string) => ({
  'Access-Control-Allow-Origin': origin || '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
});

async function verifyFirebaseToken(token: string, projectId: string): Promise<{ uid: string; email?: string } | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (payload.aud !== projectId) return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
    if (typeof payload.sub !== 'string') return null;
    return { uid: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

function genCustomUid(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let out = 'DGH';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('origin') || '*';
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    const url = new URL(request.url);
    const headers = { 'content-type': 'application/json', ...corsHeaders(origin) };
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true }), { headers });
    }
    const auth = request.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return new Response('Unauthorized', { status: 401, headers: corsHeaders(origin) });
    const user = await verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
    if (!user) return new Response('Unauthorized', { status: 401, headers: corsHeaders(origin) });

    if (url.pathname === '/me') {
      await env.DB.prepare('INSERT OR IGNORE INTO users (uid, email, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .bind(user.uid, user.email ?? null, Date.now(), Date.now()).run();
      return new Response(JSON.stringify({ uid: user.uid, email: user.email }), { headers });
    }

    if (url.pathname === '/sync' && request.method === 'POST') {
      let body: any = {};
      try { body = await request.json(); } catch {}
      const displayName = body.displayName ?? null;
      const photoUrl = body.photoUrl ?? null;
      // Ensure user row
      const existing = await env.DB.prepare('SELECT custom_uid FROM users WHERE uid = ?').bind(user.uid).first<{ custom_uid: string | null }>();
      let customUid = existing?.custom_uid;
      if (!customUid) {
        customUid = genCustomUid();
        await env.DB.prepare('INSERT INTO users (uid, email, display_name, photo_url, custom_uid, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(user.uid, user.email ?? null, displayName, photoUrl, customUid, Date.now(), Date.now()).run();
      } else {
        await env.DB.prepare('UPDATE users SET email=?, display_name=?, photo_url=?, updated_at=? WHERE uid=?')
          .bind(user.email ?? null, displayName, photoUrl, Date.now(), user.uid).run();
      }
      await env.DB.prepare('INSERT OR IGNORE INTO profiles (uid) VALUES (?)').bind(user.uid).run();
      return new Response(JSON.stringify({ uid: user.uid, email: user.email, customUid }), { headers });
    }

    return new Response('Not found', { status: 404, headers: corsHeaders(origin) });
  },
};
