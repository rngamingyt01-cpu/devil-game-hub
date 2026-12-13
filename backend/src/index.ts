export interface Env {
  DB: D1Database;
  FIREBASE_PROJECT_ID: string;
}

async function verifyFirebaseToken(token: string, projectId: string): Promise<{ uid: string; email?: string } | null> {
  // Lightweight verification: decode JWT payload and check issuer/audience/expiry.
  // For production, verify signature against Google certs. This is a Phase 1 placeholder.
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json' } });
    }
    if (url.pathname === '/me') {
      const auth = request.headers.get('authorization') || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      if (!token) return new Response('Unauthorized', { status: 401 });
      const user = await verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
      if (!user) return new Response('Unauthorized', { status: 401 });
      // Ensure user row exists
      await env.DB.prepare('INSERT OR IGNORE INTO users (uid, email, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .bind(user.uid, user.email ?? null, Date.now(), Date.now()).run();
      return new Response(JSON.stringify({ uid: user.uid, email: user.email }), { headers: { 'content-type': 'application/json' } });
    }
    return new Response('Not found', { status: 404 });
  },
};
