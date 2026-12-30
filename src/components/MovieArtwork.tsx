import { useState } from 'react';
import { Film } from 'lucide-react';
import { getYouTubeThumbnailUrl } from '../data/movies';

interface MovieArtworkProps {
  youtubeId: string;
  title: string;
  fallbackArt: string;
  preferLocalFallback?: boolean;
  className?: string;
}

export function MovieArtwork({
  youtubeId,
  title,
  fallbackArt,
  preferLocalFallback = false,
  className = '',
}: MovieArtworkProps) {
  const [stage, setStage] = useState<'youtube' | 'local' | 'typographic'>(
    preferLocalFallback ? 'local' : 'youtube',
  );

  const src =
    stage === 'youtube'
      ? getYouTubeThumbnailUrl(youtubeId)
      : stage === 'local'
        ? fallbackArt
        : '';

  const handleError = () => {
    if (stage === 'youtube') {
      setStage('local');
    } else if (stage === 'local') {
      setStage('typographic');
    }
  };

  if (stage === 'typographic') {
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
      alt={`${title} film frame`}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
