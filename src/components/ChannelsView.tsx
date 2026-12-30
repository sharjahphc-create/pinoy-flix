import { ArrowRight, ExternalLink } from 'lucide-react';
import {
  CHANNEL_CATEGORY_LABELS,
  OFFICIAL_YOUTUBE_CHANNELS,
} from '../data/channels';
import type { ChannelCategory, TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface ChannelsViewProps {
  movies: TagalogMovie[];
  onFilterByChannel: (query: string) => void;
  onPlayMovie?: (movie: TagalogMovie) => void;
}

const CATEGORY_ORDER: ChannelCategory[] = ['studio', 'network', 'indie'];

function getMoviesForChannel(
  movies: TagalogMovie[],
  matchKeywords: string[],
): TagalogMovie[] {
  const matched = movies.filter((movie) => {
    const haystack = `${movie.channelName} ${movie.channelUrl}`.toLowerCase();
    return matchKeywords.some((kw) => haystack.includes(kw));
  });
  return [...matched].sort(
    (a, b) => Number(Boolean(b.posterUrl)) - Number(Boolean(a.posterUrl)),
  );
}

export function ChannelsView({
  movies,
  onFilterByChannel,
  onPlayMovie,
}: ChannelsViewProps) {
  return (
    <section aria-label="Official Studios" className="space-y-8">
      <div className="border-b border-[var(--pf-border)] pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
          Studios
        </h1>
        <p className="mt-1 max-w-[68ch] text-sm text-[var(--pf-text-muted)]">
          Explore full-length Filipino cinema by major studio, broadcast network,
          and independent archive.
        </p>
      </div>

      {CATEGORY_ORDER.map((category) => {
        const meta = CHANNEL_CATEGORY_LABELS[category];
        const channels = OFFICIAL_YOUTUBE_CHANNELS.filter(
          (ch) => ch.category === category,
        )
          .map((channel) => ({
            channel,
            studioMovies: getMoviesForChannel(movies, channel.matchKeywords),
          }))
          .sort((a, b) => b.studioMovies.length - a.studioMovies.length);

        return (
          <div key={category} className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-xl">
                {meta.title}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--pf-text-muted)] sm:text-sm">
                {meta.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {channels.map(({ channel, studioMovies }) => {
                const count = studioMovies.length;
                const previews = studioMovies.slice(0, 4);

                return (
                  <article
                    key={channel.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5 transition-colors hover:border-[var(--pf-accent)]/60"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-bold tracking-tight text-[var(--pf-text-ink)]">
                            {channel.name}
                          </h3>
                          <p className="mt-0.5 font-mono-tabular text-xs text-[var(--pf-text-muted)]">
                            {channel.handle ? (
                              <span>{channel.handle}</span>
                            ) : (
                              <span>Official archive</span>
                            )}
                            {count > 0 && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-[var(--pf-accent)]">
                                  {count} {count === 1 ? 'film' : 'films'}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <a
                          href={channel.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${channel.name} channel`}
                          title={`Visit ${channel.name}`}
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-text-muted)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      </div>

                      {previews.length > 0 && (
                        <div className="grid grid-cols-4 gap-2">
                          {previews.map((movie) => (
                            <button
                              key={movie.id}
                              type="button"
                              onClick={() =>
                                onPlayMovie
                                  ? onPlayMovie(movie)
                                  : channel.searchQuery
                                    ? onFilterByChannel(channel.searchQuery)
                                    : undefined
                              }
                              aria-label={`Play ${movie.title}`}
                              className="group relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[var(--pf-surface-subtle)] transition-transform active:scale-[0.97]"
                            >
                              <MovieArtwork
                                youtubeId={movie.youtubeId}
                                posterUrl={movie.posterUrl ?? movie.backdropUrl}
                                title={movie.title}
                                year={movie.year}
                                studio={movie.channelName}
                                fallbackArt={movie.fallbackArt}
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--pf-text-muted)] sm:text-sm">
                        {channel.highlights}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {count > 0 && channel.searchQuery ? (
                        <button
                          type="button"
                          onClick={() => onFilterByChannel(channel.searchQuery!)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] active:scale-[0.98]"
                        >
                          <span>
                            Browse {count} {count === 1 ? 'Film' : 'Films'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <a
                          href={channel.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
                        >
                          <span>Visit Studio</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
