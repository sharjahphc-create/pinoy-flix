import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';
import { getYouTubeThumbnailUrl } from '../data/movies';

interface MovieArtworkProps {
  youtubeId: string;
  title: string;
  fallbackArt: string;
  posterUrl?: string;
  preferLocalFallback?: boolean;
  className?: string;
}

type ArtworkStage = 'poster' | 'youtube-sd' | 'youtube-hq' | 'local' | 'typographic';

function getInitialStage(
  posterUrl?: string,
  preferLocalFallback?: boolean,
): ArtworkStage {
  if (preferLocalFallback) return 'local';
  if (posterUrl) return 'poster';
  return 'youtube-sd';
}

export function MovieArtwork({
  youtubeId,
  title,
  fallbackArt,
  posterUrl,
  preferLocalFallback = false,
  className = '',
}: MovieArtworkProps) {
  const [stage, setStage] = useState<ArtworkStage>(() =>
    getInitialStage(posterUrl, preferLocalFallback),
  );

  useEffect(() => {
    setStage(getInitialStage(posterUrl, preferLocalFallback));
  }, [youtubeId, posterUrl, preferLocalFallback]);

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
      setStage('youtube-sd');
    } else if (stage === 'youtube-sd') {
      setStage('youtube-hq');
    } else if (stage === 'youtube-hq') {
      setStage('local');
    } else if (stage === 'local') {
      setStage('typographic');
    }
  };

  if (stage === 'typographic' || !src) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--pf-surface-subtle)] p-4 text-center text-[var(--pf-text-muted)] ${className}`}
      >
        <Film className="h-7 w-7 opacity-70" aria-hidden="true" />
        <span className="line-clamp-2 text-xs font-medium text-[var(--pf-text-ink)]">
          {title}
        </span>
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
