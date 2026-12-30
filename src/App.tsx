import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  Film,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Play,
  PlusSquare,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  DRAMA_STILL_ART,
  HERO_BANNER_ART,
  INITIAL_MOVIES,
  ROMANCE_STILL_ART,
  THRILLER_STILL_ART,
  formatRuntime,
} from './data/movies';
import { auth, googleProvider } from './firebase';
import {
  addMovieToFirestoreCatalog,
  fetchFirestoreCatalog,
  isAdminUser,
  loadUserCloudState,
  removeCloudProgressItem,
  removeCloudWatchlistItem,
  saveCloudProgressItem,
  saveCloudWatchlistItem,
  syncCatalogToFirestore,
  type CatalogMeta,
} from './services/catalogSync';
import { useLocalStorage } from './hooks/useLocalStorage';
import { MovieArtwork } from './components/MovieArtwork';
import { MovieCard } from './components/MovieCard';
import { PosterShelf } from './components/PosterShelf';
import { CatalogSyncPanel } from './components/CatalogSyncPanel';
import { ChannelsView } from './components/ChannelsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PlayerView } from './components/PlayerView';
import { SubmitMovieView } from './components/SubmitMovieView';
import { formatTimestamp } from './services/sponsorBlock';
import type {
  ActiveTab,
  MovieGenre,
  PlaybackProgress,
  RuntimeFilter,
  SortOption,
  TagalogMovie,
  ThemePreference,
  WatchHistoryEntry,
} from './types/movie';

const GENRE_FILTERS: MovieGenre[] = [
  'All',
  'Romance',
  'Drama',
  'Comedy',
  'Action',
  'Horror',
];

const NAV_ITEMS = [
  { id: 'browse' as const, label: 'Browse', mobileLabel: 'Browse', Icon: Film },
  { id: 'channels' as const, label: 'Studios', mobileLabel: 'Studios', Icon: Tv },
  {
    id: 'watchlist' as const,
    label: 'Watchlist',
    mobileLabel: 'Saved',
    Icon: Bookmark,
  },
  { id: 'history' as const, label: 'History', mobileLabel: 'History', Icon: Clock },
  { id: 'submit' as const, label: 'Add Title', mobileLabel: 'Add', Icon: PlusSquare },
];

const THEME_OPTIONS = [
  { value: 'system' as const, label: 'System', Icon: Monitor },
  { value: 'light' as const, label: 'Light', Icon: Sun },
  { value: 'dark' as const, label: 'Dark', Icon: Moon },
];

function BrandMark() {
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]">
      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
    </span>
  );
}

export function App() {
  const [customMovies, setCustomMovies] = useLocalStorage<TagalogMovie[]>(
    'pinoyflix_custom_movies_v1',
    [],
  );
  const [watchlistIds, setWatchlistIds] = useLocalStorage<string[]>(
    'pinoyflix_watchlist_v1',
    [],
  );
  const [history, setHistory] = useLocalStorage<WatchHistoryEntry[]>(
    'pinoyflix_history_v1',
    [],
  );
  const [playbackProgress, setPlaybackProgress] = useLocalStorage<
    Record<string, PlaybackProgress>
  >('pinoyflix_progress_v1', {});
  const [themePref, setThemePref] = useLocalStorage<ThemePreference>(
    'pinoyflix_theme_v1',
    'system',
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('browse');
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<MovieGenre>('All');
  const [runtimeFilter, setRuntimeFilter] = useState<RuntimeFilter>('over_1h');
  const [sortOption, setSortOption] = useState<SortOption>('featured');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [featuredOffset, setFeaturedOffset] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const useDark =
        themePref === 'dark' || (themePref === 'system' && media.matches);
      root.classList.toggle('dark', useDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [themePref]);

  const [cachedMovies, setCachedMovies] = useState<TagalogMovie[]>([]);
  const [firestoreMovies, setFirestoreMovies] = useState<TagalogMovie[]>([]);
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);
  const [catalogMeta, setCatalogMeta] = useState<CatalogMeta | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const autoSyncAttemptedRef = useRef(false);
  const lastCloudProgressSaveRef = useRef<Record<string, number>>({});
  const isAdmin = isAdminUser(currentUser);

  const refreshFirestoreCatalog = useCallback(async () => {
    try {
      const { movies, meta } = await fetchFirestoreCatalog();
      setFirestoreMovies(movies);
      setCatalogMeta(meta);
      return { movies, meta };
    } catch {
      return null;
    } finally {
      setFirestoreLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshFirestoreCatalog();
  }, [refreshFirestoreCatalog]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Load user cloud watchlist and playback progress when signed in with verified Google email
  useEffect(() => {
    if (!authReady || !currentUser || !currentUser.emailVerified) return;
    let active = true;
    loadUserCloudState(currentUser.uid)
      .then(({ watchlistIds: cloudWl, progress: cloudProgress }) => {
        if (!active) return;
        if (cloudWl.length > 0) {
          setWatchlistIds((prev) => Array.from(new Set([...cloudWl, ...prev])));
        }
        if (Object.keys(cloudProgress).length > 0) {
          setPlaybackProgress((prev) => ({ ...prev, ...cloudProgress }));
        }
      })
      .catch(() => {
        // Keep localStorage state if cloud load fails
      });
    return () => {
      active = false;
    };
  }, [authReady, currentUser, setWatchlistIds, setPlaybackProgress]);

  const runCatalogSync = useCallback(
    async (mode: 'auto' | 'manual') => {
      setIsSyncing(true);
      setSyncError(null);
      setSyncStatusMessage(
        mode === 'auto'
          ? 'Checking for newly released full movies...'
          : 'Starting catalog sync...',
      );
      try {
        const result = await syncCatalogToFirestore({
          mode,
          onStatus: (msg) => setSyncStatusMessage(msg),
        });
        await refreshFirestoreCatalog();
        if (result.addedCount > 0 || result.updatedCount > 0) {
          setSyncStatusMessage(
            `Synced ${result.totalMovies} films (+${result.addedCount} new${
              result.updatedCount > 0 ? `, ${result.updatedCount} updated` : ''
            }).`,
          );
        } else {
          setSyncStatusMessage(`Catalog is up to date (${result.totalMovies} films).`);
        }
      } catch (err) {
        let message = 'Catalog sync failed. Please try again.';
        if (err instanceof Error) {
          try {
            const parsed = JSON.parse(err.message) as { error?: string };
            if (parsed?.error) message = parsed.error;
          } catch {
            message = err.message;
          }
        }
        setSyncError(message);
        setSyncStatusMessage(null);
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshFirestoreCatalog],
  );

  // Automatic background sync for verified admin: runs once per session when DB is empty or >12h old
  useEffect(() => {
    if (
      !authReady ||
      !firestoreLoaded ||
      !isAdmin ||
      isSyncing ||
      autoSyncAttemptedRef.current
    ) {
      return;
    }

    const twelveHoursMs = 12 * 60 * 60 * 1000;
    const lastSyncTime = catalogMeta?.lastSyncedAt
      ? Date.parse(catalogMeta.lastSyncedAt)
      : 0;
    const isStale =
      firestoreMovies.length === 0 ||
      !lastSyncTime ||
      Date.now() - lastSyncTime > twelveHoursMs;

    if (isStale) {
      autoSyncAttemptedRef.current = true;
      void runCatalogSync('auto');
    }
  }, [
    authReady,
    firestoreLoaded,
    isAdmin,
    isSyncing,
    firestoreMovies.length,
    catalogMeta,
    runCatalogSync,
  ]);

  const handleSignIn = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled.',
      );
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    autoSyncAttemptedRef.current = false;
    setSyncStatusMessage(null);
    setSyncError(null);
    await signOut(auth);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/movies-cache.json', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { movies?: Array<Partial<TagalogMovie>> } | null) => {
        if (!payload?.movies || !Array.isArray(payload.movies)) return;
        const normalized: TagalogMovie[] = payload.movies
          .filter(
            (m): m is Partial<TagalogMovie> & { youtubeId: string; title: string } =>
              typeof m.youtubeId === 'string' && typeof m.title === 'string',
          )
          .map((m) => {
            const genre =
              m.genre === 'Romance' ||
              m.genre === 'Drama' ||
              m.genre === 'Comedy' ||
              m.genre === 'Action' ||
              m.genre === 'Horror'
                ? m.genre
                : 'Drama';
            const fallbackArt =
              genre === 'Romance'
                ? ROMANCE_STILL_ART
                : genre === 'Horror'
                  ? THRILLER_STILL_ART
                  : genre === 'Drama'
                    ? DRAMA_STILL_ART
                    : HERO_BANNER_ART;
            return {
              id: m.id || `yt-${m.youtubeId}`,
              youtubeId: m.youtubeId,
              title: m.title,
              year: typeof m.year === 'number' ? m.year : new Date().getFullYear(),
              runtimeMinutes:
                typeof m.runtimeMinutes === 'number' && m.runtimeMinutes > 0
                  ? m.runtimeMinutes
                  : 100,
              genre,
              director: m.director || 'Independent Release',
              cast:
                Array.isArray(m.cast) && m.cast.length > 0
                  ? m.cast
                  : ['Featured Filipino Cast'],
              channelName: m.channelName || 'Independent Studio',
              channelUrl:
                m.channelUrl || `https://www.youtube.com/watch?v=${m.youtubeId}`,
              synopsis:
                m.synopsis || 'Full-length Tagalog feature film.',
              restored: Boolean(m.restored),
              posterUrl:
                typeof m.posterUrl === 'string' && m.posterUrl.trim()
                  ? m.posterUrl.trim()
                  : undefined,
              backdropUrl:
                typeof m.backdropUrl === 'string' && m.backdropUrl.trim()
                  ? m.backdropUrl.trim()
                  : undefined,
              fallbackArt,
            };
          });
        setCachedMovies(normalized);
      })
      .catch(() => {
        // Keep bundled INITIAL_MOVIES when offline before first cache
      });
    return () => controller.abort();
  }, []);

  const allMovies = useMemo(() => {
    const fallbackByYtId = new Map<string, TagalogMovie>();
    for (const cm of cachedMovies) {
      fallbackByYtId.set(cm.youtubeId, cm);
    }
    const seenIds = new Set<string>();
    const combined: TagalogMovie[] = [];
    for (const movie of [
      ...customMovies,
      ...firestoreMovies,
      ...INITIAL_MOVIES,
      ...cachedMovies,
    ]) {
      if (seenIds.has(movie.youtubeId)) continue;
      seenIds.add(movie.youtubeId);
      const cached = fallbackByYtId.get(movie.youtubeId);
      combined.push(
        cached && (!movie.posterUrl || !movie.backdropUrl)
          ? {
              ...movie,
              posterUrl: movie.posterUrl ?? cached.posterUrl,
              backdropUrl: movie.backdropUrl ?? cached.backdropUrl,
            }
          : movie,
      );
    }
    return combined;
  }, [customMovies, firestoreMovies, cachedMovies]);

  const movieById = useMemo(() => {
    const map = new Map<string, TagalogMovie>();
    for (const movie of allMovies) {
      map.set(movie.id, movie);
    }
    return map;
  }, [allMovies]);

  const existingYoutubeIds = useMemo(
    () => new Set(allMovies.map((m) => m.youtubeId)),
    [allMovies],
  );

  const watchlistSet = useMemo(() => new Set(watchlistIds), [watchlistIds]);

  const spotlightPool = useMemo(() => {
    const withBackdrops = allMovies.filter((m) => Boolean(m.backdropUrl));
    if (withBackdrops.length > 0) return withBackdrops;
    const withPosters = allMovies.filter((m) => Boolean(m.posterUrl));
    return withPosters.length > 0 ? withPosters : allMovies;
  }, [allMovies]);

  const featuredMovie = useMemo(() => {
    if (spotlightPool.length === 0) return allMovies[0];
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayIndex = Math.floor(
      (now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24),
    );
    const idx = (dayIndex + featuredOffset) % spotlightPool.length;
    return spotlightPool[idx];
  }, [spotlightPool, allMovies, featuredOffset]);

  const selectedMovie = selectedMovieId
    ? movieById.get(selectedMovieId) ?? null
    : null;

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = allMovies.filter((movie) => {
      if (runtimeFilter === 'over_1h' && movie.runtimeMinutes <= 60) {
        return false;
      }
      if (runtimeFilter === 'over_2h' && movie.runtimeMinutes <= 120) {
        return false;
      }
      if (selectedGenre !== 'All' && movie.genre !== selectedGenre) {
        return false;
      }
      if (!q) return true;
      return (
        movie.title.toLowerCase().includes(q) ||
        movie.director.toLowerCase().includes(q) ||
        movie.channelName.toLowerCase().includes(q) ||
        movie.genre.toLowerCase().includes(q) ||
        movie.cast.some((actor) => actor.toLowerCase().includes(q))
      );
    });

    if (sortOption === 'newest') {
      return [...list].sort((a, b) => b.year - a.year);
    }
    if (sortOption === 'oldest') {
      return [...list].sort((a, b) => a.year - b.year);
    }
    if (sortOption === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [allMovies, searchQuery, selectedGenre, runtimeFilter, sortOption]);

  const watchlistMovies = useMemo(
    () =>
      watchlistIds
        .map((id) => movieById.get(id))
        .filter((m): m is TagalogMovie => Boolean(m)),
    [watchlistIds, movieById],
  );

  const historyItems = useMemo(
    () =>
      history
        .map((entry) => {
          const movie = movieById.get(entry.movieId);
          return movie ? { movie, watchedAt: entry.watchedAt } : null;
        })
        .filter(
          (item): item is { movie: TagalogMovie; watchedAt: string } =>
            item !== null,
        ),
    [history, movieById],
  );

  const restoredMovies = useMemo(
    () => allMovies.filter((m) => m.restored),
    [allMovies],
  );

  const classicMovies = useMemo(
    () =>
      allMovies
        .filter((m) => m.year > 0 && m.year < 2010)
        .sort((a, b) => a.year - b.year),
    [allMovies],
  );

  const studioShelves = useMemo(() => {
    const definitions = [
      {
        name: 'ABS-CBN Star Cinema',
        subtitle: 'Blockbuster romances, family dramas, and box-office hits',
        query: 'Star Cinema',
        matches: (ch: string) => ch.includes('star cinema') || ch.includes('abs-cbn'),
      },
      {
        name: 'Regal Entertainment',
        subtitle: 'Iconic comedies, horror classics, and timeless dramas',
        query: 'Regal',
        matches: (ch: string) => ch.includes('regal'),
      },
      {
        name: 'VIVA Films',
        subtitle: 'Beloved Philippine cinema staples and modern favorites',
        query: 'VIVA',
        matches: (ch: string) => ch.includes('viva'),
      },
      {
        name: 'FPJ Productions',
        subtitle: 'Legendary action cinema from Da King Fernando Poe Jr.',
        query: 'FPJ',
        matches: (ch: string) => ch.includes('fpj'),
      },
      {
        name: 'TBA Studios',
        subtitle: 'Critically acclaimed historical epics and indie features',
        query: 'TBA',
        matches: (ch: string) => ch.includes('tba'),
      },
      {
        name: 'Cinema One',
        subtitle: 'Restored favorites and acclaimed Philippine festival films',
        query: 'Cinema One',
        matches: (ch: string) => ch.includes('cinema one'),
      },
      {
        name: 'OctoArts Films',
        subtitle: 'Classic Filipino action, comedy, and drama staples',
        query: 'OctoArts',
        matches: (ch: string) => ch.includes('octoarts'),
      },
      {
        name: 'SOLAR WATCH NOW',
        subtitle: 'Curated Philippine cinema from the Solar library',
        query: 'SOLAR',
        matches: (ch: string) => ch.includes('solar'),
      },
      {
        name: 'CineMo',
        subtitle: 'Action-packed favorites and comedy classics',
        query: 'CineMo',
        matches: (ch: string) => ch.includes('cinemo'),
      },
    ];

    return definitions
      .map((def) => ({
        ...def,
        movies: allMovies.filter((m) => def.matches(m.channelName.toLowerCase())),
      }))
      .filter((shelf) => shelf.movies.length >= 4);
  }, [allMovies]);

  const relatedMovies = useMemo(() => {
    if (!selectedMovie) return [];
    const others = allMovies.filter((m) => m.id !== selectedMovie.id);
    const sameGenre = others.filter((m) => m.genre === selectedMovie.genre);
    const diffGenre = others.filter((m) => m.genre !== selectedMovie.genre);
    return [...sameGenre, ...diffGenre].slice(0, 6);
  }, [allMovies, selectedMovie]);

  const handlePlayMovie = (movie: TagalogMovie) => {
    setSelectedMovieId(movie.id);
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.movieId !== movie.id);
      return [
        { movieId: movie.id, watchedAt: new Date().toISOString() },
        ...filtered,
      ].slice(0, 30);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSave = (movieId: string) => {
    const willSave = !watchlistIds.includes(movieId);
    setWatchlistIds((prev) =>
      prev.includes(movieId)
        ? prev.filter((id) => id !== movieId)
        : [movieId, ...prev],
    );
    if (currentUser?.emailVerified) {
      if (willSave) {
        void saveCloudWatchlistItem(currentUser.uid, movieId).catch(() => {});
      } else {
        void removeCloudWatchlistItem(currentUser.uid, movieId).catch(() => {});
      }
    }
  };

  const handleAddMovie = (newMovie: TagalogMovie) => {
    setCustomMovies((prev) => [newMovie, ...prev]);
    setSelectedMovieId(newMovie.id);
    setActiveTab('browse');
    setHistory((prev) => [
      { movieId: newMovie.id, watchedAt: new Date().toISOString() },
      ...prev,
    ]);
    if (isAdmin) {
      void addMovieToFirestoreCatalog(newMovie)
        .then(() => refreshFirestoreCatalog())
        .catch(() => {});
    }
  };

  const handleProgressUpdate = useCallback(
    (movieId: string, currentSeconds: number, durationSeconds: number) => {
      setPlaybackProgress((prev) => {
        if (currentSeconds <= 0) {
          if (!(movieId in prev)) return prev;
          const next = { ...prev };
          delete next[movieId];
          return next;
        }
        return {
          ...prev,
          [movieId]: {
            currentSeconds,
            durationSeconds,
            updatedAt: new Date().toISOString(),
          },
        };
      });

      if (currentUser?.emailVerified) {
        if (currentSeconds <= 0) {
          delete lastCloudProgressSaveRef.current[movieId];
          void removeCloudProgressItem(currentUser.uid, movieId).catch(() => {});
          return;
        }
        const now = Date.now();
        const lastSaved = lastCloudProgressSaveRef.current[movieId] ?? 0;
        if (now - lastSaved >= 15000) {
          lastCloudProgressSaveRef.current[movieId] = now;
          void saveCloudProgressItem(
            currentUser.uid,
            movieId,
            currentSeconds,
            durationSeconds,
          ).catch(() => {});
        }
      }
    },
    [setPlaybackProgress, currentUser],
  );

  const handleDeleteCustomMovie = (movieId: string) => {
    setCustomMovies((prev) => prev.filter((m) => m.id !== movieId));
    setWatchlistIds((prev) => prev.filter((id) => id !== movieId));
    setHistory((prev) => prev.filter((entry) => entry.movieId !== movieId));
    setPlaybackProgress((prev) => {
      if (!(movieId in prev)) return prev;
      const next = { ...prev };
      delete next[movieId];
      return next;
    });
    if (selectedMovieId === movieId) {
      setSelectedMovieId(null);
    }
  };

  const handleTabChange = (tab: ActiveTab) => {
    setSelectedMovieId(null);
    setActiveTab(tab);
    setFilterSheetOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilterByChannel = (query: string) => {
    setSelectedMovieId(null);
    setSelectedGenre('All');
    setSearchQuery(query);
    setActiveTab('browse');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedGenre('All');
    setRuntimeFilter('over_1h');
    setSortOption('featured');
  };

  const activeFilterCount =
    (selectedGenre !== 'All' ? 1 : 0) +
    (runtimeFilter !== 'over_1h' ? 1 : 0) +
    (sortOption !== 'featured' ? 1 : 0);

  const showSpotlight =
    activeTab === 'browse' &&
    !selectedMovie &&
    searchQuery.trim() === '' &&
    selectedGenre === 'All' &&
    runtimeFilter !== 'over_2h' &&
    sortOption === 'featured';

  return (
    <div className="flex min-h-screen bg-[var(--pf-canvas)] text-[var(--pf-text-ink)]">
      {/* Desktop / Tablet Left Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:justify-between border-r border-[var(--pf-border)] bg-[var(--pf-surface)] sticky top-0 h-screen p-4"
      >
        <div className="space-y-6">
          <a
            href="#browse"
            onClick={(e) => {
              e.preventDefault();
              handleTabChange('browse');
            }}
            className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
          >
            <BrandMark />
            <span className="font-display text-lg font-bold tracking-tight text-[var(--pf-text-ink)]">
              Pinoy Flix
            </span>
          </a>

          <nav aria-label="Main sections" className="space-y-1">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeTab === id && !selectedMovie;
              const badgeCount =
                id === 'watchlist' && watchlistMovies.length > 0
                  ? watchlistMovies.length
                  : null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
                    active
                      ? 'bg-[var(--pf-canvas)] text-[var(--pf-accent)]'
                      : 'text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]'
                  }`}
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  {badgeCount !== null && (
                    <span className="font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[var(--pf-border)] pt-4">
          <PWAInstallButton variant="rail" />

          <div
            role="group"
            aria-label="Theme preference"
            className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] p-1"
          >
            {THEME_OPTIONS.map(({ value, label, Icon }) => {
              const active = themePref === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setThemePref(value)}
                  aria-pressed={active}
                  title={`${label} theme`}
                  className={`inline-flex min-h-[36px] items-center justify-center rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)]'
                      : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">{label}</span>
                </button>
              );
            })}
          </div>

          {authReady && (
            currentUser ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[var(--pf-text-ink)]">
                    {currentUser.displayName || currentUser.email}
                  </p>
                  <p className="truncate text-[10px] text-[var(--pf-text-muted)]">
                    {isAdmin ? 'Catalog admin' : 'Synced account'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )
          )}

          <p className="px-1 font-mono-tabular text-[11px] text-[var(--pf-text-muted)]">
            {allMovies.length} full films indexed
            {firestoreMovies.length > 0 ? ' · Cloud' : ''}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-8">
        {/* Compact Mobile Top App Bar */}
        <header className="sticky top-0 z-30 border-b border-[var(--pf-border)] bg-[var(--pf-surface)]/95 backdrop-blur-md pt-safe md:hidden">
          <div className="flex h-13 items-center justify-between gap-3 px-4">
            <a
              href="#browse"
              onClick={(e) => {
                e.preventDefault();
                handleTabChange('browse');
              }}
              className="flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <BrandMark />
              <span className="font-display text-base font-bold tracking-tight text-[var(--pf-text-ink)]">
                Pinoy Flix
              </span>
            </a>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={() => setFilterSheetOpen(true)}
                aria-label="Open filters and appearance settings"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] active:scale-[0.96]"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                {activeFilterCount > 0 && (
                  <span className="font-mono-tabular ml-0.5 text-[10px] font-semibold text-[var(--pf-accent)]">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
          {selectedMovie ? (
            <PlayerView
              movie={selectedMovie}
              relatedMovies={relatedMovies}
              isSaved={watchlistSet.has(selectedMovie.id)}
              savedProgressSeconds={
                playbackProgress[selectedMovie.id]?.currentSeconds ?? 0
              }
              onProgressUpdate={handleProgressUpdate}
              onToggleSave={handleToggleSave}
              onSelectMovie={handlePlayMovie}
              onBack={() => setSelectedMovieId(null)}
              onDeleteCustom={
                selectedMovie.isUserAdded ? handleDeleteCustomMovie : undefined
              }
            />
          ) : activeTab === 'channels' ? (
            <ChannelsView
              movies={allMovies}
              onFilterByChannel={handleFilterByChannel}
              onGoToSubmit={() => handleTabChange('submit')}
              syncPanel={
                <CatalogSyncPanel
                  user={currentUser}
                  authReady={authReady}
                  isAdmin={isAdmin}
                  firestoreMovieCount={firestoreMovies.length}
                  catalogMeta={catalogMeta}
                  isSyncing={isSyncing}
                  syncStatusMessage={syncStatusMessage}
                  syncError={syncError}
                  onSignIn={() => void handleSignIn()}
                  onSignOut={() => void handleSignOut()}
                  onSyncNow={() => void runCatalogSync('manual')}
                />
              }
            />
          ) : activeTab === 'submit' ? (
            <SubmitMovieView
              existingYoutubeIds={existingYoutubeIds}
              onAddMovie={handleAddMovie}
              onCancel={() => setActiveTab('browse')}
            />
          ) : activeTab === 'watchlist' ? (
            <section aria-label="Saved Watchlist" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--pf-border)] pb-5">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
                    Watchlist
                  </h1>
                  <p className="mt-1 text-sm text-[var(--pf-text-muted)]">
                    Saved full-length Tagalog movies available offline in your queue.
                  </p>
                </div>
                {watchlistMovies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setWatchlistIds([])}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-xs font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear Watchlist</span>
                  </button>
                )}
              </div>

              {watchlistMovies.length === 0 ? (
                <div className="rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-6 py-14 text-center">
                  <Bookmark
                    className="mx-auto h-8 w-8 text-[var(--pf-text-muted)]"
                    aria-hidden="true"
                  />
                  <h2 className="mt-3 text-base font-semibold text-[var(--pf-text-ink)]">
                    Your watchlist is empty
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--pf-text-muted)]">
                    Tap the bookmark button on any movie to keep a queue ready for
                    later.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleTabChange('browse')}
                    className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--pf-accent)] px-5 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                  >
                    Browse Movies
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {watchlistMovies.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={true}
                      onPlay={handlePlayMovie}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </div>
              )}
            </section>
          ) : activeTab === 'history' ? (
            <section aria-label="Watch History" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--pf-border)] pb-5">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
                    Recently Watched
                  </h1>
                  <p className="mt-1 text-sm text-[var(--pf-text-muted)]">
                    Films opened in the Pinoy Flix player on this device.
                  </p>
                </div>
                {historyItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistory([]);
                      setPlaybackProgress({});
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-xs font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear History</span>
                  </button>
                )}
              </div>

              {historyItems.length === 0 ? (
                <div className="rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-6 py-14 text-center">
                  <Clock
                    className="mx-auto h-8 w-8 text-[var(--pf-text-muted)]"
                    aria-hidden="true"
                  />
                  <h2 className="mt-3 text-base font-semibold text-[var(--pf-text-ink)]">
                    No watch history yet
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--pf-text-muted)]">
                    Movies you watch appear here so you can jump back in with one
                    tap.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleTabChange('browse')}
                    className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--pf-accent)] px-5 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                  >
                    Explore Catalog
                  </button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)]">
                  <ul className="divide-y divide-[var(--pf-border)]">
                    {historyItems.map(({ movie, watchedAt }) => {
                      const saved = playbackProgress[movie.id];
                      const progressPct =
                        saved && saved.durationSeconds > 0
                          ? Math.min(
                              100,
                              Math.max(
                                0,
                                (saved.currentSeconds / saved.durationSeconds) *
                                  100,
                              ),
                            )
                          : 0;
                      return (
                        <li
                          key={movie.id}
                          className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3.5">
                            <button
                              type="button"
                              onClick={() => handlePlayMovie(movie)}
                              className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--pf-surface-subtle)]"
                              aria-label={`Resume ${movie.title}`}
                            >
                              <MovieArtwork
                                youtubeId={movie.youtubeId}
                                posterUrl={movie.backdropUrl}
                                title={movie.title}
                                fallbackArt={movie.fallbackArt}
                              />
                              {progressPct > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="absolute right-0 bottom-0 left-0 h-1 bg-black/45"
                                >
                                  <span
                                    className="block h-full bg-[var(--pf-accent)]"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </span>
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-[var(--pf-text-muted)]">
                                <span>{movie.genre}</span>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-tabular">
                                  {movie.year}
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span>{movie.channelName}</span>
                              </p>
                              <h2 className="mt-0.5 truncate text-base font-semibold text-[var(--pf-text-ink)]">
                                {movie.title}
                              </h2>
                              <p className="mt-0.5 font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                                {saved && saved.currentSeconds >= 30 ? (
                                  <>
                                    {formatTimestamp(saved.currentSeconds)}
                                    {saved.durationSeconds > 0
                                      ? ` / ${formatTimestamp(saved.durationSeconds)}`
                                      : ''}
                                    <span aria-hidden="true"> · </span>
                                  </>
                                ) : null}
                                Opened{' '}
                                {new Date(watchedAt).toLocaleDateString(
                                  undefined,
                                  {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  },
                                )}
                              </p>
                            </div>
                          </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleSave(movie.id)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
                          >
                            {watchlistSet.has(movie.id) ? (
                              <>
                                <BookmarkCheck className="h-3.5 w-3.5 text-[var(--pf-accent)]" />
                                <span>Saved</span>
                              </>
                            ) : (
                              <>
                                <Bookmark className="h-3.5 w-3.5" />
                                <span>Save</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePlayMovie(movie)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                          >
                            <Play
                              className="h-3.5 w-3.5 fill-current"
                              aria-hidden="true"
                            />
                            <span>Resume</span>
                          </button>
                        </div>
                      </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          ) : (
            <div className="space-y-6">
              {/* Search & Controls Toolbar */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--pf-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Tagalog movies, cast, director, or studio..."
                    aria-label="Search Tagalog movies"
                    className="min-h-[46px] w-full rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] py-2 pr-11 pl-10 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="hidden md:flex items-center gap-2.5 shrink-0">
                  <label htmlFor="runtime-select" className="sr-only">
                    Filter by runtime
                  </label>
                  <select
                    id="runtime-select"
                    value={runtimeFilter}
                    onChange={(e) =>
                      setRuntimeFilter(e.target.value as RuntimeFilter)
                    }
                    className="min-h-[46px] rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
                  >
                    <option value="over_1h">Length: &gt; 1 Hour</option>
                    <option value="over_2h">Length: &gt; 2 Hours</option>
                    <option value="all">Length: All</option>
                  </select>

                  <label htmlFor="sort-select" className="sr-only">
                    Sort movies
                  </label>
                  <select
                    id="sort-select"
                    value={sortOption}
                    onChange={(e) => setSortOption(e.target.value as SortOption)}
                    className="min-h-[46px] rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="newest">Sort: Newest</option>
                    <option value="oldest">Sort: Oldest</option>
                    <option value="title">Sort: A–Z</option>
                  </select>
                </div>
              </div>

              {/* Swipeable Genre Strip */}
              <div className="flex items-center justify-between gap-4">
                <div
                  role="tablist"
                  aria-label="Filter by genre"
                  className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5"
                >
                  {GENRE_FILTERS.map((genre) => {
                    const active = selectedGenre === genre;
                    return (
                      <button
                        key={genre}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedGenre(genre)}
                        className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
                          active
                            ? 'bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                            : 'border border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>

                <p className="hidden sm:block shrink-0 font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                  {filteredMovies.length} of {allMovies.length} films
                </p>
              </div>

              {/* Featured Spotlight */}
              {showSpotlight && featuredMovie && (
                <section
                  aria-label="Featured Full Tagalog Film"
                  className="overflow-hidden rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)]"
                >
                  <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
                    <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
                      <div>
                        <p className="text-xs font-semibold text-[var(--pf-accent)]">
                          Featured Film
                        </p>

                        <h1 className="font-display mt-2.5 text-3xl font-bold tracking-tight text-balance text-[var(--pf-text-ink)] sm:text-4xl">
                          {featuredMovie.title}
                        </h1>

                        <p className="mt-2.5 text-xs text-[var(--pf-text-muted)]">
                          <span>{featuredMovie.genre}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-tabular">
                            {featuredMovie.year}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-tabular">
                            {formatRuntime(featuredMovie.runtimeMinutes)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{featuredMovie.channelName}</span>
                        </p>

                        <p className="mt-4 max-w-[58ch] text-sm leading-relaxed text-[var(--pf-text-muted)] sm:text-[15px]">
                          {featuredMovie.synopsis}
                        </p>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePlayMovie(featuredMovie)}
                          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[var(--pf-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] active:scale-[0.98]"
                        >
                          <Play
                            className="h-4 w-4 fill-current"
                            aria-hidden="true"
                          />
                          <span>Watch Movie</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSave(featuredMovie.id)}
                          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] active:scale-[0.98]"
                        >
                          {watchlistSet.has(featuredMovie.id) ? (
                            <>
                              <BookmarkCheck
                                className="h-4 w-4 text-[var(--pf-accent)]"
                                aria-hidden="true"
                              />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-4 w-4" aria-hidden="true" />
                              <span>Save</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setFeaturedOffset((n) => n + 1)}
                          aria-label="Show another featured movie"
                          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] active:scale-[0.98]"
                        >
                          <Shuffle className="h-4 w-4" aria-hidden="true" />
                          <span>Next</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePlayMovie(featuredMovie)}
                      aria-label={`Watch ${featuredMovie.title}`}
                      className="relative aspect-video min-h-[200px] w-full overflow-hidden border-t border-[var(--pf-border)] bg-[var(--pf-surface-subtle)] lg:aspect-auto lg:col-span-6 lg:border-t-0 lg:border-l"
                    >
                      <MovieArtwork
                        youtubeId={featuredMovie.youtubeId}
                        posterUrl={featuredMovie.backdropUrl}
                        title={featuredMovie.title}
                        fallbackArt={featuredMovie.fallbackArt}
                        className="transition-transform duration-200 hover:scale-[1.02]"
                      />
                    </button>
                  </div>
                </section>
              )}

              {/* Continue Watching Rail */}
              {showSpotlight && historyItems.length > 0 && (
                <section aria-label="Continue watching" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-[var(--pf-text-ink)]">
                      Continue Watching
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleTabChange('history')}
                      className="min-h-[40px] px-2 text-xs font-medium text-[var(--pf-accent)] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                    {historyItems.slice(0, 6).map(({ movie }) => {
                      const saved = playbackProgress[movie.id];
                      const progressPct =
                        saved && saved.durationSeconds > 0
                          ? Math.min(
                              100,
                              Math.max(
                                0,
                                (saved.currentSeconds / saved.durationSeconds) *
                                  100,
                              ),
                            )
                          : 0;
                      return (
                        <button
                          key={movie.id}
                          type="button"
                          onClick={() => handlePlayMovie(movie)}
                          className="group w-56 shrink-0 overflow-hidden rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] text-left transition-colors hover:border-[var(--pf-accent)] active:scale-[0.98]"
                        >
                          <div className="relative aspect-video w-full overflow-hidden bg-[var(--pf-surface-subtle)]">
                            <MovieArtwork
                              youtubeId={movie.youtubeId}
                              posterUrl={movie.backdropUrl}
                              title={movie.title}
                              fallbackArt={movie.fallbackArt}
                              className="transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                            {progressPct > 0 && (
                              <span
                                aria-hidden="true"
                                className="absolute right-0 bottom-0 left-0 h-1 bg-black/50"
                              >
                                <span
                                  className="block h-full bg-[var(--pf-accent)]"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </span>
                            )}
                          </div>
                          <div className="p-3">
                            <p className="truncate text-sm font-semibold text-[var(--pf-text-ink)]">
                              {movie.title}
                            </p>
                            <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--pf-text-muted)]">
                              {saved && saved.currentSeconds >= 30
                                ? `${formatTimestamp(saved.currentSeconds)}${saved.durationSeconds > 0 ? ` / ${formatTimestamp(saved.durationSeconds)}` : ''}`
                                : `${movie.year} · ${formatRuntime(movie.runtimeMinutes)}`}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Curated Streaming Discovery Shelves */}
              {showSpotlight && (
                <div className="space-y-8">
                  <PosterShelf
                    title="Digitally Restored Classics"
                    subtitle="Remastered Filipino cinema ready to stream"
                    movies={restoredMovies}
                    watchlistSet={watchlistSet}
                    onPlay={handlePlayMovie}
                    onToggleSave={handleToggleSave}
                  />

                  <PosterShelf
                    title="Classic Pinoy Cinema"
                    subtitle="Timeless Tagalog films from the 1970s to 2009"
                    movies={classicMovies}
                    watchlistSet={watchlistSet}
                    onPlay={handlePlayMovie}
                    onToggleSave={handleToggleSave}
                  />

                  {studioShelves.map((shelf) => (
                    <PosterShelf
                      key={shelf.name}
                      title={shelf.name}
                      subtitle={shelf.subtitle}
                      movies={shelf.movies}
                      watchlistSet={watchlistSet}
                      onPlay={handlePlayMovie}
                      onToggleSave={handleToggleSave}
                      onSeeAll={() => handleFilterByChannel(shelf.query)}
                    />
                  ))}
                </div>
              )}

              {/* Movie Grid */}
              <section aria-label="Tagalog Movie Directory" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--pf-text-ink)] sm:text-xl">
                    {selectedGenre === 'All' ? 'Full Catalog' : `${selectedGenre} Films`}
                  </h2>
                  <p className="font-mono-tabular text-xs text-[var(--pf-text-muted)] sm:hidden">
                    {filteredMovies.length} films
                  </p>
                </div>

                {filteredMovies.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-6 py-14 text-center">
                    <Film
                      className="mx-auto h-8 w-8 text-[var(--pf-text-muted)]"
                      aria-hidden="true"
                    />
                    <h3 className="mt-3 text-base font-semibold text-[var(--pf-text-ink)]">
                      No matching Tagalog movies
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--pf-text-muted)]">
                      Try another search term, reset your filters, or add a title
                      link directly.
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="min-h-[44px] rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] hover:bg-[var(--pf-surface-subtle)]"
                      >
                        Reset Filters
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTabChange('submit')}
                        className="min-h-[44px] rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] hover:bg-[var(--pf-accent-hover)]"
                      >
                        Add Title
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {filteredMovies.map((movie) => (
                      <MovieCard
                        key={movie.id}
                        movie={movie}
                        isSaved={watchlistSet.has(movie.id)}
                        onPlay={handlePlayMovie}
                        onToggleSave={handleToggleSave}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>

        <footer className="mx-auto mt-8 w-full max-w-6xl border-t border-[var(--pf-border)] px-4 py-6 text-xs text-[var(--pf-text-muted)] sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p>
              Pinoy Flix · Curated catalog of full-length Tagalog cinema from
              official studios.
            </p>
            <p>Watchlist, progress, and custom entries stay on your device.</p>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Sheet Filter Drawer */}
      {filterSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="filter-sheet-title"
          className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setFilterSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-[var(--pf-border)] bg-[var(--pf-surface)] px-5 pt-3 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--pf-border)]" />
            <div className="flex items-center justify-between gap-3">
              <h2
                id="filter-sheet-title"
                className="font-display text-lg font-semibold text-[var(--pf-text-ink)]"
              >
                Filters & Appearance
              </h2>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                aria-label="Close filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="mobile-runtime-select"
                  className="block text-xs font-semibold text-[var(--pf-text-muted)]"
                >
                  Runtime
                </label>
                <select
                  id="mobile-runtime-select"
                  value={runtimeFilter}
                  onChange={(e) =>
                    setRuntimeFilter(e.target.value as RuntimeFilter)
                  }
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
                >
                  <option value="over_1h">Over 1 hour (60m+)</option>
                  <option value="over_2h">Over 2 hours (120m+)</option>
                  <option value="all">All runtimes</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="mobile-sort-select"
                  className="block text-xs font-semibold text-[var(--pf-text-muted)]"
                >
                  Sort order
                </label>
                <select
                  id="mobile-sort-select"
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value as SortOption)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A–Z</option>
                </select>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--pf-text-muted)]">
                  Theme
                </p>
                <div
                  role="group"
                  aria-label="Mobile theme preference"
                  className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] p-1"
                >
                  {THEME_OPTIONS.map(({ value, label, Icon }) => {
                    const active = themePref === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setThemePref(value)}
                        aria-pressed={active}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'border border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)]'
                            : 'text-[var(--pf-text-muted)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3 pb-2">
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[46px] flex-1 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="min-h-[46px] flex-1 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-sm font-semibold text-[var(--pf-accent-contrast)]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--pf-border)] bg-[var(--pf-surface)]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map(({ id, mobileLabel, Icon }) => {
            const active = activeTab === id && !selectedMovie;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabChange(id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 py-1 text-[10px] font-medium tracking-tight transition-colors active:scale-[0.95] ${
                  active
                    ? 'text-[var(--pf-accent)]'
                    : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-[var(--pf-accent)]"
                  />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default App;
