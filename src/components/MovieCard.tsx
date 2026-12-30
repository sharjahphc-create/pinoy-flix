import { Bookmark, BookmarkCheck, Play } from 'lucide-react';
import { formatRuntime } from '../data/movies';
import type { TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface MovieCardProps {
  movie: TagalogMovie;
  isSaved: boolean;
  progressPercent?: number;
  subtitle?: string;
  isPreview?: boolean;
  onPlay: (movie: TagalogMovie) => void;
  onToggleSave: (movieId: string) => void;
}

export function MovieCard({
  movie,
  isSaved,
  progressPercent = 0,
  subtitle,
  isPreview = false,
  onPlay,
  onToggleSave,
}: MovieCardProps) {
  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-[var(--pf-surface-subtle)]">
        <button
          type="button"
          onClick={() => onPlay(movie)}
          className="block h-full w-full text-left transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
          aria-label={
            isPreview
              ? `View details for ${movie.title}`
              : `Watch ${movie.title}`
          }
        >
          <MovieArtwork
            youtubeId={movie.youtubeId}
            posterUrl={movie.posterUrl ?? movie.backdropUrl}
            title={movie.title}
            year={movie.year}
            studio={movie.channelName}
            fallbackArt={movie.fallbackArt}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
          {!isPreview && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--pf-accent)] text-[var(--pf-accent-contrast)]">
                <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
              </span>
            </span>
          )}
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
          className={`absolute top-2 right-2 inline-flex h-9 w-9 items-center justify-center rounded-xl backdrop-blur-xs transition-colors active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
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

        {progressPercent > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-0 bottom-0 left-0 h-1 bg-black/55"
          >
            <span
              className="block h-full bg-[var(--pf-accent)]"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            />
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => onPlay(movie)}
        className="mt-2.5 flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
      >
        <h3 className="line-clamp-1 text-sm font-semibold tracking-tight text-[var(--pf-text-ink)] transition-colors group-hover:text-[var(--pf-accent)]">
          {movie.title}
        </h3>

        <p className="mt-0.5 truncate text-[11px] text-[var(--pf-text-muted)]">
          {subtitle ? (
            subtitle
          ) : (
            <>
              {movie.year > 0 && (
                <>
                  <span className="font-mono-tabular">{movie.year}</span>
                  <span aria-hidden="true"> · </span>
                </>
              )}
              <span className="font-mono-tabular">
                {formatRuntime(movie.runtimeMinutes)}
              </span>
            </>
          )}
        </p>
      </button>
    </article>
  );
}
