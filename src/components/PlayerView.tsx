import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  FastForward,
  Info,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatRuntime,
  getYouTubeEmbedUrl,
  getYouTubeWatchUrl,
} from '../data/movies';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  fetchSponsorSegments,
  formatTimestamp,
  getCategoryLabel,
  type SponsorSegment,
} from '../services/sponsorBlock';
import type { TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface YouTubePlayerInstance {
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  seekTo?: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo?: () => void;
  pauseVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  destroy?: () => void;
}

interface YouTubeNamespace {
  Player: new (
    elementId: string,
    options: {
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    },
  ) => YouTubePlayerInstance;
  PlayerState?: {
    PLAYING: number;
  };
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YouTubeNamespace | null> | null = null;

function loadYouTubeIframeApi(): Promise<YouTubeNamespace | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const existingCallback = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => resolve(window.YT ?? null), 5000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (existingCallback) existingCallback();
      resolve(window.YT ?? null);
    };

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

interface PlayerViewProps {
  movie: TagalogMovie;
  relatedMovies: TagalogMovie[];
  isSaved: boolean;
  savedProgressSeconds?: number;
  onProgressUpdate: (
    movieId: string,
    currentSeconds: number,
    durationSeconds: number,
  ) => void;
  onToggleSave: (movieId: string) => void;
  onSelectMovie: (movie: TagalogMovie) => void;
  onSelectActor?: (actor: string) => void;
  onBack: () => void;
  onDeleteCustom?: (movieId: string) => void;
}

export function PlayerView({
  movie,
  relatedMovies,
  isSaved,
  savedProgressSeconds = 0,
  onProgressUpdate,
  onToggleSave,
  onSelectMovie,
  onSelectActor,
  onBack,
  onDeleteCustom,
}: PlayerViewProps) {
  const [showDetails, setShowDetails] = useLocalStorage<boolean>(
    'pinoyflix_player_details_v1',
    false,
  );
  const [sponsorBlockEnabled, setSponsorBlockEnabled] = useLocalStorage<boolean>(
    'pinoyflix_sponsorblock_v1',
    true,
  );
  const [segments, setSegments] = useState<SponsorSegment[]>([]);
  const [sbStatus, setSbStatus] = useState<'loading' | 'found' | 'none' | 'error'>(
    'loading',
  );
  const [lastSkippedLabel, setLastSkippedLabel] = useState<string | null>(null);
  const [playerReady, setPlayerReady] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(
    Math.max(movie.runtimeMinutes * 60, 0),
  );
  const [resumeNoticeSeconds, setResumeNoticeSeconds] = useState<number | null>(
    savedProgressSeconds >= 30 ? savedProgressSeconds : null,
  );

  const rawId = useId();
  const iframeDomId = `pf-yt-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}-${movie.youtubeId}`;
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const skippedUuidsRef = useRef<Set<string>>(new Set());
  const segmentsRef = useRef<SponsorSegment[]>([]);
  const sbEnabledRef = useRef<boolean>(sponsorBlockEnabled);
  const savedSecondsRef = useRef<number>(savedProgressSeconds);
  const hasResumedRef = useRef<boolean>(false);
  const onProgressUpdateRef = useRef(onProgressUpdate);

  segmentsRef.current = segments;
  sbEnabledRef.current = sponsorBlockEnabled;
  onProgressUpdateRef.current = onProgressUpdate;

  const baseEmbedUrl = getYouTubeEmbedUrl(movie.youtubeId);
  const embedUrl = `${baseEmbedUrl}${baseEmbedUrl.includes('?') ? '&' : '?'}autoplay=1`;
  const watchUrl = getYouTubeWatchUrl(movie.youtubeId);

  useEffect(() => {
    hasResumedRef.current = false;
    savedSecondsRef.current = savedProgressSeconds;
    setPlayerReady(false);
    setIsPlaying(false);
    setIsMuted(false);
    setCurrentTimeSec(savedProgressSeconds >= 30 ? savedProgressSeconds : 0);
    setDurationSec(Math.max(movie.runtimeMinutes * 60, 0));
    setResumeNoticeSeconds(
      savedProgressSeconds >= 30 ? savedProgressSeconds : null,
    );
    // Reset only when switching movies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movie.id]);

  useEffect(() => {
    const controller = new AbortController();
    setSbStatus('loading');
    setSegments([]);
    setLastSkippedLabel(null);
    skippedUuidsRef.current = new Set();

    fetchSponsorSegments(movie.youtubeId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setSegments(result.segments);
          setSbStatus(result.status);
        }
      })
      .catch(() => {
        // Ignore aborted fetches
      });

    return () => controller.abort();
  }, [movie.youtubeId]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | null = null;
    let lastSavedAt = 0;
    const readyFallbackTimer = window.setTimeout(() => {
      if (!cancelled) setPlayerReady(true);
    }, 3000);

    const recordProgress = (force = false) => {
      const player = playerRef.current;
      if (!player) return;
      const now = Date.now();
      const cur = player.getCurrentTime?.();
      const dur = player.getDuration?.();
      if (typeof cur === 'number' && Number.isFinite(cur) && cur >= 0) {
        setCurrentTimeSec(cur);
      }
      if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
        setDurationSec(dur);
      }
      if (!force && now - lastSavedAt < 4000) return;
      if (
        typeof cur === 'number' &&
        typeof dur === 'number' &&
        Number.isFinite(cur) &&
        Number.isFinite(dur) &&
        dur > 0 &&
        cur >= 5
      ) {
        lastSavedAt = now;
        onProgressUpdateRef.current(movie.id, cur, dur);
      }
    };

    const startPolling = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(() => {
        const player = playerRef.current;
        if (!player) return;
        recordProgress(false);

        if (typeof player.isMuted === 'function') {
          setIsMuted(Boolean(player.isMuted()));
        }

        if (!sbEnabledRef.current) return;
        const currentTime = player.getCurrentTime?.();
        if (typeof currentTime !== 'number' || !Number.isFinite(currentTime)) {
          return;
        }

        for (const seg of segmentsRef.current) {
          if (
            currentTime >= seg.start &&
            currentTime < seg.end - 0.5 &&
            !skippedUuidsRef.current.has(seg.uuid)
          ) {
            skippedUuidsRef.current.add(seg.uuid);
            player.seekTo?.(seg.end, true);
            setLastSkippedLabel(
              `Skipped ${getCategoryLabel(seg.category)} (${formatTimestamp(seg.start)}–${formatTimestamp(seg.end)})`,
            );
            break;
          }
        }
      }, 500);
    };

    loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !YT?.Player) return;
      const el = document.getElementById(iframeDomId);
      if (!el) return;

      playerRef.current = new YT.Player(iframeDomId, {
        events: {
          onReady: () => {
            if (cancelled) return;
            window.clearTimeout(readyFallbackTimer);
            setPlayerReady(true);
            const dur = playerRef.current?.getDuration?.() ?? 0;
            if (dur > 0) setDurationSec(dur);
            if (!hasResumedRef.current && savedSecondsRef.current >= 30) {
              if (!dur || savedSecondsRef.current < dur * 0.92) {
                playerRef.current?.seekTo?.(savedSecondsRef.current, true);
                hasResumedRef.current = true;
              }
            }
            playerRef.current?.playVideo?.();
            startPolling();
          },
          onStateChange: (event) => {
            if (cancelled) return;
            const playing = event.data === (YT.PlayerState?.PLAYING ?? 1);
            setIsPlaying(playing);
            if (playing) {
              setPlayerReady(true);
              startPolling();
            } else {
              recordProgress(true);
            }
          },
        },
      });
    });

    return () => {
      recordProgress(true);
      cancelled = true;
      window.clearTimeout(readyFallbackTimer);
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
      try {
        playerRef.current?.destroy?.();
      } catch {
        // Ignore player teardown errors
      }
      playerRef.current = null;
    };
  }, [iframeDomId, movie.id]);

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) {
      player.pauseVideo?.();
      setIsPlaying(false);
    } else {
      player.playVideo?.();
      setIsPlaying(true);
    }
  };

  const handleSeekRelative = (deltaSeconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    const base = player.getCurrentTime?.() ?? currentTimeSec;
    const dur = player.getDuration?.() ?? durationSec;
    const target = Math.max(0, dur > 0 ? Math.min(dur - 1, base + deltaSeconds) : base + deltaSeconds);
    player.seekTo?.(target, true);
    setCurrentTimeSec(target);
  };

  const handleToggleMute = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isMuted) {
      player.unMute?.();
      setIsMuted(false);
    } else {
      player.mute?.();
      setIsMuted(true);
    }
  };

  const handleStartOver = () => {
    hasResumedRef.current = true;
    savedSecondsRef.current = 0;
    playerRef.current?.seekTo?.(0, true);
    playerRef.current?.playVideo?.();
    setCurrentTimeSec(0);
    onProgressUpdate(movie.id, 0, Math.max(movie.runtimeMinutes * 60, 1));
    setResumeNoticeSeconds(null);
  };

  const handleManualJump = (seg: SponsorSegment) => {
    skippedUuidsRef.current.add(seg.uuid);
    playerRef.current?.seekTo?.(seg.end, true);
    setLastSkippedLabel(
      `Jumped past ${getCategoryLabel(seg.category)} to ${formatTimestamp(seg.end)}`,
    );
  };

  return (
    <section
      aria-label={`Now watching ${movie.title}`}
      className="pf-player-section flex flex-col gap-4 sm:gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onBack}
          className="pf-player-toolbar-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onToggleSave(movie.id)}
            className={`pf-player-toolbar-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
              isSaved
                ? 'border-[var(--pf-accent)] bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                : 'border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)] hover:bg-[var(--pf-surface-subtle)]'
            }`}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isSaved ? 'Saved' : 'Watchlist'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            aria-pressed={showDetails}
            className={`pf-player-toolbar-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
              showDetails
                ? 'border-[var(--pf-accent)] bg-[var(--pf-surface-subtle)] text-[var(--pf-accent)]'
                : 'border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)] hover:bg-[var(--pf-surface-subtle)]'
            }`}
          >
            {showDetails ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{showDetails ? 'Hide Details' : 'Details'}</span>
          </button>

          {movie.isUserAdded && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(movie.id)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-danger)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <div
          className={`pf-player-section flex flex-col gap-3 sm:gap-5 ${
            showDetails ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-black p-0 sm:p-1.5">
            <div className="pf-player-frame relative aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                id={iframeDomId}
                key={movie.youtubeId}
                src={embedUrl}
                title={movie.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
              {!playerReady && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-black"
                >
                  <MovieArtwork
                    youtubeId={movie.youtubeId}
                    posterUrl={movie.backdropUrl ?? movie.posterUrl}
                    title={movie.title}
                    fallbackArt={movie.fallbackArt}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex flex-col justify-end bg-black/50 p-5 sm:p-8">
                    <p className="text-xs font-medium text-neutral-200">
                      <span>{movie.genre}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{movie.year}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">
                        {formatRuntime(movie.runtimeMinutes)}
                      </span>
                    </p>
                    <p className="font-display mt-1 text-xl font-bold text-white sm:text-3xl">
                      {movie.title}
                    </p>
                    <p className="mt-2 text-xs text-neutral-300">
                      {savedProgressSeconds >= 30
                        ? `Resuming from ${formatTimestamp(savedProgressSeconds)}...`
                        : 'Starting movie...'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            aria-label="Playback controls"
            className="pf-player-controls flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-3 py-2.5 sm:gap-3 sm:px-4"
          >
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--pf-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {isPlaying ? 'Pause' : 'Play'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSeekRelative(-10)}
                  aria-label="Back 10 seconds"
                  className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 font-mono-tabular text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                >
                  −10s
                </button>

                <button
                  type="button"
                  onClick={() => handleSeekRelative(10)}
                  aria-label="Forward 10 seconds"
                  className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 font-mono-tabular text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                >
                  +10s
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                <span className="ml-1 font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                  {formatTimestamp(currentTimeSec)}
                  {durationSec > 0 ? ` / ${formatTimestamp(durationSec)}` : ''}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {currentTimeSec >= 10 && (
                  <button
                    type="button"
                    onClick={handleStartOver}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Start Over</span>
                  </button>
                )}

                {relatedMovies[0] && (
                  <button
                    type="button"
                    onClick={() => onSelectMovie(relatedMovies[0])}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                  >
                    <span>Next Film</span>
                    <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
          </div>

          {resumeNoticeSeconds !== null && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2.5 text-xs text-[var(--pf-text-ink)]"
            >
              <span className="font-mono-tabular">
                Resuming from {formatTimestamp(resumeNoticeSeconds)}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleStartOver}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-1 font-medium text-[var(--pf-text-ink)] hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Start Over</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResumeNoticeSeconds(null)}
                  className="text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {lastSkippedLabel && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2.5 text-xs text-[var(--pf-text-ink)]"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-[var(--pf-success)]"
                  aria-hidden="true"
                />
                <span>{lastSkippedLabel}</span>
              </span>
              <button
                type="button"
                onClick={() => setLastSkippedLabel(null)}
                className="text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]"
              >
                Dismiss
              </button>
            </div>
          )}

          {showDetails && (
            <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-6">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--pf-text-muted)]">
              <span>{movie.genre}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{movie.year}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {formatRuntime(movie.runtimeMinutes)}
              </span>
              {movie.restored && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[var(--pf-success)]">
                    Digitally Restored
                  </span>
                </>
              )}
              {movie.isUserAdded && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[var(--pf-accent)]">
                    Added by You
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
              {movie.title}
            </h1>

            <p className="mt-4 max-w-[72ch] text-[15px] leading-relaxed text-[var(--pf-text-ink)]">
              {movie.synopsis}
            </p>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[var(--pf-border)] pt-5 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-[var(--pf-text-muted)]">Director</dt>
                <dd className="mt-1 font-medium text-[var(--pf-text-ink)]">
                  {movie.director}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--pf-text-muted)]">Studio</dt>
                <dd className="mt-1 font-medium">
                  <a
                    href={movie.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--pf-accent)] hover:underline"
                  >
                    <span>{movie.channelName}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </dd>
                <dd className="mt-1">
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[var(--pf-text-muted)] hover:text-[var(--pf-accent)] hover:underline"
                  >
                    Open source video
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--pf-text-muted)]">Cast</dt>
                <dd className="mt-1 text-[var(--pf-text-ink)]">
                  {movie.cast.map((actor, index) => {
                    const isPlaceholder = /featured filipino cast/i.test(actor);
                    return (
                      <span key={`${actor}-${index}`}>
                        {onSelectActor && !isPlaceholder ? (
                          <button
                            type="button"
                            onClick={() => onSelectActor(actor)}
                            className="font-medium text-[var(--pf-accent)] hover:underline"
                          >
                            {actor}
                          </button>
                        ) : (
                          <span>{actor}</span>
                        )}
                        {index < movie.cast.length - 1 && (
                          <span aria-hidden="true">, </span>
                        )}
                      </span>
                    );
                  })}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-[var(--pf-border)] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 text-[var(--pf-accent)]"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-semibold text-[var(--pf-text-ink)]">
                    SponsorBlock Segment Skip (sponsor.ajay.app)
                  </h2>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={sponsorBlockEnabled}
                  onClick={() => setSponsorBlockEnabled((prev) => !prev)}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    sponsorBlockEnabled
                      ? 'border-[var(--pf-accent)] bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                      : 'border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                  }`}
                >
                  <span>Auto-Skip: {sponsorBlockEnabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {sbStatus === 'loading' ? (
                <p className="mt-3 text-xs text-[var(--pf-text-muted)]">
                  Checking SponsorBlock database for sponsor, promo, intro, and outro
                  timestamps...
                </p>
              ) : sbStatus === 'found' ? (
                <ul className="mt-3 divide-y divide-[var(--pf-border)] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)]">
                  {segments.map((seg) => (
                    <li
                      key={seg.uuid}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[var(--pf-text-ink)]">
                          {getCategoryLabel(seg.category)}
                        </span>
                        <span aria-hidden="true" className="text-[var(--pf-text-muted)]">
                          ·
                        </span>
                        <span className="font-mono-tabular text-[var(--pf-text-muted)]">
                          {formatTimestamp(seg.start)} – {formatTimestamp(seg.end)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleManualJump(seg)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--pf-border)] bg-[var(--pf-surface)] px-2.5 py-1 text-xs font-medium text-[var(--pf-text-ink)] hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                      >
                        <FastForward className="h-3 w-3" aria-hidden="true" />
                        <span>Skip to {formatTimestamp(seg.end)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : sbStatus === 'error' ? (
                <p className="mt-3 text-xs text-[var(--pf-warning)]">
                  Could not reach sponsor.ajay.app right now. Video playback continues
                  normally.
                </p>
              ) : (
                <p className="mt-3 text-xs text-[var(--pf-text-muted)]">
                  No community SponsorBlock segments have been submitted for this film yet.
                </p>
              )}

              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[var(--pf-text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  SponsorBlock skips in-video sponsor reads, studio promos, intros, and
                  outros when submitted by the community. YouTube&apos;s own pre-roll or
                  mid-roll platform ads still require a browser ad-blocker extension or
                  YouTube Premium.
                </span>
              </p>
            </div>
            </div>
          )}
        </div>

        {showDetails && (
          <aside className="lg:col-span-4">
          <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
            <div className="flex items-center justify-between border-b border-[var(--pf-border)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--pf-text-ink)]">
                Up Next in Pinoy Flix
              </h2>
              <span className="font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                {relatedMovies.length} films
              </span>
            </div>

            <ul className="mt-4 divide-y divide-[var(--pf-border)]">
              {relatedMovies.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onSelectMovie(item)}
                    className="group flex w-full items-start gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
                  >
                    <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md border border-[var(--pf-border)] bg-[var(--pf-surface-subtle)]">
                      <MovieArtwork
                        youtubeId={item.youtubeId}
                        posterUrl={item.backdropUrl}
                        title={item.title}
                        fallbackArt={item.fallbackArt}
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                        <Play className="h-4 w-4 fill-white text-white" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium text-[var(--pf-text-ink)] group-hover:text-[var(--pf-accent)]">
                        {item.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-[var(--pf-text-muted)]">
                        <span>{item.genre}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-tabular">{item.year}</span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--pf-text-muted)]">
                        {item.channelName}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
        )}
      </div>
    </section>
  );
}
