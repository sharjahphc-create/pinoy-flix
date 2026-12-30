import { useEffect, useState } from 'react';
import { getYouTubeThumbnailUrl } from '../data/movies';

interface MovieArtworkProps {
  youtubeId: string;
  title: string;
  fallbackArt: string;
  posterUrl?: string;
  year?: number;
  studio?: string;
  compact?: boolean;
  preferLocalFallback?: boolean;
  allowYouTubeThumbnail?: boolean;
  className?: string;
}

type ArtworkStage =
  | 'poster'
  | 'youtube-sd'
  | 'youtube-hq'
  | 'local'
  | 'typographic';

function getInitialStage(
  posterUrl?: string,
  preferLocalFallback?: boolean,
  allowYouTubeThumbnail?: boolean,
): ArtworkStage {
  if (preferLocalFallback) return 'local';
  if (posterUrl) return 'poster';
  if (allowYouTubeThumbnail) return 'youtube-sd';
  return 'typographic';
}

export function MovieArtwork({
  youtubeId,
  title,
  fallbackArt,
  posterUrl,
  year,
  studio,
  compact = false,
  preferLocalFallback = false,
  allowYouTubeThumbnail = false,
  className = '',
}: MovieArtworkProps) {
  const [stage, setStage] = useState<ArtworkStage>(() =>
    getInitialStage(posterUrl, preferLocalFallback, allowYouTubeThumbnail),
  );

  useEffect(() => {
    setStage(
      getInitialStage(posterUrl, preferLocalFallback, allowYouTubeThumbnail),
    );
  }, [youtubeId, posterUrl, preferLocalFallback, allowYouTubeThumbnail]);

  const src =
    stage === 'poster' && posterUrl
      ? posterUrl
      : stage === 'youtube-sd'
        ? `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/sddefault.jpg`
        : stage === 'youtube-hq'
          ? getYouTubeThumbnailUrl(youtubeId)
          : stage === 'local'
            ? fallbackArt
            : '';

  const handleError = () => {
    if (stage === 'poster') {
      setStage(allowYouTubeThumbnail ? 'youtube-sd' : 'typographic');
    } else if (stage === 'youtube-sd') {
      setStage('youtube-hq');
    } else if (stage === 'youtube-hq') {
      setStage('typographic');
    } else if (stage === 'local') {
      setStage('typographic');
    }
  };

  if (stage === 'typographic' || !src) {
    if (compact) {
      return (
        <div
          className={`flex h-full w-full flex-col justify-between border border-[var(--pf-border)] bg-[var(--pf-surface)] p-1.5 text-left ${className}`}
        >
          {year ? (
            <span className="font-mono-tabular text-[9px] leading-none font-medium text-[var(--pf-accent)]">
              {year}
            </span>
          ) : (
            <span aria-hidden="true" className="h-1 w-4 bg-[var(--pf-accent)]" />
          )}
          <p className="font-display line-clamp-3 text-[9px] leading-tight font-bold text-[var(--pf-text-ink)]">
            {title}
          </p>
        </div>
      );
    }

    return (
      <div
        className={`flex h-full w-full flex-col justify-between border border-[var(--pf-border)] bg-[var(--pf-surface)] p-3.5 text-left ${className}`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-medium tracking-wide text-[var(--pf-text-muted)]">
          <span className="truncate">{studio || 'Tagalog Cinema'}</span>
          {year ? (
            <span className="font-mono-tabular shrink-0 text-[var(--pf-accent)]">
              {year}
            </span>
          ) : null}
        </div>

        <p className="font-display line-clamp-4 text-base leading-snug font-bold tracking-tight text-balance text-[var(--pf-text-ink)] sm:text-lg">
          {title}
        </p>

        <div className="h-px w-8 bg-[var(--pf-accent)]" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} poster`}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
