import { Bookmark, BookmarkCheck, Play } from 'lucide-react';
import { formatRuntime } from '../data/movies';
import type { TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface MovieCardProps {
  movie: TagalogMovie;
  isSaved: boolean;
  onPlay: (movie: TagalogMovie) => void;
  onToggleSave: (movieId: string) => void;
}

export function MovieCard({
  movie,
  isSaved,
  onPlay,
  onToggleSave,
}: MovieCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] transition-colors duration-150 hover:border-[var(--pf-accent)]">
      <button
        type="button"
        onClick={() => onPlay(movie)}
        className="relative aspect-video w-full overflow-hidden bg-[var(--pf-surface-subtle)] text-left active:scale-[0.99] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--pf-accent)]"
        aria-label={`Watch ${movie.title}`}
      >
        <MovieArtwork
          youtubeId={movie.youtubeId}
          posterUrl={movie.posterUrl}
          title={movie.title}
          fallbackArt={movie.fallbackArt}
          className="transition-transform duration-200 group-hover:scale-[1.03]"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]">
            <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
          </span>
        </span>
      </button>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--pf-text-muted)]">
            <span>{movie.genre}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{movie.year}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {formatRuntime(movie.runtimeMinutes)}
            </span>
          </p>

          <button
            type="button"
            onClick={() => onPlay(movie)}
            className="mt-1.5 block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
          >
            <h3 className="line-clamp-1 text-base font-semibold tracking-tight text-[var(--pf-text-ink)] transition-colors group-hover:text-[var(--pf-accent)]">
              {movie.title}
            </h3>
          </button>

          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--pf-text-muted)]">
            {movie.synopsis}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--pf-border)] pt-3">
          <span className="truncate text-xs font-medium text-[var(--pf-text-muted)]">
            {movie.channelName}
            {movie.restored ? ' · Restored' : ''}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(movie.id)}
              aria-label={
                isSaved
                  ? `Remove ${movie.title} from watchlist`
                  : `Save ${movie.title} to watchlist`
              }
              aria-pressed={isSaved}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
                isSaved
                  ? 'bg-[var(--pf-canvas)] text-[var(--pf-accent)]'
                  : 'text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]'
              }`}
            >
              {isSaved ? (
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onPlay(movie)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--pf-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-accent)] hover:text-[var(--pf-accent-contrast)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Watch</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
