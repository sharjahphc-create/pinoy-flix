import type { ReactNode } from 'react';
import { ExternalLink, Filter, PlusSquare, Tv } from 'lucide-react';
import {
  CHANNEL_CATEGORY_LABELS,
  OFFICIAL_YOUTUBE_CHANNELS,
} from '../data/channels';
import type { ChannelCategory, TagalogMovie } from '../types/movie';

interface ChannelsViewProps {
  movies: TagalogMovie[];
  onFilterByChannel: (query: string) => void;
  onGoToSubmit: () => void;
  syncPanel?: ReactNode;
}

const CATEGORY_ORDER: ChannelCategory[] = ['studio', 'network', 'indie'];

function countMoviesForChannel(
  movies: TagalogMovie[],
  matchKeywords: string[],
): number {
  return movies.filter((movie) => {
    const haystack = `${movie.channelName} ${movie.channelUrl}`.toLowerCase();
    return matchKeywords.some((kw) => haystack.includes(kw));
  }).length;
}

export function ChannelsView({
  movies,
  onFilterByChannel,
  onGoToSubmit,
  syncPanel,
}: ChannelsViewProps) {
  return (
    <section aria-label="Official Studios" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--pf-border)] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
            Official Studios
          </h1>
          <p className="mt-1 max-w-[68ch] text-sm text-[var(--pf-text-muted)]">
            Browse full-length Filipino cinema by major studio, broadcast network,
            and independent archive.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToSubmit}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
        >
          <PlusSquare className="h-4 w-4" aria-hidden="true" />
          <span>Add Title</span>
        </button>
      </div>

      {syncPanel}

      {CATEGORY_ORDER.map((category) => {
        const meta = CHANNEL_CATEGORY_LABELS[category];
        const channels = OFFICIAL_YOUTUBE_CHANNELS.filter(
          (ch) => ch.category === category,
        );

        return (
          <div key={category} className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--pf-text-ink)]">
                {meta.title}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--pf-text-muted)]">
                {meta.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {channels.map((channel) => {
                const count = countMoviesForChannel(movies, channel.matchKeywords);

                return (
                  <article
                    key={channel.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-[var(--pf-text-ink)]">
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
                                <span>
                                  {count} {count === 1 ? 'film' : 'films'} in catalog
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] text-[var(--pf-accent)]">
                          <Tv className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-[var(--pf-text-muted)]">
                        {channel.highlights}
                      </p>

                      {channel.note && (
                        <p className="rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-xs text-[var(--pf-text-muted)]">
                          {channel.note}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <a
                        href={channel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Visit Studio</span>
                      </a>

                      {count > 0 && channel.searchQuery && (
                        <button
                          type="button"
                          onClick={() => onFilterByChannel(channel.searchQuery!)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--pf-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pf-accent)]"
                        >
                          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View in Catalog</span>
                        </button>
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
