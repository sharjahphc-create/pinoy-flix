export type MovieGenre =
  | 'All'
  | 'Romance'
  | 'Drama'
  | 'Comedy'
  | 'Action'
  | 'Horror';

export type SortOption = 'featured' | 'newest' | 'oldest' | 'title';

export type RuntimeFilter = 'over_1h' | 'over_2h' | 'all';

export type ActiveTab = 'browse' | 'watchlist' | 'history' | 'submit';

export type ThemePreference = 'system' | 'light' | 'dark';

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
  fallbackArt: string;
  isUserAdded?: boolean;
  addedAt?: string;
}

export interface WatchHistoryEntry {
  movieId: string;
  watchedAt: string;
}
