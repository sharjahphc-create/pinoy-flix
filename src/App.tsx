import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  Film,
  Monitor,
  Moon,
  Play,
  PlusSquare,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  DRAMA_STILL_ART,
  HERO_BANNER_ART,
  INITIAL_MOVIES,
  ROMANCE_STILL_ART,
  THRILLER_STILL_ART,
  formatRuntime,
} from './data/movies';
import { useLocalStorage } from './hooks/useLocalStorage';
import { MovieCard } from './components/MovieCard';
import { PlayerView } from './components/PlayerView';
import { SubmitMovieView } from './components/SubmitMovieView';
import type {
  ActiveTab,
  MovieGenre,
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
              cast: Array.isArray(m.cast) && m.cast.length > 0 ? m.cast : ['Featured Filipino Cast'],
              channelName: m.channelName || 'YouTube',
              channelUrl:
                m.channelUrl || `https://www.youtube.com/watch?v=${m.youtubeId}`,
              synopsis: m.synopsis || 'Full-length Tagalog movie hosted on YouTube.',
              restored: Boolean(m.restored),
              fallbackArt,
            };
          });
        setCachedMovies(normalized);
      })
      .catch(() => {
        // Keep bundled INITIAL_MOVIES if cache file is absent or aborted
      });
    return () => controller.abort();
  }, []);

  const allMovies = useMemo(() => {
    const seenIds = new Set<string>();
    const combined: TagalogMovie[] = [];
    for (const movie of [...customMovies, ...INITIAL_MOVIES, ...cachedMovies]) {
      if (seenIds.has(movie.youtubeId)) continue;
      seenIds.add(movie.youtubeId);
      combined.push(movie);
    }
    return combined;
  }, [customMovies, cachedMovies]);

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

  const featuredMovie = useMemo(
    () => movieById.get('four-sisters-and-a-wedding') ?? allMovies[0],
    [movieById, allMovies],
  );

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
    setWatchlistIds((prev) =>
      prev.includes(movieId)
        ? prev.filter((id) => id !== movieId)
        : [movieId, ...prev],
    );
  };

  const handleAddMovie = (newMovie: TagalogMovie) => {
    setCustomMovies((prev) => [newMovie, ...prev]);
    setSelectedMovieId(newMovie.id);
    setActiveTab('browse');
    setHistory((prev) => [
      { movieId: newMovie.id, watchedAt: new Date().toISOString() },
      ...prev,
    ]);
  };

  const handleDeleteCustomMovie = (movieId: string) => {
    setCustomMovies((prev) => prev.filter((m) => m.id !== movieId));
    setWatchlistIds((prev) => prev.filter((id) => id !== movieId));
    setHistory((prev) => prev.filter((entry) => entry.movieId !== movieId));
    if (selectedMovieId === movieId) {
      setSelectedMovieId(null);
    }
  };

  const handleTabChange = (tab: ActiveTab) => {
    setSelectedMovieId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedGenre('All');
    setRuntimeFilter('all');
    setSortOption('featured');
  };

  const showSpotlight =
    activeTab === 'browse' &&
    !selectedMovie &&
    searchQuery.trim() === '' &&
    selectedGenre === 'All' &&
    runtimeFilter !== 'over_2h' &&
    sortOption === 'featured';

  return (
    <div className="min-h-screen bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] pb-20 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-[var(--pf-border)] bg-[var(--pf-surface)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#browse"
            onClick={(e) => {
              e.preventDefault();
              handleTabChange('browse');
            }}
            className="font-display whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-[var(--pf-text-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pf-accent)]"
          >
            Pinoy Flix
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => handleTabChange('browse')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pf-accent)] ${
                activeTab === 'browse' && !selectedMovie
                  ? 'text-[var(--pf-accent)] underline underline-offset-8 decoration-2'
                  : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
              }`}
            >
              Browse
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('watchlist')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pf-accent)] ${
                activeTab === 'watchlist' && !selectedMovie
                  ? 'text-[var(--pf-accent)] underline underline-offset-8 decoration-2'
                  : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
              }`}
            >
              Watchlist ({watchlistMovies.length})
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('history')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pf-accent)] ${
                activeTab === 'history' && !selectedMovie
                  ? 'text-[var(--pf-accent)] underline underline-offset-8 decoration-2'
                  : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
              }`}
            >
              History
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('submit')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pf-accent)] ${
                activeTab === 'submit' && !selectedMovie
                  ? 'text-[var(--pf-accent)] underline underline-offset-8 decoration-2'
                  : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
              }`}
            >
              Add Film
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                if (featuredMovie) {
                  handlePlayMovie(featuredMovie);
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Play Spotlight</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {selectedMovie ? (
          <PlayerView
            movie={selectedMovie}
            relatedMovies={relatedMovies}
            isSaved={watchlistSet.has(selectedMovie.id)}
            onToggleSave={handleToggleSave}
            onSelectMovie={handlePlayMovie}
            onBack={() => setSelectedMovieId(null)}
            onDeleteCustom={
              selectedMovie.isUserAdded ? handleDeleteCustomMovie : undefined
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
                  Saved full-length Tagalog movies stored locally on this device.
                </p>
              </div>
              {watchlistMovies.length > 0 && (
                <button
                  type="button"
                  onClick={() => setWatchlistIds([])}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-xs font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear Watchlist</span>
                </button>
              )}
            </div>

            {watchlistMovies.length === 0 ? (
              <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-6 py-14 text-center">
                <Bookmark
                  className="mx-auto h-8 w-8 text-[var(--pf-text-muted)]"
                  aria-hidden="true"
                />
                <h2 className="mt-3 text-base font-semibold text-[var(--pf-text-ink)]">
                  Your watchlist is empty
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--pf-text-muted)]">
                  Save any full Tagalog movie while browsing to keep a quick queue ready
                  for later.
                </p>
                <button
                  type="button"
                  onClick={() => handleTabChange('browse')}
                  className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--pf-accent)] px-5 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                >
                  Browse Movies
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
                  Films opened in the Pinoy Flix player on this browser.
                </p>
              </div>
              {historyItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-xs font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {historyItems.length === 0 ? (
              <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-6 py-14 text-center">
                <Clock
                  className="mx-auto h-8 w-8 text-[var(--pf-text-muted)]"
                  aria-hidden="true"
                />
                <h2 className="mt-3 text-base font-semibold text-[var(--pf-text-ink)]">
                  No watch history yet
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--pf-text-muted)]">
                  Movies you open will appear here so you can jump back in anytime.
                </p>
                <button
                  type="button"
                  onClick={() => handleTabChange('browse')}
                  className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--pf-accent)] px-5 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                >
                  Explore Catalog
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)]">
                <ul className="divide-y divide-[var(--pf-border)]">
                  {historyItems.map(({ movie, watchedAt }) => (
                    <li
                      key={movie.id}
                      className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[var(--pf-text-muted)]">
                          <span>{movie.genre}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-tabular">{movie.year}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{movie.channelName}</span>
                        </p>
                        <h2 className="mt-1 truncate text-base font-semibold text-[var(--pf-text-ink)]">
                          {movie.title}
                        </h2>
                        <p className="mt-0.5 font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                          Opened{' '}
                          {new Date(watchedAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleSave(movie.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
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
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>Resume</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-8">
            {showSpotlight && featuredMovie && (
              <section
                aria-label="Featured Full Tagalog Film"
                className="overflow-hidden rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)]"
              >
                <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
                  <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
                    <div>
                      <p className="text-xs font-medium text-[var(--pf-accent)]">
                        Featured Full Tagalog Movie on YouTube
                      </p>

                      <h1 className="font-display mt-3 text-3xl font-bold tracking-tight text-balance text-[var(--pf-text-ink)] sm:text-4xl">
                        {featuredMovie.title}
                      </h1>

                      <p className="mt-3 text-xs text-[var(--pf-text-muted)]">
                        <span>{featuredMovie.genre}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-tabular">{featuredMovie.year}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-tabular">
                          {formatRuntime(featuredMovie.runtimeMinutes)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{featuredMovie.channelName}</span>
                      </p>

                      <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-[var(--pf-text-muted)]">
                        {featuredMovie.synopsis}
                      </p>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handlePlayMovie(featuredMovie)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--pf-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>Watch Full Movie</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleSave(featuredMovie.id)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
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
                            <span>Save to Watchlist</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="relative min-h-[240px] border-t border-[var(--pf-border)] bg-[var(--pf-surface-subtle)] lg:col-span-6 lg:border-t-0 lg:border-l">
                    <img
                      src={HERO_BANNER_ART}
                      alt="Classic Manila cinema marquee at dusk"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </section>
            )}

            <section aria-label="Tagalog Movie Directory" className="space-y-5">
              <div className="flex flex-col gap-4 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--pf-text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Tagalog movies, cast, director, or YouTube channel..."
                      aria-label="Search Tagalog movies"
                      className="min-h-[44px] w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] py-2 pr-10 pl-10 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor="runtime-select" className="sr-only">
                      Filter by runtime
                    </label>
                    <select
                      id="runtime-select"
                      value={runtimeFilter}
                      onChange={(e) => setRuntimeFilter(e.target.value as RuntimeFilter)}
                      className="min-h-[44px] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
                    >
                      <option value="over_1h">Length: &gt; 1 Hour (60m+)</option>
                      <option value="over_2h">Length: &gt; 2 Hours (120m+)</option>
                      <option value="all">Length: All Runtimes</option>
                    </select>

                    <label htmlFor="sort-select" className="sr-only">
                      Sort movies
                    </label>
                    <select
                      id="sort-select"
                      value={sortOption}
                      onChange={(e) => setSortOption(e.target.value as SortOption)}
                      className="min-h-[44px] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
                    >
                      <option value="featured">Sort: Featured</option>
                      <option value="newest">Sort: Newest First</option>
                      <option value="oldest">Sort: Oldest First</option>
                      <option value="title">Sort: Title A–Z</option>
                    </select>

                    <div
                      role="group"
                      aria-label="Theme preference"
                      className="inline-flex items-center rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] p-1"
                    >
                      {(
                        [
                          { value: 'system', label: 'System', Icon: Monitor },
                          { value: 'light', label: 'Light', Icon: Sun },
                          { value: 'dark', label: 'Dark', Icon: Moon },
                        ] as const
                      ).map(({ value, label, Icon }) => {
                        const active = themePref === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setThemePref(value)}
                            aria-pressed={active}
                            title={`${label} theme`}
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                              active
                                ? 'bg-[var(--pf-surface)] text-[var(--pf-text-ink)] border border-[var(--pf-border)]'
                                : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pf-border)] pt-3">
                  <div
                    role="tablist"
                    aria-label="Filter by genre"
                    className="flex flex-wrap items-center gap-1.5"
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
                          className={`min-h-[38px] whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
                            active
                              ? 'bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                              : 'bg-[var(--pf-canvas)] text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                          }`}
                        >
                          {genre}
                        </button>
                      );
                    })}
                  </div>

                  <p className="font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                    Showing {filteredMovies.length} of {allMovies.length} full films
                  </p>
                </div>
              </div>

              {filteredMovies.length === 0 ? (
                <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-6 py-14 text-center">
                  <Film
                    className="mx-auto h-8 w-8 text-[var(--pf-text-muted)]"
                    aria-hidden="true"
                  />
                  <h2 className="mt-3 text-base font-semibold text-[var(--pf-text-ink)]">
                    No matching Tagalog movies
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--pf-text-muted)]">
                    Try another search term or reset your genre filters—or add a YouTube
                    full-movie link directly.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="min-h-[44px] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] hover:bg-[var(--pf-surface-subtle)]"
                    >
                      Reset Filters
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTabChange('submit')}
                      className="min-h-[44px] rounded-lg bg-[var(--pf-accent)] px-4 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] hover:bg-[var(--pf-accent-hover)]"
                    >
                      Add a YouTube Film
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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

      <footer className="mx-auto mt-8 max-w-7xl border-t border-[var(--pf-border)] px-4 py-6 text-xs text-[var(--pf-text-muted)] sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p>
            Pinoy Flix · Compiled directory of full-length Tagalog movies hosted on
            official YouTube studio channels.
          </p>
          <p>Watchlist, history, and custom entries stay stored locally on your device.</p>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--pf-border)] bg-[var(--pf-surface)] md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {(
            [
              { id: 'browse', label: 'Browse', Icon: Film },
              { id: 'watchlist', label: 'Watchlist', Icon: Bookmark },
              { id: 'history', label: 'History', Icon: Clock },
              { id: 'submit', label: 'Add Film', Icon: PlusSquare },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id && !selectedMovie;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabChange(id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[var(--pf-accent)]'
                    : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
