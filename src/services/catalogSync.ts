import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  DRAMA_STILL_ART,
  HERO_BANNER_ART,
  ROMANCE_STILL_ART,
  THRILLER_STILL_ART,
} from '../data/movies';
import {
  ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';
import { lookupMovieMetadata } from './metadataLookup';
import type {
  MovieGenre,
  PlaybackProgress,
  TagalogMovie,
} from '../types/movie';

export interface CatalogMeta {
  movieCount: number;
  lastSyncAdded: number;
  lastSyncSource: string;
  lastSyncedAt: string | null;
}

export interface SyncResult {
  totalMovies: number;
  addedCount: number;
  updatedCount: number;
  discoveredCount: number;
  sourceLabel: string;
}

const VALID_GENRES = new Set<Exclude<MovieGenre, 'All'>>([
  'Romance',
  'Drama',
  'Comedy',
  'Action',
  'Horror',
]);

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;

function clampString(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function getFallbackArtForGenre(genre: Exclude<MovieGenre, 'All'>): string {
  switch (genre) {
    case 'Romance':
      return ROMANCE_STILL_ART;
    case 'Horror':
      return THRILLER_STILL_ART;
    case 'Drama':
      return DRAMA_STILL_ART;
    default:
      return HERO_BANNER_ART;
  }
}

export function isAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

function toTagalogMovie(docId: string, data: Record<string, unknown>): TagalogMovie | null {
  const youtubeId =
    typeof data.youtubeId === 'string' && YOUTUBE_ID_RE.test(data.youtubeId)
      ? data.youtubeId
      : YOUTUBE_ID_RE.test(docId)
        ? docId
        : null;
  if (!youtubeId) return null;

  const rawGenre = data.genre;
  const genre: Exclude<MovieGenre, 'All'> =
    typeof rawGenre === 'string' &&
    VALID_GENRES.has(rawGenre as Exclude<MovieGenre, 'All'>)
      ? (rawGenre as Exclude<MovieGenre, 'All'>)
      : 'Drama';

  const year =
    typeof data.year === 'number' &&
    Number.isFinite(data.year) &&
    data.year >= 1930 &&
    data.year <= 2030
      ? Math.round(data.year)
      : new Date().getFullYear();

  const runtimeMinutes =
    typeof data.runtimeMinutes === 'number' &&
    Number.isFinite(data.runtimeMinutes) &&
    data.runtimeMinutes > 0
      ? Math.round(data.runtimeMinutes)
      : 100;

  const cast =
    Array.isArray(data.cast) && data.cast.length > 0
      ? data.cast.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : ['Featured Filipino Cast'];

  return {
    id: `yt-${youtubeId}`,
    youtubeId,
    title: clampString(data.title, 'Untitled Tagalog Film', 120),
    year,
    runtimeMinutes,
    genre,
    director: clampString(data.director, 'Independent Release', 120),
    cast: cast.length > 0 ? cast.slice(0, 12) : ['Featured Filipino Cast'],
    channelName: clampString(data.channelName, 'Official Studio', 100),
    channelUrl: clampString(
      data.channelUrl,
      `https://www.youtube.com/watch?v=${youtubeId}`,
      300,
    ),
    synopsis: clampString(data.synopsis, 'Full-length Tagalog feature film.', 1000),
    restored: Boolean(data.restored),
    posterUrl:
      typeof data.posterUrl === 'string' && data.posterUrl.trim()
        ? data.posterUrl.trim().slice(0, 400)
        : undefined,
    backdropUrl:
      typeof data.backdropUrl === 'string' && data.backdropUrl.trim()
        ? data.backdropUrl.trim().slice(0, 400)
        : undefined,
    fallbackArt: getFallbackArtForGenre(genre),
  };
}

function sanitizeMoviePayload(
  raw: {
    youtubeId: string;
    title: string;
    year?: number | null;
    runtimeMinutes?: number | null;
    genre?: string | null;
    director?: string | null;
    cast?: string[] | null;
    channelName?: string | null;
    channelUrl?: string | null;
    synopsis?: string | null;
    restored?: boolean;
    posterUrl?: string | null;
    backdropUrl?: string | null;
  },
  source: string,
): Record<string, unknown> | null {
  const youtubeId = raw.youtubeId.trim();
  if (!YOUTUBE_ID_RE.test(youtubeId)) return null;

  const genre: Exclude<MovieGenre, 'All'> =
    raw.genre && VALID_GENRES.has(raw.genre as Exclude<MovieGenre, 'All'>)
      ? (raw.genre as Exclude<MovieGenre, 'All'>)
      : 'Drama';

  const parsedYear =
    typeof raw.year === 'number' && Number.isFinite(raw.year)
      ? Math.round(raw.year)
      : new Date().getFullYear();
  const year = Math.min(Math.max(parsedYear, 1930), 2030);

  const parsedRuntime =
    typeof raw.runtimeMinutes === 'number' && Number.isFinite(raw.runtimeMinutes)
      ? Math.round(raw.runtimeMinutes)
      : 100;
  const runtimeMinutes = Math.min(Math.max(parsedRuntime, 1), 500);

  const castClean = (raw.cast ?? [])
    .map((name) => clampString(name, '', 100))
    .filter(Boolean)
    .slice(0, 12);

  const payload: Record<string, unknown> = {
    youtubeId,
    title: clampString(raw.title, 'Untitled Tagalog Film', 120),
    year,
    runtimeMinutes,
    genre,
    director: clampString(raw.director, 'Independent Release', 120),
    cast: castClean.length > 0 ? castClean : ['Featured Filipino Cast'],
    channelName: clampString(raw.channelName, 'Official Studio', 100),
    channelUrl: clampString(
      raw.channelUrl,
      `https://www.youtube.com/watch?v=${youtubeId}`,
      300,
    ),
    synopsis: clampString(raw.synopsis, 'Full-length Tagalog feature film.', 1000),
    restored: Boolean(raw.restored),
    source: clampString(source, 'auto-discover', 40),
  };

  if (typeof raw.posterUrl === 'string' && raw.posterUrl.trim()) {
    payload.posterUrl = raw.posterUrl.trim().slice(0, 400);
  }
  if (typeof raw.backdropUrl === 'string' && raw.backdropUrl.trim()) {
    payload.backdropUrl = raw.backdropUrl.trim().slice(0, 400);
  }

  return payload;
}

export async function fetchFirestoreCatalog(): Promise<{
  movies: TagalogMovie[];
  meta: CatalogMeta | null;
}> {
  let movies: TagalogMovie[] = [];
  let meta: CatalogMeta | null = null;

  try {
    const q = query(
      collection(db, 'movies'),
      where('runtimeMinutes', '>', 0),
      limit(500),
    );
    const snap = await getDocs(q);
    movies = snap.docs
      .map((docSnap) =>
        toTagalogMovie(docSnap.id, docSnap.data() as Record<string, unknown>),
      )
      .filter((m): m is TagalogMovie => m !== null)
      .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'movies');
  }

  try {
    const metaSnap = await getDoc(doc(db, 'meta', 'catalog'));
    if (metaSnap.exists()) {
      const m = metaSnap.data() as Record<string, unknown>;
      const ts = m.lastSyncedAt as Timestamp | undefined;
      meta = {
        movieCount: typeof m.movieCount === 'number' ? m.movieCount : movies.length,
        lastSyncAdded: typeof m.lastSyncAdded === 'number' ? m.lastSyncAdded : 0,
        lastSyncSource:
          typeof m.lastSyncSource === 'string' ? m.lastSyncSource : 'firestore',
        lastSyncedAt:
          ts && typeof ts.toDate === 'function'
            ? ts.toDate().toISOString()
            : null,
      };
    }
  } catch {
    // Non-fatal if metadata doc does not exist yet
  }

  return { movies, meta };
}

interface DiscoveredMovie {
  youtubeId: string;
  title: string;
  year: number | null;
  runtimeMinutes: number;
  channelName: string;
  channelUrl: string;
  restored: boolean;
}

export async function syncCatalogToFirestore(options: {
  mode: 'auto' | 'manual';
  onStatus?: (message: string) => void;
}): Promise<SyncResult> {
  const { mode, onStatus } = options;

  onStatus?.('Checking existing Firestore catalog...');
  const existingMap = new Map<string, Record<string, unknown>>();
  try {
    const snap = await getDocs(
      query(collection(db, 'movies'), where('runtimeMinutes', '>', 0), limit(500)),
    );
    for (const d of snap.docs) {
      existingMap.set(d.id, d.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'movies');
  }

  let addedCount = 0;
  let updatedCount = 0;
  let discoveredCount = 0;

  // 1. Seed any missing curated movies from /movies-cache.json
  onStatus?.('Reading curated movie catalog...');
  try {
    const res = await fetch('/movies-cache.json');
    if (res.ok) {
      const payload = (await res.json()) as { movies?: Array<Record<string, unknown>> };
      const cacheList = Array.isArray(payload.movies) ? payload.movies : [];

      for (const item of cacheList) {
        const ytId = typeof item.youtubeId === 'string' ? item.youtubeId.trim() : '';
        if (!YOUTUBE_ID_RE.test(ytId)) continue;

        const existingDoc = existingMap.get(ytId);
        const sanitized = sanitizeMoviePayload(
          {
            youtubeId: ytId,
            title: String(item.title ?? ''),
            year: typeof item.year === 'number' ? item.year : null,
            runtimeMinutes:
              typeof item.runtimeMinutes === 'number' ? item.runtimeMinutes : 100,
            genre: typeof item.genre === 'string' ? item.genre : 'Drama',
            director: typeof item.director === 'string' ? item.director : null,
            cast: Array.isArray(item.cast)
              ? item.cast.filter((c): c is string => typeof c === 'string')
              : null,
            channelName:
              typeof item.channelName === 'string' ? item.channelName : null,
            channelUrl:
              typeof item.channelUrl === 'string' ? item.channelUrl : null,
            synopsis: typeof item.synopsis === 'string' ? item.synopsis : null,
            restored: Boolean(item.restored),
            posterUrl:
              typeof item.posterUrl === 'string' ? item.posterUrl : null,
            backdropUrl:
              typeof item.backdropUrl === 'string' ? item.backdropUrl : null,
          },
          'cache-seed',
        );
        if (!sanitized) continue;

        if (!existingDoc) {
          try {
            await setDoc(doc(db, 'movies', ytId), {
              ...sanitized,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            existingMap.set(ytId, sanitized);
            addedCount += 1;
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, `movies/${ytId}`);
          }
        } else if (
          mode === 'manual' &&
          ((!existingDoc.posterUrl && sanitized.posterUrl) ||
            (!existingDoc.backdropUrl && sanitized.backdropUrl))
        ) {
          try {
            await updateDoc(doc(db, 'movies', ytId), {
              ...(sanitized.posterUrl ? { posterUrl: sanitized.posterUrl } : {}),
              ...(sanitized.backdropUrl
                ? { backdropUrl: sanitized.backdropUrl }
                : {}),
              updatedAt: serverTimestamp(),
            });
            updatedCount += 1;
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `movies/${ytId}`);
          }
        }
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) throw error;
    // Continue to live discovery if local cache fails
  }

  // 2. Discover brand-new >1h uploads from official Filipino channels
  onStatus?.('Scanning official studios for new full movies...');
  let discoverConfigured = false;
  try {
    const maxPerChannel = mode === 'manual' ? 8 : 5;
    const discRes = await fetch(
      `/api/discover-movies?maxPerChannel=${maxPerChannel}`,
    );
    if (discRes.ok) {
      const discPayload = (await discRes.json()) as {
        configured?: boolean;
        discovered?: DiscoveredMovie[];
      };
      discoverConfigured = Boolean(discPayload.configured);
      const list = Array.isArray(discPayload.discovered)
        ? discPayload.discovered
        : [];
      discoveredCount = list.length;

      const freshMovies = list.filter(
        (m) => YOUTUBE_ID_RE.test(m.youtubeId) && !existingMap.has(m.youtubeId),
      );

      for (let i = 0; i < freshMovies.length; i += 1) {
        const candidate = freshMovies[i];
        onStatus?.(
          `Adding new film ${i + 1} of ${freshMovies.length}: ${candidate.title}`,
        );
        let enriched: Awaited<ReturnType<typeof lookupMovieMetadata>> | null =
          null;
        try {
          enriched = await lookupMovieMetadata(candidate.youtubeId);
        } catch {
          // Use candidate basics if metadata enrichment fails
        }

        const sanitized = sanitizeMoviePayload(
          {
            youtubeId: candidate.youtubeId,
            title: enriched?.title || candidate.title,
            year: enriched?.year ?? candidate.year,
            runtimeMinutes: enriched?.runtimeMinutes ?? candidate.runtimeMinutes,
            genre: enriched?.genre ?? 'Drama',
            director: enriched?.director ?? 'Independent Release',
            cast:
              enriched?.cast && enriched.cast.length > 0
                ? enriched.cast
                : ['Featured Filipino Cast'],
            channelName: enriched?.channelName || candidate.channelName,
            channelUrl: enriched?.channelUrl || candidate.channelUrl,
            synopsis:
              enriched?.synopsis || 'Full-length Tagalog feature film.',
            restored: candidate.restored,
            posterUrl: enriched?.posterUrl ?? null,
            backdropUrl: enriched?.backdropUrl ?? null,
          },
          'auto-discover',
        );
        if (!sanitized) continue;

        try {
          await setDoc(doc(db, 'movies', candidate.youtubeId), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          existingMap.set(candidate.youtubeId, sanitized);
          addedCount += 1;
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `movies/${candidate.youtubeId}`,
          );
        }
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) throw error;
    // Non-fatal if live discovery endpoint is temporarily unavailable
  }

  const totalMovies = existingMap.size;
  const sourceLabel = discoverConfigured
    ? `${mode === 'auto' ? 'auto' : 'manual'}-discover`
    : `${mode === 'auto' ? 'auto' : 'manual'}-cache-seed`;

  try {
    const metaRef = doc(db, 'meta', 'catalog');
    const existingMeta = await getDoc(metaRef);
    const metaPayload = {
      movieCount: totalMovies,
      lastSyncAdded: addedCount,
      lastSyncSource: sourceLabel,
      lastSyncedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingMeta.exists()) {
      await updateDoc(metaRef, metaPayload);
    } else {
      await setDoc(metaRef, metaPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/catalog');
  }

  return {
    totalMovies,
    addedCount,
    updatedCount,
    discoveredCount,
    sourceLabel,
  };
}

export async function addMovieToFirestoreCatalog(
  movie: TagalogMovie,
): Promise<void> {
  const sanitized = sanitizeMoviePayload(movie, 'manual');
  if (!sanitized) return;
  const ytId = movie.youtubeId;
  try {
    const movieRef = doc(db, 'movies', ytId);
    const existing = await getDoc(movieRef);
    if (existing.exists()) {
      await updateDoc(movieRef, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(movieRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `movies/${ytId}`);
  }
}

export async function loadUserCloudState(uid: string): Promise<{
  watchlistIds: string[];
  progress: Record<string, PlaybackProgress>;
}> {
  const watchlistIds: string[] = [];
  const progress: Record<string, PlaybackProgress> = {};

  try {
    const wlSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'watchlist'),
        where('ownerId', '==', uid),
        limit(200),
      ),
    );
    for (const d of wlSnap.docs) {
      const movieId = d.data().movieId;
      if (typeof movieId === 'string') watchlistIds.push(movieId);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `users/${uid}/watchlist`,
    );
  }

  try {
    const prSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'progress'),
        where('ownerId', '==', uid),
        limit(200),
      ),
    );
    for (const d of prSnap.docs) {
      const data = d.data();
      if (
        typeof data.movieId === 'string' &&
        typeof data.currentSeconds === 'number' &&
        typeof data.durationSeconds === 'number'
      ) {
        const ts = data.updatedAt as Timestamp | undefined;
        progress[data.movieId] = {
          currentSeconds: data.currentSeconds,
          durationSeconds: data.durationSeconds,
          updatedAt:
            ts && typeof ts.toDate === 'function'
              ? ts.toDate().toISOString()
              : new Date().toISOString(),
        };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/progress`);
  }

  return { watchlistIds, progress };
}

export async function saveCloudWatchlistItem(
  uid: string,
  movieId: string,
): Promise<void> {
  if (!YOUTUBE_ID_RE.test(movieId) && !/^[a-zA-Z0-9_-]{1,128}$/.test(movieId)) {
    return;
  }
  const safeId = movieId.slice(0, 128);
  const path = `users/${uid}/watchlist/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'watchlist', safeId), {
      ownerId: uid,
      movieId: safeId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCloudWatchlistItem(
  uid: string,
  movieId: string,
): Promise<void> {
  const safeId = movieId.slice(0, 128);
  const path = `users/${uid}/watchlist/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'watchlist', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudProgressItem(
  uid: string,
  movieId: string,
  currentSeconds: number,
  durationSeconds: number,
): Promise<void> {
  const safeId = movieId.slice(0, 128);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeId)) return;
  const clampedCurrent = Math.min(Math.max(Math.round(currentSeconds), 0), 86400);
  const clampedDuration = Math.min(Math.max(Math.round(durationSeconds), 0), 86400);
  const ref = doc(db, 'users', uid, 'progress', safeId);
  const path = `users/${uid}/progress/${safeId}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        currentSeconds: clampedCurrent,
        durationSeconds: clampedDuration,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        movieId: safeId,
        currentSeconds: clampedCurrent,
        durationSeconds: clampedDuration,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCloudProgressItem(
  uid: string,
  movieId: string,
): Promise<void> {
  const safeId = movieId.slice(0, 128);
  const path = `users/${uid}/progress/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'progress', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
