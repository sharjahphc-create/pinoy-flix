import { useEffect, useRef } from 'react';
import { Bookmark, BookmarkCheck, Play, Share2, X } from 'lucide-react';
import { formatRuntime } from '../data/movies';
import type { TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface MovieDetailsSheetProps {
  movie: TagalogMovie;
  isSaved: boolean;
  progressPercent?: number;
  similarMovies?: TagalogMovie[];
  onPlay: (movie: TagalogMovie) => void;
  onToggleSave: (movieId: string) => void;
  onSelectActor: (actor: string) => void;
  onSelectMovie?: (movie: TagalogMovie) => void;
  onShare?: (movie: TagalogMovie) => void;
  onClose: () => void;
}

export function MovieDetailsSheet({
  movie,
  isSaved,
  progressPercent = 0,
  similarMovies = [],
  onPlay,
  onToggleSave,
  onSelectActor,
  onSelectMovie,
  onShare,
  onClose,
}: MovieDetailsSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (sheetRef.current) {
      sheetRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [movie.id]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="movie-details-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className="max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl border-t border-[var(--pf-border)] bg-[var(--pf-surface)] px-5 pt-3 pb-safe sm:max-w-lg sm:rounded-3xl sm:border sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--pf-border)] sm:hidden"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-4">
            <div className="aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--pf-surface-subtle)] sm:w-24">
              <MovieArtwork
                youtubeId={movie.youtubeId}
                posterUrl={movie.posterUrl ?? movie.backdropUrl}
                title={movie.title}
                year={movie.year}
                studio={movie.channelName}
                fallbackArt={movie.fallbackArt}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 pt-0.5">
              <h2
                id="movie-details-title"
                className="font-display text-xl font-bold tracking-tight text-balance text-[var(--pf-text-ink)] sm:text-2xl"
              >
                {movie.title}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--pf-text-muted)]">
                <span>{movie.genre}</span>
                {movie.year > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{movie.year}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {formatRuntime(movie.runtimeMinutes)}
                </span>
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--pf-text-muted)]">
                {movie.channelName}
                {movie.restored ? ' · Digitally Restored' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close movie details"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onPlay(movie);
            }}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--pf-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>
              {progressPercent > 0 ? `Resume (${progressPercent}%)` : 'Play'}
            </span>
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
            className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors active:scale-[0.98] ${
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
            <span>{isSaved ? 'Saved' : 'My List'}</span>
          </button>

          {onShare && (
            <button
              type="button"
              onClick={() => onShare(movie)}
              aria-label={`Share ${movie.title}`}
              className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)] active:scale-[0.96]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[var(--pf-text-ink)]">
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
            <dt className="text-[var(--pf-text-muted)]">Cast</dt>
            <dd className="mt-0.5 leading-relaxed text-[var(--pf-text-ink)]">
              {movie.cast.map((actor, index) => {
                const isPlaceholder = /featured filipino cast/i.test(actor);
                return (
                  <span key={`${actor}-${index}`}>
                    {!isPlaceholder ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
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

        {similarMovies.length > 0 && onSelectMovie && (
          <div className="mt-6 border-t border-[var(--pf-border)] pt-4 pb-2 sm:pb-0">
            <h3 className="text-xs font-semibold tracking-wide text-[var(--pf-text-muted)] uppercase">
              More Like This
            </h3>
            <div className="mt-3 grid grid-cols-4 gap-2.5">
              {similarMovies.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectMovie(item)}
                  className="group flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-[var(--pf-surface-subtle)]">
                    <MovieArtwork
                      youtubeId={item.youtubeId}
                      posterUrl={item.posterUrl ?? item.backdropUrl}
                      title={item.title}
                      year={item.year}
                      studio={item.channelName}
                      compact
                      fallbackArt={item.fallbackArt}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                    />
                  </div>
                  <span className="mt-1.5 line-clamp-1 text-[11px] font-medium text-[var(--pf-text-ink)] group-hover:text-[var(--pf-accent)]">
                    {item.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
