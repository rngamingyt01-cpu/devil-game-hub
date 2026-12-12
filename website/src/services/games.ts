import type { Game } from '../types';
import { GAME_CATALOG_URL } from '../firebase';
import { nativeCatalogGames } from '../games/registry';

const CACHE_KEY = 'dgh_games_cache_v4';
const OLD_CACHE_KEYS = ['dgh_games_cache_v2','dgh_games_cache_v3'];

const base = import.meta.env.BASE_URL || './';

/** Turn an Android assetPath / file:// URL / relative path into a web URL. */
export function resolveGameUrl(game: Game): string {
  const asset = (game.assetPath || '').trim();
  const url = (game.gameUrl || '').trim();

  const asWebPath = (path: string) => {
    const clean = path
      .replace(/^file:\/\/\/android_asset\//, '')
      .replace(/^\/+/, '')
      .replace(/^games\//, '');
    return `${base}games/${clean}`;
  };

  if (asset && !asset.startsWith('http')) return asWebPath(asset);
  if (url.startsWith('file:///android_asset/')) return asWebPath(url);
  if (url) return url;
  if (asset) return asset;
  return '';
}

export function normalizeGame(raw: Partial<Game>): Game | null {
  if (!raw.id || !raw.title) return null;
  const game: Game = {
    id: String(raw.id),
    title: String(raw.title),
    description: raw.description ?? '',
    category: raw.category ?? 'Arcade',
    thumbnailUrl: raw.thumbnailUrl ?? '',
    gameUrl: raw.gameUrl ?? '',
    assetPath: raw.assetPath ?? '',
    type: raw.type ?? 'html5',
    isFeatured: Boolean(raw.isFeatured),
    isPopular: Boolean(raw.isPopular),
    rating: Number(raw.rating ?? 4.5),
    playsCount: Number(raw.playsCount ?? 0),
    orientation: raw.orientation ?? 'portrait',
    version: Number(raw.version ?? 1),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    categories: Array.isArray(raw.categories) ? raw.categories.map(String) : [],
    accent: raw.accent ? String(raw.accent) : '',
    art: raw.art ? String(raw.art) : '',
    icon: raw.icon ? String(raw.icon) : '',
    native: Boolean(raw.native),
    enabled: raw.enabled !== false,
  };
  return game;
}

export interface CatalogResult {
  games: Game[];
  offlineFallback: boolean;
  error?: string;
}

/**
 * Loads the game catalog from the remote host (VITE_GAME_CATALOG_URL) or the
 * bundled /games.json. Never hardcodes individual game entries, so adding a
 * hosted game only needs a catalog update.
 */
export async function loadGameCatalog(): Promise<CatalogResult> {
  for (const key of OLD_CACHE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }

  const sources = [GAME_CATALOG_URL, `${base}games.json`].filter(Boolean) as string[];
  let lastError: string | undefined;
  const native = nativeCatalogGames();

  for (const source of sources) {
    try {
      const res = await fetch(source, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Catalog request failed (${res.status})`);
      const json = (await res.json()) as { games?: Partial<Game>[] } | Partial<Game>[];
      const rawGames = Array.isArray(json) ? json : json.games ?? [];
      const hosted = rawGames
        .map(normalizeGame)
        .filter((g): g is Game => g !== null && g.enabled !== false)
        .filter((g) => !native.some((n) => n.id === g.id));

      // Native games come first so the bundled, playable builds always win.
      const games = [...native, ...hosted];

      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), games }));
      } catch {
        /* storage may be full or blocked */
      }
      return { games, offlineFallback: false };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as { games: Game[] };
      if (parsed.games?.length) {
        return { games: parsed.games, offlineFallback: true, error: lastError };
      }
    }
  } catch {
    /* ignore */
  }

  if (native.length > 0) {
    return { games: native, offlineFallback: true, error: lastError };
  }
  return { games: [], offlineFallback: true, error: lastError ?? 'Unable to load games.' };
}

export const findGame = (games: Game[], id: string) =>
  games.find((g) => g.id.toLowerCase() === id.toLowerCase());

export const gamePath = (id: string) => `/play/${encodeURIComponent(id)}`;
