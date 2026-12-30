import { useEffect, useState } from 'react';

export interface PopularActor {
  name: string;
  count: number;
}

interface ActorShelfProps {
  actors: PopularActor[];
  onSelectActor: (actorName: string) => void;
}

interface CachedPortraitMap {
  updatedAt: number;
  portraits: Record<string, string | null>;
}

const PORTRAIT_CACHE_KEY = 'pinoyflix_actor_portraits_v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function readCachedPortraits(): Record<string, string | null> {
  try {
    const raw = window.localStorage.getItem(PORTRAIT_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CachedPortraitMap;
    if (
      !parsed ||
      typeof parsed.updatedAt !== 'number' ||
      Date.now() - parsed.updatedAt > CACHE_TTL_MS ||
      !parsed.portraits
    ) {
      return {};
    }
    return parsed.portraits;
  } catch {
    return {};
  }
}

function writeCachedPortraits(portraits: Record<string, string | null>) {
  try {
    const payload: CachedPortraitMap = {
      updatedAt: Date.now(),
      portraits,
    };
    window.localStorage.setItem(PORTRAIT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function getInitials(name: string): string {
  const parts = name.replace(/\./g, '').split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) ?? 'PF').toUpperCase();
}

export function ActorShelf({ actors, onSelectActor }: ActorShelfProps) {
  const [portraits, setPortraits] = useState<Record<string, string | null>>(() =>
    typeof window !== 'undefined' ? readCachedPortraits() : {},
  );
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

  const actorKey = actors
    .slice(0, 30)
    .map((a) => a.name)
    .join(',');

  useEffect(() => {
    if (!actorKey) return;
    const names = actorKey.split(',').filter(Boolean);
    const missing = names.filter((n) => !(n in portraits));
    if (missing.length === 0) return;

    const controller = new AbortController();
    fetch(`/api/actor-portraits?names=${encodeURIComponent(missing.join(','))}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; portraits?: Record<string, string | null> } | null) => {
        if (!data?.portraits || controller.signal.aborted) return;
        setPortraits((prev) => {
          const next = { ...prev, ...data.portraits };
          if (data.configured) {
            writeCachedPortraits(next);
          }
          return next;
        });
      })
      .catch(() => {
        // Keep clean monogram fallback when offline or unavailable
      });

    return () => controller.abort();
    // Only refetch when the visible actor list changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actorKey]);

  if (actors.length === 0) return null;

  return (
    <section aria-label="Browse by star" className="space-y-3">
      <div>
        <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-xl">
          Browse by Star
        </h2>
        <p className="mt-0.5 text-xs text-[var(--pf-text-muted)]">
          Tap a Filipino actor to see all their full movies
        </p>
      </div>

      <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 sm:gap-4">
        {actors.slice(0, 30).map(({ name, count }) => {
          const url = portraits[name];
          const showImage = Boolean(url) && !failedUrls.has(url as string);
          return (
            <button
              key={name}
              type="button"
              onClick={() => onSelectActor(name)}
              className="group flex w-[92px] shrink-0 snap-start flex-col items-center text-center transition-transform active:scale-[0.97] sm:w-[104px]"
            >
              <span className="relative flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-full border border-[var(--pf-border)] bg-[var(--pf-surface)] transition-colors group-hover:border-[var(--pf-accent)] sm:h-[88px] sm:w-[88px]">
                {showImage ? (
                  <img
                    src={url as string}
                    alt={name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedUrls((prev) => {
                        const next = new Set(prev);
                        next.add(url as string);
                        return next;
                      })
                    }
                    className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.05]"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="font-display text-lg font-semibold text-[var(--pf-text-muted)] transition-colors group-hover:text-[var(--pf-accent)]"
                  >
                    {getInitials(name)}
                  </span>
                )}
              </span>

              <span className="mt-2 line-clamp-2 text-xs leading-tight font-semibold text-[var(--pf-text-ink)] transition-colors group-hover:text-[var(--pf-accent)]">
                {name}
              </span>
              <span className="mt-0.5 font-mono-tabular text-[11px] text-[var(--pf-text-muted)]">
                {count} {count === 1 ? 'film' : 'films'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
