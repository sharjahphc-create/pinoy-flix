import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  FastForward,
  Info,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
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
    ENDED: number;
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
  const [showDetails, setShowDetails] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [sponsorBlockEnabled, setSponsorBlockEnabled] = useLocalStorage<boolean>(
    'pinoyflix_sponsorblock_v1',
    true,
  );
  const [segments, setSegments] = useState<SponsorSegment[]>([]);
  const [sbStatus, setSbStatus] = useState<'loading' | 'found' | 'none' | 'error'>(
    'loading',
  );
  const [lastSkippedLabel, setLastSkippedLabel] = useState<string | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(
    Math.max(movie.runtimeMinutes * 60, 0),
  );
  const [dismissedUpNext, setDismissedUpNext] = useState(false);
  const [autoplayCancelled, setAutoplayCancelled] = useState(false);
  const [countdownSec, setCountdownSec] = useState(10);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const rawId = useId();
  const iframeDomId = `pf-yt-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}-${movie.youtubeId}`;
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const skippedUuidsRef = useRef<Set<string>>(new Set());
  const segmentsRef = useRef<SponsorSegment[]>([]);
  const sbEnabledRef = useRef<boolean>(sponsorBlockEnabled);
  const savedSecondsRef = useRef<number>(savedProgressSeconds);
  const hasResumedRef = useRef<boolean>(false);
  const onProgressUpdateRef = useRef(onProgressUpdate);
  const onSelectMovieRef = useRef(onSelectMovie);

  segmentsRef.current = segments;
  sbEnabledRef.current = sponsorBlockEnabled;
  onProgressUpdateRef.current = onProgressUpdate;
  onSelectMovieRef.current = onSelectMovie;

  const baseEmbedUrl = getYouTubeEmbedUrl(movie.youtubeId);
  const embedUrl = `${baseEmbedUrl}${baseEmbedUrl.includes('?') ? '&' : '?'}autoplay=1`;
  const watchUrl = getYouTubeWatchUrl(movie.youtubeId);
  const nextMovie = relatedMovies[0] ?? null;
  const moreRecommendations = relatedMovies.slice(1, 5);

  const remainingSeconds =
    durationSec > 0 ? Math.max(0, durationSec - currentTimeSec) : Infinity;
  const showNearEndCard =
    !isEnded &&
    !dismissedUpNext &&
    !showDetails &&
    Boolean(nextMovie) &&
    durationSec >= 120 &&
    currentTimeSec >= 30 &&
    remainingSeconds <= 45;

  const exitNativeFullscreen = useCallback(async () => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      orientation?.unlock?.();
    } catch {
      // Orientation unlock unsupported
    }
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore exit fullscreen error
      }
    }
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const el = shellRef.current;
    if (!el) return;

    if (document.fullscreenElement) {
      await exitNativeFullscreen();
      return;
    }

    try {
      await el.requestFullscreen?.();
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: 'landscape') => Promise<void>;
        };
        await orientation?.lock?.('landscape');
      } catch {
        // Landscape lock unsupported on iOS/desktop
      }
    } catch {
      // Stay in full-viewport cinema overlay fallback
    }
  }, [exitNativeFullscreen]);

  const handleBackClick = useCallback(() => {
    void exitNativeFullscreen();
    onBack();
  }, [exitNativeFullscreen, onBack]);

  // Lock background page scroll while fullscreen player is mounted
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Track native fullscreen changes and Escape key
  useEffect(() => {
    const handleFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDetails) {
          setShowDetails(false);
        } else if (!document.fullscreenElement) {
          onBack();
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDetails, onBack]);

  // Reset state when switching movies
  useEffect(() => {
    hasResumedRef.current = false;
    savedSecondsRef.current = savedProgressSeconds;
    setPlayerReady(false);
    setIsPlaying(false);
    setIsEnded(false);
    setIsMuted(false);
    setCurrentTimeSec(savedProgressSeconds >= 30 ? savedProgressSeconds : 0);
    setDurationSec(Math.max(movie.runtimeMinutes * 60, 0));
    setDismissedUpNext(false);
    setAutoplayCancelled(false);
    setCountdownSec(10);
    setShowDetails(false);
    // Reset only when switching movies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movie.id]);

  // Fetch SponsorBlock segments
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

  // YouTube IFrame API setup & progress polling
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
            const playingCode = YT.PlayerState?.PLAYING ?? 1;
            const endedCode = YT.PlayerState?.ENDED ?? 0;
            const playing = event.data === playingCode;
            setIsPlaying(playing);
            if (event.data === endedCode) {
              setIsEnded(true);
              setAutoplayCancelled(false);
              setCountdownSec(10);
              recordProgress(true);
            } else if (playing) {
              setIsEnded(false);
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

  // Autoplay countdown after the movie finishes
  useEffect(() => {
    if (!isEnded || autoplayCancelled || !nextMovie) return;
    if (countdownSec <= 0) {
      onSelectMovieRef.current(nextMovie);
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdownSec((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isEnded, autoplayCancelled, countdownSec, nextMovie]);

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) {
      player.pauseVideo?.();
      setIsPlaying(false);
    } else {
      setIsEnded(false);
      player.playVideo?.();
      setIsPlaying(true);
    }
  };

  const handleSeekRelative = (deltaSeconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    const base = player.getCurrentTime?.() ?? currentTimeSec;
    const dur = player.getDuration?.() ?? durationSec;
    const target = Math.max(
      0,
      dur > 0 ? Math.min(dur - 1, base + deltaSeconds) : base + deltaSeconds,
    );
    setIsEnded(false);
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
    setIsEnded(false);
    setDismissedUpNext(false);
    setAutoplayCancelled(false);
    setCountdownSec(10);
    playerRef.current?.seekTo?.(0, true);
    playerRef.current?.playVideo?.();
    setCurrentTimeSec(0);
    onProgressUpdate(movie.id, 0, Math.max(movie.runtimeMinutes * 60, 1));
  };

  const handleManualJump = (seg: SponsorSegment) => {
    skippedUuidsRef.current.add(seg.uuid);
    playerRef.current?.seekTo?.(seg.end, true);
    setLastSkippedLabel(
      `Jumped past ${getCategoryLabel(seg.category)} to ${formatTimestamp(seg.end)}`,
    );
  };

  return (
    <div
      ref={shellRef}
      role="region"
      aria-label={`Now watching ${movie.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
    >
      {/* Top Cinema Control Bar */}
      <header className="pt-safe px-safe flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-neutral-950/95 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/15 active:scale-[0.97]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display truncate text-sm font-semibold text-white sm:text-base">
              {movie.title}
            </h1>
            <p className="hidden truncate text-[11px] text-neutral-400 sm:block">
              <span>{movie.channelName}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono-tabular">{movie.year}</span>
              <span aria-hidden="true"> · </span>
              <span>{movie.genre}</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onToggleSave(movie.id)}
            aria-label={isSaved ? 'Remove from watchlist' : 'Save to watchlist'}
            aria-pressed={isSaved}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.97] ${
              isSaved
                ? 'border-[var(--pf-accent)] bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/15'
            }`}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            aria-pressed={showDetails}
            aria-label="Toggle movie details"
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.97] ${
              showDetails
                ? 'border-[var(--pf-accent)] bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/15'
            }`}
          >
            <Info className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Details</span>
          </button>

          {movie.isUserAdded && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(movie.id)}
              aria-label="Remove custom movie"
              className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-red-400 transition-colors hover:bg-white/15"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={
              isNativeFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
            }
            className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15 active:scale-[0.97]"
          >
            {isNativeFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Main Edge-to-Edge Video Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black">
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

        {/* Brief loading backdrop cover until player starts */}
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
              className="h-full w-full object-cover opacity-70"
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 p-6 text-center">
              <p className="font-display text-2xl font-bold text-white sm:text-4xl">
                {movie.title}
              </p>
              <p className="mt-2 text-xs text-neutral-300">
                <span>{movie.genre}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular">{movie.year}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular">
                  {formatRuntime(movie.runtimeMinutes)}
                </span>
              </p>
              <p className="mt-3 text-xs font-medium text-[var(--pf-accent)]">
                {savedProgressSeconds >= 30
                  ? `Resuming from ${formatTimestamp(savedProgressSeconds)}...`
                  : 'Starting movie...'}
              </p>
            </div>
          </div>
        )}

        {/* SponsorBlock skip toast */}
        {lastSkippedLabel && (
          <div
            role="status"
            className="absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/15 bg-neutral-950/90 px-3.5 py-2 text-xs text-white backdrop-blur-sm"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[var(--pf-success)]"
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{lastSkippedLabel}</span>
            <button
              type="button"
              onClick={() => setLastSkippedLabel(null)}
              aria-label="Dismiss notice"
              className="ml-1 text-neutral-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Near-End Floating Up Next Card (last 45 seconds before finish) */}
        {showNearEndCard && nextMovie && (
          <div className="px-safe absolute right-0 bottom-3 left-0 z-20 flex justify-end sm:right-4 sm:bottom-4 sm:left-auto sm:px-0">
            <div className="flex w-full max-w-sm items-center gap-3 rounded-2xl border border-white/15 bg-neutral-950/95 p-3 backdrop-blur-md">
              <div className="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
                <MovieArtwork
                  youtubeId={nextMovie.youtubeId}
                  posterUrl={nextMovie.posterUrl ?? nextMovie.backdropUrl}
                  title={nextMovie.title}
                  fallbackArt={nextMovie.fallbackArt}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[var(--pf-accent)]">
                  Up Next · {Math.ceil(remainingSeconds)}s left
                </p>
                <p className="truncate text-sm font-semibold text-white">
                  {nextMovie.title}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMovie(nextMovie)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--pf-accent)] px-3 py-1 text-xs font-semibold text-[var(--pf-accent-contrast)] hover:bg-[var(--pf-accent-hover)]"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Play Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedUpNext(true)}
                    className="min-h-[34px] px-2 text-xs text-neutral-300 hover:text-white"
                  >
                    Keep watching
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDismissedUpNext(true)}
                aria-label="Dismiss next film recommendation"
                className="self-start rounded-lg p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* YouTube-Style End-of-Movie Recommendations Overlay */}
        {isEnded && (
          <div
            role="dialog"
            aria-label="Recommended movies"
            className="absolute inset-0 z-30 flex flex-col justify-center overflow-y-auto bg-black/92 p-4 sm:p-8"
          >
            <div className="mx-auto w-full max-w-4xl space-y-6">
              {nextMovie && (
                <div className="flex flex-col gap-5 rounded-3xl border border-white/10 bg-neutral-900/90 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div className="mx-auto aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-2xl bg-neutral-800 sm:mx-0 sm:w-36">
                    <MovieArtwork
                      youtubeId={nextMovie.youtubeId}
                      posterUrl={nextMovie.posterUrl ?? nextMovie.backdropUrl}
                      title={nextMovie.title}
                      fallbackArt={nextMovie.fallbackArt}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <p className="text-xs font-semibold text-[var(--pf-accent)]">
                      {autoplayCancelled
                        ? 'Up Next'
                        : `Playing next in ${countdownSec}s`}
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {nextMovie.title}
                    </h2>
                    <p className="mt-1 text-xs text-neutral-400">
                      <span>{nextMovie.genre}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{nextMovie.year}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">
                        {formatRuntime(nextMovie.runtimeMinutes)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{nextMovie.channelName}</span>
                    </p>
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-neutral-300 sm:text-sm">
                      {nextMovie.synopsis}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                      <button
                        type="button"
                        onClick={() => onSelectMovie(nextMovie)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--pf-accent)] px-5 py-2 text-sm font-semibold text-[var(--pf-accent-contrast)] hover:bg-[var(--pf-accent-hover)]"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>Play Now</span>
                      </button>

                      {!autoplayCancelled && (
                        <button
                          type="button"
                          onClick={() => setAutoplayCancelled(true)}
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
                        >
                          Cancel Autoplay
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleStartOver}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Replay</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {moreRecommendations.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-semibold text-white sm:text-lg">
                    More Recommended
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                    {moreRecommendations.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectMovie(item)}
                        className="group text-left transition-transform active:scale-[0.98]"
                      >
                        <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-neutral-800">
                          <MovieArtwork
                            youtubeId={item.youtubeId}
                            posterUrl={item.posterUrl ?? item.backdropUrl}
                            title={item.title}
                            fallbackArt={item.fallbackArt}
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        </div>
                        <p className="mt-1.5 truncate text-xs font-semibold text-white group-hover:text-[var(--pf-accent)] sm:text-sm">
                          {item.title}
                        </p>
                        <p className="truncate font-mono-tabular text-[11px] text-neutral-400">
                          {item.year} · {item.genre}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Slide-Over Details Drawer (keeps fullscreen active) */}
        {showDetails && (
          <div
            className="absolute inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-xs"
            onClick={() => setShowDetails(false)}
          >
            <aside
              aria-label="Movie details"
              className="h-full w-full max-w-md overflow-y-auto border-l border-white/10 bg-[var(--pf-surface)] p-5 text-[var(--pf-text-ink)] sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[var(--pf-text-muted)]">
                    <span>{movie.genre}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">{movie.year}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">
                      {formatRuntime(movie.runtimeMinutes)}
                    </span>
                    {movie.restored && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-medium text-[var(--pf-success)]">
                          Restored
                        </span>
                      </>
                    )}
                  </p>
                  <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[var(--pf-text-ink)]">
                    {movie.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetails(false)}
                  aria-label="Close details"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[var(--pf-text-ink)]">
                {movie.synopsis}
              </p>

              <dl className="mt-5 space-y-3 border-t border-[var(--pf-border)] pt-4 text-xs">
                <div>
                  <dt className="text-[var(--pf-text-muted)]">Director</dt>
                  <dd className="mt-0.5 font-medium text-[var(--pf-text-ink)]">
                    {movie.director}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--pf-text-muted)]">Studio</dt>
                  <dd className="mt-0.5 font-medium">
                    <a
                      href={movie.channelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--pf-accent)] hover:underline"
                    >
                      <span>{movie.channelName}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <span className="mx-2 text-[var(--pf-text-muted)]">·</span>
                    <a
                      href={watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-normal text-[var(--pf-text-muted)] hover:text-[var(--pf-accent)] hover:underline"
                    >
                      Source video
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--pf-text-muted)]">Cast</dt>
                  <dd className="mt-0.5 leading-relaxed text-[var(--pf-text-ink)]">
                    {movie.cast.map((actor, index) => {
                      const isPlaceholder = /featured filipino cast/i.test(actor);
                      return (
                        <span key={`${actor}-${index}`}>
                          {onSelectActor && !isPlaceholder ? (
                            <button
                              type="button"
                              onClick={() => {
                                void exitNativeFullscreen();
                                onSelectActor(actor);
                              }}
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

              <div className="mt-5 border-t border-[var(--pf-border)] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pf-text-ink)]">
                    <ShieldCheck
                      className="h-4 w-4 text-[var(--pf-accent)]"
                      aria-hidden="true"
                    />
                    <span>SponsorBlock Auto-Skip</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sponsorBlockEnabled}
                    onClick={() => setSponsorBlockEnabled((prev) => !prev)}
                    className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                      sponsorBlockEnabled
                        ? 'border-[var(--pf-accent)] bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                        : 'border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-muted)]'
                    }`}
                  >
                    {sponsorBlockEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {sbStatus === 'found' && segments.length > 0 && (
                  <ul className="mt-3 divide-y divide-[var(--pf-border)] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)]">
                    {segments.map((seg) => (
                      <li
                        key={seg.uuid}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <span>
                          {getCategoryLabel(seg.category)} ·{' '}
                          <span className="font-mono-tabular text-[var(--pf-text-muted)]">
                            {formatTimestamp(seg.start)}–{formatTimestamp(seg.end)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleManualJump(seg)}
                          className="inline-flex items-center gap-1 text-[var(--pf-accent)] hover:underline"
                        >
                          <FastForward className="h-3 w-3" aria-hidden="true" />
                          <span>Skip</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {relatedMovies.length > 0 && (
                <div className="mt-5 border-t border-[var(--pf-border)] pt-4">
                  <h3 className="text-xs font-semibold text-[var(--pf-text-muted)]">
                    Up Next
                  </h3>
                  <ul className="mt-2.5 divide-y divide-[var(--pf-border)]">
                    {relatedMovies.map((item) => (
                      <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => onSelectMovie(item)}
                          className="group flex w-full items-center gap-3 text-left"
                        >
                          <div className="aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-lg bg-[var(--pf-surface-subtle)]">
                            <MovieArtwork
                              youtubeId={item.youtubeId}
                              posterUrl={item.posterUrl ?? item.backdropUrl}
                              title={item.title}
                              fallbackArt={item.fallbackArt}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[var(--pf-text-ink)] group-hover:text-[var(--pf-accent)]">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-[var(--pf-text-muted)]">
                              {item.genre} · {item.year} · {item.channelName}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        )}
      </div>

      {/* Bottom Compact Playback Control Bar */}
      <footer
        aria-label="Playback controls"
        className="pb-safe px-safe flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-neutral-950/95 py-2 sm:px-5"
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--pf-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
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
            className="inline-flex min-h-[40px] items-center rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono-tabular text-xs font-medium text-white hover:bg-white/15"
          >
            −10s
          </button>

          <button
            type="button"
            onClick={() => handleSeekRelative(10)}
            aria-label="Forward 10 seconds"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono-tabular text-xs font-medium text-white hover:bg-white/15"
          >
            +10s
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <span className="ml-1 font-mono-tabular text-xs text-neutral-300">
            {formatTimestamp(currentTimeSec)}
            {durationSec > 0 ? ` / ${formatTimestamp(durationSec)}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {currentTimeSec >= 10 && (
            <button
              type="button"
              onClick={handleStartOver}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Start Over</span>
            </button>
          )}

          {nextMovie && (
            <button
              type="button"
              onClick={() => onSelectMovie(nextMovie)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15"
            >
              <span>Next Film</span>
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
