import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Play,
  Trash2,
} from 'lucide-react';
import {
  formatRuntime,
  getYouTubeEmbedUrl,
  getYouTubeWatchUrl,
} from '../data/movies';
import type { TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface PlayerViewProps {
  movie: TagalogMovie;
  relatedMovies: TagalogMovie[];
  isSaved: boolean;
  onToggleSave: (movieId: string) => void;
  onSelectMovie: (movie: TagalogMovie) => void;
  onBack: () => void;
  onDeleteCustom?: (movieId: string) => void;
}

export function PlayerView({
  movie,
  relatedMovies,
  isSaved,
  onToggleSave,
  onSelectMovie,
  onBack,
  onDeleteCustom,
}: PlayerViewProps) {
  const embedUrl = getYouTubeEmbedUrl(movie.youtubeId);
  const watchUrl = getYouTubeWatchUrl(movie.youtubeId);

  return (
    <section aria-label={`Now watching ${movie.title}`} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Catalog</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleSave(movie.id)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)] ${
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
            <span>{isSaved ? 'Saved in Watchlist' : 'Save to Watchlist'}</span>
          </button>

          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
          >
            <span>Open on YouTube</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>

          {movie.isUserAdded && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(movie.id)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-danger)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-[var(--pf-border)] bg-black">
            <div className="aspect-video w-full">
              <iframe
                key={movie.youtubeId}
                src={embedUrl}
                title={`${movie.title} — Full Tagalog Movie on YouTube`}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>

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
                  <span className="text-[var(--pf-success)] font-medium">
                    Digitally Restored
                  </span>
                </>
              )}
              {movie.isUserAdded && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--pf-accent)] font-medium">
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
                <dt className="text-xs text-[var(--pf-text-muted)]">
                  Hosted on YouTube by
                </dt>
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
              </div>
              <div>
                <dt className="text-xs text-[var(--pf-text-muted)]">Cast</dt>
                <dd className="mt-1 text-[var(--pf-text-ink)]">
                  {movie.cast.join(', ')}
                </dd>
              </div>
            </dl>

            <p className="mt-5 border-t border-[var(--pf-border)] pt-4 text-xs text-[var(--pf-text-muted)]">
              Playback is streamed directly from YouTube. If a rights holder restricts
              embedded playback on external sites, use Open on YouTube above to watch
              the full film on youtube.com.
            </p>
          </div>
        </div>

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
      </div>
    </section>
  );
}
