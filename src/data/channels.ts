import type { ChannelCategory, OfficialYouTubeChannel } from '../types/movie';

export const CHANNEL_CATEGORY_LABELS: Record<
  ChannelCategory,
  { title: string; subtitle: string }
> = {
  studio: {
    title: 'Major Studio & Film Production Channels',
    subtitle:
      'Official studio archives hosting licensed full-length Filipino films, classics, and restored releases.',
  },
  network: {
    title: 'TV Network & Cable Movie Channels',
    subtitle:
      'Broadcast and cable movie homes offering curated marathons, 4K restorations, and full features.',
  },
  indie: {
    title: 'Independent & Niche Channels',
    subtitle:
      'Director-run releases and classic comedy archives that periodically share full Tagalog films.',
  },
};

export const OFFICIAL_YOUTUBE_CHANNELS: OfficialYouTubeChannel[] = [
  {
    id: 'abs-cbn-star-cinema',
    name: 'ABS-CBN Star Cinema',
    category: 'studio',
    handle: '@ABSstarcinema',
    channelId: 'UC1D36wr10qyCfisHulZ5G8Q',
    url: 'https://www.youtube.com/@ABSstarcinema',
    searchQuery: 'ABS-CBN Star Cinema',
    matchKeywords: ['star cinema', 'absstarcinema'],
    highlights:
      'Hundreds of full-length modern rom-coms, dramas, Star Cinema/Black Sheep hits, and digitally restored classics. Many include English subtitles.',
  },
  {
    id: 'viva-films',
    name: 'VIVA Films',
    category: 'studio',
    handle: '@VIVAFilms',
    uploadsPlaylistId: 'UUNP49xH_JCwxHIfKdN8dCQw',
    playlistIds: [
      { label: 'Uploads Playlist', id: 'UUNP49xH_JCwxHIfKdN8dCQw' },
      { label: 'Top 10 Playlist', id: 'PL909iyocC7rQCDTXqwXibfuQWMNZXbAQZ' },
    ],
    url: 'https://www.youtube.com/@VIVAFilms',
    searchQuery: 'VIVA Films',
    matchKeywords: ['viva films', 'vivafilms', 'viva'],
    highlights:
      '1980s/90s action (e.g., Fernando Poe Jr.), classic comedies, modern dramas, and remakes (Miracle in Cell No. 7, Unforgettable), often with English subtitles.',
  },
  {
    id: 'regal-entertainment',
    name: 'Regal Entertainment, Inc.',
    category: 'studio',
    handle: '@RegalEntertainmentInc',
    url: 'https://www.youtube.com/@RegalEntertainmentInc',
    searchQuery: 'Regal Entertainment',
    matchKeywords: ['regal entertainment', 'regal films', 'regal'],
    highlights:
      "Full-length movies from Regal Films' archive, including classic Shake, Rattle & Roll installments, family dramas, and comedies.",
  },
  {
    id: 'octoarts-films',
    name: 'OctoArts Films',
    category: 'studio',
    handle: '@octoartsfilms',
    url: 'https://www.youtube.com/@octoartsfilms',
    searchQuery: 'OctoArts Films',
    matchKeywords: ['octoarts'],
    highlights:
      'Classic Filipino comedies and action films (Vic Sotto, Rudy Fernandez, Bong Revilla Jr.), with several titles available in restored 4K.',
  },
  {
    id: 'fpj-productions',
    name: 'FPJ Productions',
    category: 'studio',
    handle: '@fpjproductions',
    url: 'https://www.youtube.com/@fpjproductions',
    searchQuery: 'FPJ Productions',
    matchKeywords: ['fpj productions', 'fpjproductions'],
    highlights:
      'Official home of Fernando Poe Jr. Productions featuring digitally restored full-length classic Filipino action, drama, and family films with subtitles.',
  },
  {
    id: 'cinema-one',
    name: 'Cinema One',
    category: 'network',
    handle: '@CinemaOne',
    url: 'https://www.youtube.com/@CinemaOne',
    searchQuery: 'Cinema One',
    matchKeywords: ['cinema one', 'cinemaone'],
    highlights:
      'Official home of the Philippine cable movie channel; curated mix of mainstream films, indie features, and restored classics.',
  },
  {
    id: 'cinemo',
    name: 'CineMo',
    category: 'network',
    url: 'https://www.youtube.com/results?search_query=CineMo+full+movie',
    searchQuery: 'CineMo',
    matchKeywords: ['cinemo'],
    highlights:
      'Action, comedy, and classic Pinoy cinema aimed at casual movie-night viewing.',
  },
  {
    id: 'solar-watch-now',
    name: 'SOLAR WATCH NOW',
    category: 'network',
    handle: '@Solar_Watch_Now',
    url: 'https://www.youtube.com/@Solar_Watch_Now',
    searchQuery: 'SOLAR WATCH NOW',
    matchKeywords: ['solar watch now', 'solar studios'],
    highlights:
      'Operated by Solar Studios Inc.; uploads 4K-restored classic Filipino action and comedy movies (Fernando Poe Jr., Lito Lapid, Eddie Garcia, Joey Marquez).',
  },
  {
    id: 'abs-cbn-entertainment-tfc',
    name: 'ABS-CBN Entertainment & TFC',
    category: 'network',
    url: 'https://www.youtube.com/results?search_query=ABS-CBN+Entertainment+TFC+Superview+full+movie',
    searchQuery: 'ABS-CBN',
    matchKeywords: ['abs-cbn entertainment', 'iwanttfc', 'tfc'],
    highlights:
      'Maintains "Superview" and marathon playlists compiling full-length movies and movie-length specials.',
  },
  {
    id: 'independent-filmmaker-channels',
    name: 'Independent Filmmaker Channels',
    category: 'indie',
    url: 'https://www.youtube.com/results?search_query=Kip+Oebanda+Bar+Boys+full+movie',
    searchQuery: 'TBA Studios',
    matchKeywords: ['kip oebanda', 'tba studios', 'independent'],
    highlights:
      'Individual directors and indie production houses occasionally release full films for free on YouTube (for example, director Kip Oebanda hosts Bar Boys with English subtitles directly on his channel).',
  },
  {
    id: 'pinoy-unli-comedy-classics',
    name: 'Pinoy Unli Comedy & Classic Aggregators',
    category: 'indie',
    url: 'https://www.youtube.com/results?search_query=Pinoy+Unli+Comedy+classic+full+movie',
    searchQuery: 'Pinoy Unli Comedy',
    matchKeywords: ['pinoy unli comedy'],
    highlights:
      'Smaller channels dedicated to vintage 1980s–1990s Pinoy comedies and classics.',
    note: 'Availability and copyright status on smaller aggregator channels can change frequently compared to official studio accounts.',
  },
];
