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
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[var(--pf-surface-subtle)]">
        <button
          type="button"
          onClick={() => onPlay(movie)}
          className="block h-full w-full text-left active:scale-[0.99] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--pf-accent)]"
          aria-label={`Watch ${movie.title}`}
        >
          <MovieArtwork
            youtubeId={movie.youtubeId}
            posterUrl={movie.posterUrl}
            title={movie.title}
            fallbackArt={movie.fallbackArt}
            className="transition-transform duration-200 group-hover:scale-[1.03]"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]">
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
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
          className={`absolute top-2 right-2 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 backdrop-blur-sm transition-colors active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
            isSaved
              ? 'bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]'
              : 'bg-black/55 text-white hover:bg-black/75'
          }`}
        >
          {isSaved ? (
            <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <button
        type="button"
        onClick={() => onPlay(movie)}
        className="flex flex-1 flex-col justify-between p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--pf-accent)]"
      >
        <h3 className="line-clamp-1 text-sm font-semibold tracking-tight text-[var(--pf-text-ink)] transition-colors group-hover:text-[var(--pf-accent)]">
          {movie.title}
        </h3>

        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--pf-text-muted)]">
          <span className="font-mono-tabular">{movie.year}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {formatRuntime(movie.runtimeMinutes)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{movie.genre}</span>
        </p>
      </button>
    </article>
  );
}
