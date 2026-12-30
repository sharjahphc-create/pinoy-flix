import type { MovieGenre } from '../types/movie';

export interface MovieMetadataResult {
  youtubeId: string;
  title: string;
  year: number | null;
  runtimeMinutes: number | null;
  genre: Exclude<MovieGenre, 'All'> | null;
  director: string | null;
  cast: string[];
  channelName: string | null;
  channelUrl: string | null;
  synopsis: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  sources: string[];
}

export interface ApiConfigStatus {
  youtubeApiConfigured: boolean;
  tmdbApiConfigured: boolean;
}

export interface YouTubeSearchItem {
  youtubeId: string;
  title: string;
  rawTitle: string;
  channelName: string;
  year: number | null;
  runtimeMinutes: number;
  thumbnailUrl: string;
}

export async function lookupMovieMetadata(
  youtubeId: string,
  signal?: AbortSignal,
): Promise<MovieMetadataResult> {
  const response = await fetch(
    `/api/metadata?youtubeId=${encodeURIComponent(youtubeId)}`,
    { signal },
  );

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(payload?.error || 'Could not fetch movie metadata.');
  }

  return (await response.json()) as MovieMetadataResult;
}

export async function fetchApiConfigStatus(
  signal?: AbortSignal,
): Promise<ApiConfigStatus> {
  const response = await fetch('/api/config/status', { signal });
  if (!response.ok) {
    return { youtubeApiConfigured: false, tmdbApiConfigured: false };
  }
  return (await response.json()) as ApiConfigStatus;
}

export async function searchYouTubeFullMovies(
  query: string,
  signal?: AbortSignal,
): Promise<YouTubeSearchItem[]> {
  const response = await fetch(
    `/api/youtube/search?q=${encodeURIComponent(query)}`,
    { signal },
  );

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(payload?.error || 'Could not search YouTube.');
  }

  const data = (await response.json()) as { results?: YouTubeSearchItem[] };
  return Array.isArray(data.results) ? data.results : [];
}
