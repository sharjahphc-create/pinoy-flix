import { useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
} from 'lucide-react';
import { formatRuntime } from '../data/movies';
import type { PlaybackProgress, TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

export interface HeroSlide {
  movie: TagalogMovie;
  progress?: PlaybackProgress;
}

interface HeroCarouselProps {
  slides: HeroSlide[];
  watchlistSet: Set<string>;
  onPlay: (movie: TagalogMovie) => void;
  onShowDetails: (movie: TagalogMovie) => void;
  onToggleSave: (movieId: string) => void;
}

export function HeroCarousel({
  slides,
  watchlistSet,
  onPlay,
  onShowDetails,
  onToggleSave,
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  if (slides.length === 0) return null;

  const safeIndex = activeIndex % slides.length;
  const current = slides[safeIndex];
  const { movie, progress } = current;
  const isSaved = watchlistSet.has(movie.id);

  const progressPct =
    progress && progress.durationSeconds > 0 && progress.currentSeconds >= 30
      ? Math.min(
          99,
          Math.max(
            1,
            Math.round((progress.currentSeconds / progress.durationSeconds) * 100),
          ),
        )
      : 0;

  const goTo = (nextIdx: number) => {
    setActiveIndex((nextIdx + slides.length) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || slides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 48) return;
    goTo(deltaX < 0 ? safeIndex + 1 : safeIndex - 1);
  };

  const kickerLabel =
    progressPct > 0
      ? 'Continue Watching'
      : movie.restored
        ? 'Digitally Restored'
        : 'Featured Film';

  return (
    <section aria-label="Featured movies" className="space-y-3.5">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative overflow-hidden rounded-3xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5 sm:p-7 lg:p-8"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8 lg:gap-10">
          {/* Uncropped 2:3 vertical poster showcase */}
          <button
            type="button"
            onClick={() => onPlay(movie)}
            aria-label={`Play ${movie.title}`}
            className="group relative mx-auto block aspect-[2/3] w-[62%] max-w-[232px] shrink-0 overflow-hidden rounded-2xl bg-[var(--pf-surface-subtle)] transition-transform duration-150 active:scale-[0.98] sm:mx-0 sm:w-[196px] sm:max-w-none lg:w-[220px]"
          >
            <MovieArtwork
              youtubeId={movie.youtubeId}
              posterUrl={movie.posterUrl ?? movie.backdropUrl}
              title={movie.title}
              year={movie.year}
              studio={movie.channelName}
              fallbackArt={movie.fallbackArt}
              className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
            />
            {progressPct > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0 bottom-0 left-0 h-1 bg-black/55"
              >
                <span
                  className="block h-full bg-[var(--pf-accent)]"
                  style={{ width: `${progressPct}%` }}
                />
              </span>
            )}
          </button>

          {/* Details & balanced single-row action bar */}
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-[var(--pf-accent)]">
              {kickerLabel}
            </p>

            <h1 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-balance text-[var(--pf-text-ink)] sm:text-3xl lg:text-4xl">
              {movie.title}
            </h1>

            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--pf-text-muted)] sm:text-sm">
              <span>{movie.channelName}</span>
              <span aria-hidden="true">·</span>
              {progressPct > 0 ? (
                <span className="font-mono-tabular">
                  {progressPct}% watched
                </span>
              ) : (
                <>
                  {movie.year > 0 && (
                    <>
                      <span className="font-mono-tabular">{movie.year}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-mono-tabular">
                    {formatRuntime(movie.runtimeMinutes)}
                  </span>
                </>
              )}
              <span className="hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline">{movie.genre}</span>
            </p>

            <p className="mt-3 hidden max-w-[54ch] text-sm leading-relaxed text-[var(--pf-text-muted)] sm:line-clamp-3">
              {movie.synopsis}
            </p>

            <div className="mt-4 flex items-center gap-2.5 sm:mt-6 sm:max-w-md">
              <button
                type="button"
                onClick={() => onPlay(movie)}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--pf-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] active:scale-[0.98] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>{progressPct > 0 ? 'Resume' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={() => onShowDetails(movie)}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)] active:scale-[0.98] whitespace-nowrap"
              >
                <Info className="h-4 w-4" aria-hidden="true" />
                <span>Details</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(movie.id)}
                aria-label={
                  isSaved
                    ? `Remove ${movie.title} from watchlist`
                    : `Save ${movie.title} to watchlist`
                }
                aria-pressed={isSaved}
                className={`inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border transition-colors active:scale-[0.96] ${
                  isSaved
                    ? 'border-[var(--pf-accent)] bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
                    : 'border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]'
                }`}
              >
                {isSaved ? (
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Desktop slide arrow controls */}
        {slides.length > 1 && (
          <div className="absolute top-4 right-4 hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => goTo(safeIndex - 1)}
              aria-label="Previous featured movie"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goTo(safeIndex + 1)}
              aria-label="Next featured movie"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Pagination dots */}
      {slides.length > 1 && (
        <div
          role="tablist"
          aria-label="Featured slides"
          className="flex items-center justify-center gap-1.5"
        >
          {slides.map((slide, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={slide.movie.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Show featured movie ${idx + 1}: ${slide.movie.title}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all duration-150 ${
                  active
                    ? 'w-6 bg-[var(--pf-accent)]'
                    : 'w-2 bg-[var(--pf-border)] hover:bg-[var(--pf-text-muted)]'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
