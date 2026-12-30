import type { TagalogMovie } from '../types/movie';

export const HERO_BANNER_ART = '/src/assets/images/pinoy_cinema_hero_1798626478481.jpg';
export const ROMANCE_STILL_ART = '/src/assets/images/manila_romance_still_1798626478968.jpg';
export const DRAMA_STILL_ART = '/src/assets/images/provincial_drama_still_1798626478957.jpg';
export const THRILLER_STILL_ART = '/src/assets/images/midnight_thriller_still_1798626478746.jpg';

export const INITIAL_MOVIES: TagalogMovie[] = [
  {
    id: 'im-drunk-i-love-you',
    youtubeId: 'SiZ1hDkjrno',
    title: "I'm Drunk, I Love You",
    year: 2017,
    runtimeMinutes: 109,
    genre: 'Romance',
    director: 'JP Habac',
    cast: ['Maja Salvador', 'Paulo Avelino', 'Dominic Roco', 'Jasmine Curtis-Smith'],
    channelName: 'TBA Studios',
    channelUrl: 'https://www.youtube.com/@TBAStudios',
    synopsis:
      'Days before college graduation, longtime best friends Carson and Dio take one last road trip to La Union—giving Carson one final chance to confess feelings kept secret for seven years.',
    fallbackArt: ROMANCE_STILL_ART,
  },
  {
    id: 'four-sisters-and-a-wedding',
    youtubeId: '1Ibe48SvM88',
    title: 'Four Sisters and a Wedding',
    year: 2013,
    runtimeMinutes: 120,
    genre: 'Drama',
    director: 'Cathy Garcia-Molina',
    cast: ['Bea Alonzo', 'Toni Gonzaga', 'Angel Locsin', 'Shaina Magdayao', 'Enchong Dee'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'Four estranged Salazar sisters reunite in Manila to talk their youngest brother out of a sudden marriage, uncovering long-buried family grievances along the way.',
    restored: true,
    fallbackArt: DRAMA_STILL_ART,
  },
  {
    id: 'one-more-chance',
    youtubeId: '712Nq_ZY-P8',
    title: 'One More Chance',
    year: 2007,
    runtimeMinutes: 117,
    genre: 'Romance',
    director: 'Cathy Garcia-Molina',
    cast: ['John Lloyd Cruz', 'Bea Alonzo', 'Derek Ramsay'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'After five years together, Popoy and Basha separate when Basha seeks room to grow—forcing both to test whether love can survive second chances.',
    restored: true,
    fallbackArt: ROMANCE_STILL_ART,
  },
  {
    id: 'got-2-believe',
    youtubeId: 'iwWgHnPYENc',
    title: 'Got 2 Believe',
    year: 2002,
    runtimeMinutes: 109,
    genre: 'Comedy',
    director: 'Olivia M. Lamasan',
    cast: ['Claudine Barretto', 'Rico Yan'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'A hopeless romantic wedding planner and a cynical wedding photographer clash over a chaotic string of ceremonies before discovering an unexpected connection.',
    restored: true,
    fallbackArt: HERO_BANNER_ART,
  },
  {
    id: 'it-takes-a-man-and-a-woman',
    youtubeId: '4MunJeIJOxw',
    title: 'It Takes a Man and a Woman',
    year: 2013,
    runtimeMinutes: 127,
    genre: 'Romance',
    director: 'Cathy Garcia-Molina',
    cast: ['John Lloyd Cruz', 'Sarah Geronimo'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'Two years after a painful breakup, Miggy and Laida cross paths again in the corporate world, forced to collaborate while confronting who they have become.',
    fallbackArt: ROMANCE_STILL_ART,
  },
  {
    id: 'haunted-forest',
    youtubeId: '_Wx8jyoShNU',
    title: 'Haunted Forest',
    year: 2017,
    runtimeMinutes: 97,
    genre: 'Horror',
    director: 'Ian Loreños',
    cast: ['Jane Oineza', 'Jameson Blake', 'Maris Racal', 'Jon Lucas', 'Raymart Santiago'],
    channelName: 'Regal Entertainment',
    channelUrl: 'https://www.youtube.com/@RegalEntertainmentInc',
    synopsis:
      'A suspended police officer and his teenage daughter move to a quiet provincial town, only to confront a forest spirit stalking young women in the woods.',
    fallbackArt: THRILLER_STILL_ART,
  },
  {
    id: 'beauty-and-the-bestie',
    youtubeId: 'olCDmjgAFT0',
    title: 'Beauty and the Bestie',
    year: 2015,
    runtimeMinutes: 112,
    genre: 'Action',
    director: 'Wenn V. Deramas',
    cast: ['Vice Ganda', 'Coco Martin', 'James Reid', 'Nadine Lustre'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'A secret agent recruits his estranged childhood best friend—a struggling photographer—to impersonate a kidnapped pageant contestant in an undercover mission.',
    fallbackArt: HERO_BANNER_ART,
  },
  {
    id: 'malaya',
    youtubeId: 'O0XWfShrtpM',
    title: 'Malaya',
    year: 2020,
    runtimeMinutes: 102,
    genre: 'Drama',
    director: 'Concepcion Macatuno',
    cast: ['Lovi Poe', 'Zanjoe Marudo'],
    channelName: 'iWantTFC',
    channelUrl: 'https://www.youtube.com/@iwant',
    synopsis:
      'Set in Puglia, Italy, an overseas Filipina and a charismatic fellow migrant find solace together while navigating undocumented life and uncertain futures.',
    fallbackArt: DRAMA_STILL_ART,
  },
  {
    id: 'milan',
    youtubeId: '7oaJrIDUfPo',
    title: 'Milan',
    year: 2004,
    runtimeMinutes: 130,
    genre: 'Drama',
    director: 'Olivia M. Lamasan',
    cast: ['Claudine Barretto', 'Piolo Pascual', 'Ryan Eigenmann'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'In search of his missing wife in Italy, Lino crosses paths with Jenny, a guarded Filipino migrant working multiple jobs who opens her world to him.',
    restored: true,
    fallbackArt: DRAMA_STILL_ART,
  },
  {
    id: 'haunted-mansion',
    youtubeId: 'fE9rYMvbMZ4',
    title: 'Haunted Mansion',
    year: 2015,
    runtimeMinutes: 100,
    genre: 'Horror',
    director: 'Jun Lana',
    cast: ['Janella Salvador', 'Iza Calzado', 'Janice de Belen', 'Jerome Ponce', 'Marlo Mortel'],
    channelName: 'Regal Entertainment',
    channelUrl: 'https://www.youtube.com/@RegalEntertainmentInc',
    synopsis:
      'A clairvoyant high school student joins a class retreat at an abandoned mansion, uncovering a tragic secret that awakens restless spirits.',
    fallbackArt: THRILLER_STILL_ART,
  },
  {
    id: 'amazing-praybeyt-benjamin',
    youtubeId: 'w7VHBwKxmMQ',
    title: 'The Amazing Praybeyt Benjamin',
    year: 2014,
    runtimeMinutes: 108,
    genre: 'Action',
    director: 'Wenn V. Deramas',
    cast: ['Vice Ganda', 'Richard Yap', 'Alex Gonzaga', 'Bimby Aquino-Yap'],
    channelName: 'ABS-CBN Star Cinema',
    channelUrl: 'https://www.youtube.com/@ABSstarcinema',
    synopsis:
      'Unlikely hero Benjamin Santos VIII goes undercover as a nanny to protect a boy whose father holds the key to disarming a bomb threat across Paris and Manila.',
    fallbackArt: HERO_BANNER_ART,
  },
];

export function extractYouTubeId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0];
      return candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }

      const parts = url.pathname.split('/').filter(Boolean);
      const embedIndex = parts.findIndex((part) =>
        ['embed', 'shorts', 'live', 'v'].includes(part),
      );
      if (embedIndex !== -1 && parts[embedIndex + 1]) {
        const id = parts[embedIndex + 1];
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function formatRuntime(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return 'Full length';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function getYouTubeWatchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
}

export function getYouTubeEmbedUrl(youtubeId: string): string {
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    enablejsapi: '1',
  });
  if (typeof window !== 'undefined' && window.location?.origin) {
    params.set('origin', window.location.origin);
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?${params.toString()}`;
}

export function getYouTubeThumbnailUrl(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
}
