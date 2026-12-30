import { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TagalogMovie } from '../types/movie';
import { MovieCard } from './MovieCard';

interface PosterShelfProps {
  title: string;
  subtitle?: string;
  movies: TagalogMovie[];
  watchlistSet: Set<string>;
  onPlay: (movie: TagalogMovie) => void;
  onToggleSave: (movieId: string) => void;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  showStudioLabel?: boolean;
  isPreview?: boolean;
}

export function PosterShelf({
  title,
  subtitle,
  movies,
  watchlistSet,
  onPlay,
  onToggleSave,
  onSeeAll,
  seeAllLabel = 'See all',
  showStudioLabel = false,
  isPreview = true,
}: PosterShelfProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  if (movies.length === 0) return null;

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(el.clientWidth * 0.8, 320),
      behavior: 'smooth',
    });
  };

  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display truncate text-lg font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-[var(--pf-text-muted)]">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-[var(--pf-accent)] hover:underline"
            >
              <span>{seeAllLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <div className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              aria-label={`Scroll ${title} left`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              aria-label={`Scroll ${title} right`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 sm:gap-4"
      >
        {movies.map((movie) => (
          <div
            key={movie.id}
            className="w-[134px] shrink-0 snap-start sm:w-[162px] lg:w-[176px]"
          >
            <MovieCard
              movie={movie}
              isSaved={watchlistSet.has(movie.id)}
              subtitle={showStudioLabel ? movie.channelName : undefined}
              isPreview={isPreview}
              onPlay={onPlay}
              onToggleSave={onToggleSave}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
