import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  DRAMA_STILL_ART,
  HERO_BANNER_ART,
  ROMANCE_STILL_ART,
  THRILLER_STILL_ART,
  extractYouTubeId,
  formatRuntime,
  getYouTubeWatchUrl,
} from '../data/movies';
import {
  fetchApiConfigStatus,
  lookupMovieMetadata,
  searchYouTubeFullMovies,
  type ApiConfigStatus,
  type YouTubeSearchItem,
} from '../services/metadataLookup';
import type { MovieGenre, TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface SubmitMovieViewProps {
  existingYoutubeIds: Set<string>;
  onAddMovie: (movie: TagalogMovie) => void;
  onCancel: () => void;
}

const GENRES: Exclude<MovieGenre, 'All'>[] = [
  'Drama',
  'Romance',
  'Comedy',
  'Action',
  'Horror',
];

function getFallbackForGenre(genre: Exclude<MovieGenre, 'All'>): string {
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

export function SubmitMovieView({
  existingYoutubeIds,
  onAddMovie,
  onCancel,
}: SubmitMovieViewProps) {
  const [youtubeInput, setYoutubeInput] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('2020');
  const [runtimeMinutes, setRuntimeMinutes] = useState('110');
  const [genre, setGenre] = useState<Exclude<MovieGenre, 'All'>>('Drama');
  const [director, setDirector] = useState('');
  const [castInput, setCastInput] = useState('');
  const [channelName, setChannelName] = useState('');
  const [channelUrl, setChannelUrl] = useState<string | null>(null);
  const [synopsis, setSynopsis] = useState('');
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle');
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const lastFetchedIdRef = useRef<string | null>(null);

  const [apiStatus, setApiStatus] = useState<ApiConfigStatus | null>(null);
  const [ytQuery, setYtQuery] = useState('full tagalog movie');
  const [ytResults, setYtResults] = useState<YouTubeSearchItem[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);

  const parsedId = extractYouTubeId(youtubeInput);
  const isDuplicate = parsedId ? existingYoutubeIds.has(parsedId) : false;

  useEffect(() => {
    const controller = new AbortController();
    fetchApiConfigStatus(controller.signal)
      .then((status) => setApiStatus(status))
      .catch(() => {
        if (!controller.signal.aborted) {
          setApiStatus({ youtubeApiConfigured: false, tmdbApiConfigured: false });
        }
      });
    return () => controller.abort();
  }, []);

  const runMetadataLookup = useCallback(
    async (videoId: string, signal?: AbortSignal) => {
      setLookupStatus('loading');
      setLookupMessage('Fetching YouTube & film metadata...');
      try {
        const meta = await lookupMovieMetadata(videoId, signal);
        if (signal?.aborted) return;

        if (meta.title) setTitle(meta.title);
        if (meta.year) setYear(String(meta.year));
        if (meta.runtimeMinutes) setRuntimeMinutes(String(meta.runtimeMinutes));
        if (meta.genre) setGenre(meta.genre);
        if (meta.director) setDirector(meta.director);
        if (meta.cast.length > 0) setCastInput(meta.cast.join(', '));
        if (meta.channelName) setChannelName(meta.channelName);
        if (meta.channelUrl) setChannelUrl(meta.channelUrl);
        if (meta.synopsis) setSynopsis(meta.synopsis);
        setPosterUrl(meta.posterUrl ?? null);

        const sourceNames = meta.sources.map((s) => {
          if (s === 'youtube-oembed') return 'YouTube';
          if (s === 'youtube-data-api') return 'YouTube API';
          if (s === 'tmdb') return 'TMDB';
          if (s === 'wikipedia') return 'Wikipedia';
          return s;
        });

        setLookupStatus('success');
        setLookupMessage(
          sourceNames.length > 0
            ? `Auto-filled from ${sourceNames.join(' + ')}. Review or edit before saving.`
            : 'Metadata loaded.',
        );
      } catch (err) {
        if (signal?.aborted) return;
        setLookupStatus('error');
        setLookupMessage(
          err instanceof Error
            ? err.message
            : 'Could not auto-fill metadata. You can enter details manually.',
        );
      }
    },
    [],
  );

  useEffect(() => {
    if (!parsedId || isDuplicate) {
      if (!parsedId) {
        lastFetchedIdRef.current = null;
        setLookupStatus('idle');
        setLookupMessage(null);
      }
      return;
    }

    if (lastFetchedIdRef.current === parsedId) {
      return;
    }

    lastFetchedIdRef.current = parsedId;
    const controller = new AbortController();
    void runMetadataLookup(parsedId, controller.signal);
    return () => controller.abort();
  }, [parsedId, isDuplicate, runMetadataLookup]);

  const handleYouTubeSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setYtSearchError(null);
    setYtSearching(true);
    try {
      const results = await searchYouTubeFullMovies(ytQuery);
      setYtResults(results);
      if (results.length === 0) {
        setYtSearchError('No embeddable videos over 1 hour matched that search.');
      }
    } catch (err) {
      setYtSearchError(err instanceof Error ? err.message : 'YouTube search failed.');
    } finally {
      setYtSearching(false);
    }
  };

  const handleSelectSearchResult = (item: YouTubeSearchItem) => {
    setErrorMsg(null);
    setTitle(item.title);
    setChannelName(item.channelName);
    setRuntimeMinutes(String(item.runtimeMinutes));
    if (item.year) setYear(String(item.year));
    lastFetchedIdRef.current = null;
    setYoutubeInput(getYouTubeWatchUrl(item.youtubeId));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!parsedId) {
      setErrorMsg('Enter a valid YouTube movie URL or 11-character video ID.');
      return;
    }

    if (isDuplicate) {
      setErrorMsg('This YouTube movie is already compiled in your Pinoy Flix catalog.');
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Enter the movie title before saving.');
      return;
    }

    const parsedYear = Number.parseInt(year, 10);
    const safeYear =
      Number.isFinite(parsedYear) && parsedYear >= 1930 && parsedYear <= 2030
        ? parsedYear
        : new Date().getFullYear();

    const parsedRuntime = Number.parseInt(runtimeMinutes, 10);
    const safeRuntime =
      Number.isFinite(parsedRuntime) && parsedRuntime > 0 ? parsedRuntime : 105;

    const cleanCast = castInput
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);

    const newMovie: TagalogMovie = {
      id: `custom-${parsedId}-${Date.now()}`,
      youtubeId: parsedId,
      title: cleanTitle,
      year: safeYear,
      runtimeMinutes: safeRuntime,
      genre,
      director: director.trim() || 'Independent Release',
      cast: cleanCast.length > 0 ? cleanCast : ['Featured Filipino Cast'],
      channelName: channelName.trim() || 'YouTube Archive',
      channelUrl: channelUrl || getYouTubeWatchUrl(parsedId),
      synopsis:
        synopsis.trim() ||
        'User-compiled full-length Tagalog film hosted on YouTube.',
      posterUrl: posterUrl ?? undefined,
      fallbackArt: getFallbackForGenre(genre),
      isUserAdded: true,
      addedAt: new Date().toISOString(),
    };

    onAddMovie(newMovie);
  };

  const parsedRuntimePreview = Number.parseInt(runtimeMinutes, 10);

  return (
    <section
      aria-label="Compile a Tagalog movie from YouTube"
      className="mx-auto max-w-4xl space-y-6"
    >
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
          Add Full Tagalog Movie
        </h1>
        <p className="mt-2 max-w-[65ch] text-sm text-[var(--pf-text-muted)]">
          Paste a YouTube link to auto-fill title, channel, cast, director, runtime, and
          synopsis via YouTube and Wikipedia, then save it to your local catalog.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--pf-text-ink)]">
            Search YouTube for Movies Over 1 Hour
          </h2>
          {apiStatus && (
            <span className="text-xs text-[var(--pf-text-muted)]">
              {apiStatus.youtubeApiConfigured
                ? 'YouTube Data API connected'
                : 'Optional: set YOUTUBE_API_KEY to enable'}
            </span>
          )}
        </div>

        {apiStatus?.youtubeApiConfigured ? (
          <div className="mt-3 space-y-4">
            <form onSubmit={handleYouTubeSearch} className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--pf-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={ytQuery}
                  onChange={(e) => setYtQuery(e.target.value)}
                  placeholder="Search e.g. Star Cinema full movie..."
                  aria-label="Search YouTube for full Tagalog movies"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] py-2 pr-3 pl-10 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={ytSearching}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--pf-accent)] px-4 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] disabled:opacity-60"
              >
                {ytSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Search</span>
              </button>
            </form>

            {ytSearchError && (
              <p className="text-xs text-[var(--pf-warning)]">{ytSearchError}</p>
            )}

            {ytResults.length > 0 && (
              <ul className="divide-y divide-[var(--pf-border)] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)]">
                {ytResults.map((item) => {
                  const alreadyAdded = existingYoutubeIds.has(item.youtubeId);
                  return (
                    <li
                      key={item.youtubeId}
                      className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-24 shrink-0 rounded-md border border-[var(--pf-border)] object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--pf-text-ink)]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[var(--pf-text-muted)]">
                            <span>{item.channelName}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono-tabular">
                              {formatRuntime(item.runtimeMinutes)}
                            </span>
                            {item.year && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono-tabular">{item.year}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => handleSelectSearchResult(item)}
                        className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)] disabled:opacity-50"
                      >
                        {alreadyAdded ? 'Already Added' : 'Use Film'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-[var(--pf-text-muted)]">
            Direct YouTube search activates automatically when{' '}
            <span className="font-mono-tabular">YOUTUBE_API_KEY</span> is set in your
            environment. Right now, you can paste any YouTube movie URL below to auto-fill
            details from YouTube and Wikipedia with no API key required.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-6 lg:col-span-7"
        >
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-[var(--pf-danger)] bg-[var(--pf-surface-subtle)] p-3 text-sm text-[var(--pf-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="youtube-url"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              YouTube Video URL or ID
            </label>
            <div className="mt-1.5 flex items-stretch gap-2">
              <input
                id="youtube-url"
                type="text"
                required
                value={youtubeInput}
                onChange={(e) => setYoutubeInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="min-h-[44px] flex-1 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
              {parsedId && !isDuplicate && (
                <button
                  type="button"
                  disabled={lookupStatus === 'loading'}
                  onClick={() => {
                    void runMetadataLookup(parsedId);
                  }}
                  title="Re-fetch movie metadata"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] disabled:opacity-60"
                >
                  {lookupStatus === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Fetch Info</span>
                </button>
              )}
            </div>

            {youtubeInput.trim().length > 0 && (
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex items-center gap-1.5">
                  {parsedId && !isDuplicate ? (
                    <>
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-[var(--pf-success)]"
                        aria-hidden="true"
                      />
                      <span className="text-[var(--pf-success)]">
                        Detected video ID:{' '}
                        <span className="font-mono-tabular">{parsedId}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle
                        className="h-3.5 w-3.5 text-[var(--pf-warning)]"
                        aria-hidden="true"
                      />
                      <span className="text-[var(--pf-warning)]">
                        {isDuplicate
                          ? 'Already in your catalog'
                          : 'Waiting for a valid youtube.com or youtu.be link'}
                      </span>
                    </>
                  )}
                </div>

                {lookupMessage && (
                  <p
                    className={
                      lookupStatus === 'error'
                        ? 'text-[var(--pf-warning)]'
                        : 'text-[var(--pf-text-muted)]'
                    }
                  >
                    {lookupMessage}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="movie-title"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              Film Title
            </label>
            <input
              id="movie-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Heneral Luna"
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="movie-genre"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Genre
              </label>
              <select
                id="movie-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value as Exclude<MovieGenre, 'All'>)}
                className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2.5 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="movie-year"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Release Year
              </label>
              <input
                id="movie-year"
                type="number"
                min={1930}
                max={2030}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2.5 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="movie-runtime"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Runtime (mins)
              </label>
              <input
                id="movie-runtime"
                type="number"
                min={1}
                max={400}
                value={runtimeMinutes}
                onChange={(e) => setRuntimeMinutes(e.target.value)}
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2.5 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
              {Number.isFinite(parsedRuntimePreview) && parsedRuntimePreview <= 60 && (
                <p className="mt-1 text-[11px] text-[var(--pf-warning)]">
                  Hidden under &gt; 1 Hour filter
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="movie-director"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Director
              </label>
              <input
                id="movie-director"
                type="text"
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                placeholder="e.g. Jerrold Tarog"
                className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="movie-channel"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                YouTube Channel
              </label>
              <input
                id="movie-channel"
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="e.g. ABS-CBN Star Cinema"
                className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="movie-cast"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              Lead Cast (comma separated)
            </label>
            <input
              id="movie-cast"
              type="text"
              value={castInput}
              onChange={(e) => setCastInput(e.target.value)}
              placeholder="e.g. John Arcilla, Mon Confiado"
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="movie-synopsis"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              Synopsis
            </label>
            <textarea
              id="movie-synopsis"
              rows={3}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Brief overview of the story..."
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--pf-accent)] px-5 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Save to Catalog</span>
            </button>
          </div>
        </form>

        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--pf-text-ink)]">
              Catalog Entry Preview
            </h2>
            <div className="mt-4 overflow-hidden rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface-subtle)]">
              <div className="aspect-video w-full">
                {parsedId ? (
                  <MovieArtwork
                    youtubeId={parsedId}
                    posterUrl={posterUrl ?? undefined}
                    title={title.trim() || 'Preview Film'}
                    fallbackArt={getFallbackForGenre(genre)}
                  />
                ) : (
                  <img
                    src={getFallbackForGenre(genre)}
                    alt="Default cinema preview"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="bg-[var(--pf-surface)] p-4">
                <p className="text-xs text-[var(--pf-text-muted)]">
                  <span>{genre}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular">{year || '2020'}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{channelName.trim() || 'YouTube Archive'}</span>
                </p>
                <p className="mt-1.5 text-base font-semibold text-[var(--pf-text-ink)]">
                  {title.trim() || 'Untitled Tagalog Film'}
                </p>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[var(--pf-text-muted)]">
                  {synopsis.trim() ||
                    'Your compiled synopsis and YouTube stream link will appear here.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
