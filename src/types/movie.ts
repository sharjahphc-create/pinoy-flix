export type MovieGenre =
  | 'All'
  | 'Romance'
  | 'Drama'
  | 'Comedy'
  | 'Action'
  | 'Horror';

export type SortOption = 'featured' | 'newest' | 'oldest' | 'title';

export type RuntimeFilter = 'over_1h' | 'over_2h' | 'all';

export type ActiveTab =
  | 'browse'
  | 'channels'
  | 'watchlist'
  | 'history'
  | 'settings'
  | 'submit';

export type ThemePreference = 'system' | 'light' | 'dark';

export type ChannelCategory = 'studio' | 'network' | 'indie';

export interface OfficialYouTubeChannel {
  id: string;
  name: string;
  category: ChannelCategory;
  handle?: string;
  channelId?: string;
  uploadsPlaylistId?: string;
  playlistIds?: Array<{ label: string; id: string }>;
  url: string;
  searchQuery?: string;
  matchKeywords: string[];
  highlights: string;
  note?: string;
}

export interface TagalogMovie {
  id: string;
  youtubeId: string;
  title: string;
  year: number;
  runtimeMinutes: number;
  genre: Exclude<MovieGenre, 'All'>;
  director: string;
  cast: string[];
  channelName: string;
  channelUrl: string;
  synopsis: string;
  restored?: boolean;
  posterUrl?: string;
  backdropUrl?: string;
  fallbackArt: string;
  isUserAdded?: boolean;
  addedAt?: string;
}

export interface WatchHistoryEntry {
  movieId: string;
  watchedAt: string;
}

export interface PlaybackProgress {
  currentSeconds: number;
  durationSeconds: number;
  updatedAt: string;
}
