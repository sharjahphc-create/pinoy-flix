import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type MovieGenre = 'Romance' | 'Drama' | 'Comedy' | 'Action' | 'Horror';

interface MetadataPayload {
  youtubeId: string;
  title: string;
  year: number | null;
  runtimeMinutes: number | null;
  genre: MovieGenre | null;
  director: string | null;
  cast: string[];
  channelName: string | null;
  channelUrl: string | null;
  synopsis: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  sources: string[];
}

interface YouTubeSearchResult {
  youtubeId: string;
  title: string;
  rawTitle: string;
  channelName: string;
  year: number | null;
  runtimeMinutes: number;
  thumbnailUrl: string;
}

const TITLE_MATCH_THRESHOLD = 0.7;

const TITLE_NOISE_RE =
  /\b(?:full\s*tagalog\s*movie|full\s*length\s*movie|full\s*movie|digitally\s*restored|4k\s*restored|restored|remastered|tagalog\s*movie|eng\s*sub|with\s*english\s*subtitles|supercut|official|hd|4k|uhd|c1|fpj'?s|fpj|tba\s*studios|star\s*cinema|regal|viva\s*films)\b/gi;

const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'at', 'to', 'for', 'with']);

function stripNoiseFromSegment(segment: string): string {
  return segment
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(
      /\([^)]*(?:full\s*movie|hd|4k|restored|remastered|tagalog|eng\s*sub|official|19\d\d|20\d\d)[^)]*\)/gi,
      ' ',
    )
    .replace(TITLE_NOISE_RE, ' ')
    .replace(/\b(?:19[5-9]\d|20[0-3]\d)\b/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-:|•/'"‘’“”]+|[\s\-:|•/'"‘’“”]+$/g, '')
    .trim();
}

function cleanYouTubeMovieTitle(rawTitle: string): {
  cleanTitle: string;
  extractedYear: number | null;
} {
  let extractedYear: number | null = null;
  const yearMatch = rawTitle.match(/\b(19[5-9]\d|20[0-3]\d)\b/);
  if (yearMatch) {
    extractedYear = Number.parseInt(yearMatch[1], 10);
  }

  const normalized = rawTitle
    .replace(/\s+I\s+I(?:\s+I)*\s+/g, ' | ')
    .replace(/\s+[-–—]\s+(?=full\s*movie|hd\b|4k\b|restored)/gi, ' | ');

  const rawParts = normalized
    .split(/\s*[|•]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  let chosen = '';
  for (const part of rawParts) {
    if (/\bfull\s*movie\b/i.test(part)) {
      const candidate = stripNoiseFromSegment(part);
      if (candidate.replace(/[^A-Za-z0-9]/g, '').length >= 3) {
        chosen = candidate;
        break;
      }
    }
  }

  if (!chosen) {
    for (const part of rawParts) {
      const candidate = stripNoiseFromSegment(part);
      if (candidate.replace(/[^A-Za-z0-9]/g, '').length >= 2) {
        chosen = candidate;
        break;
      }
    }
  }

  if (!chosen) {
    chosen = stripNoiseFromSegment(rawTitle);
  }

  if (chosen.includes(':')) {
    const colonIdx = chosen.indexOf(':');
    const left = chosen.slice(0, colonIdx).trim();
    const right = chosen.slice(colonIdx + 1).trim();
    const subtitleCues =
      /\b(?:ang|sa|ng|ni|part|book|chapter|volume|edition|special|story|returns|revenge|legend|alamat)\b/i;
    const words = right.split(/\s+/).filter(Boolean);
    const nameLike =
      words.length >= 1 &&
      words.length <= 5 &&
      !subtitleCues.test(right) &&
      /^[A-Z][A-Za-z.'-]*(?:\s+(?:de|del|las|los|la|van|von|[A-Z][A-Za-z.'-]*))*$/.test(right);
    const nextPart = rawParts[1] ? stripNoiseFromSegment(rawParts[1]) : '';
    const nextWords = nextPart.split(/\s+/).filter(Boolean);
    const nextIsActor =
      Boolean(nextPart) &&
      nextWords.length >= 2 &&
      nextWords.length <= 4 &&
      !/\bfull\s*movie\b/i.test(rawParts[1] ?? '') &&
      !subtitleCues.test(nextPart);
    if (left.length >= 2 && (right.includes(',') || right.includes('&') || (nameLike && nextIsActor))) {
      chosen = left;
    }
  }

  chosen = chosen
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-:|•/'"‘’“”]+|[\s\-:|•/'"‘’“”]+$/g, '')
    .replace(/\s+(?:HD|4K|UHD)$/i, '')
    .trim();

  if (chosen.length > 4 && chosen === chosen.toUpperCase() && /[A-Z]/.test(chosen)) {
    const smallWords = new Set(['of', 'and', 'the', 'in', 'on', 'at', 'to', 'ng', 'ni', 'sa', 'ang', 'na']);
    chosen = chosen
      .toLowerCase()
      .split(' ')
      .map((word, idx) =>
        idx > 0 && smallWords.has(word)
          ? word
          : word.charAt(0).toUpperCase() + word.slice(1),
      )
      .join(' ');
  }

  return {
    cleanTitle: chosen || rawTitle.trim(),
    extractedYear,
  };
}

function tokenizeTitle(text: string): string[] {
  return text
    .replace(/\([^)]*\)/g, ' ')
    .replace(/['’`]/g, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
}

function levenshteinSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return 1 - dp[b.length] / maxLen;
}

function computeTitleSimilarity(queryTitle: string, candidateTitle: string): number {
  const qTokens = tokenizeTitle(queryTitle);
  const cTokens = tokenizeTitle(candidateTitle);
  if (qTokens.length === 0 || cTokens.length === 0) return 0;

  const qStr = qTokens.join(' ');
  const cStr = cTokens.join(' ');
  if (qStr === cStr) return 1;

  const qSig = qTokens.filter((t) => !STOP_WORDS.has(t));
  const cSig = cTokens.filter((t) => !STOP_WORDS.has(t));
  const qSet = new Set(qSig.length > 0 ? qSig : qTokens);
  const cSet = new Set(cSig.length > 0 ? cSig : cTokens);

  let matched = 0;
  for (const qw of qSet) {
    if (cSet.has(qw)) {
      matched += 1;
    } else {
      for (const cw of cSet) {
        if (levenshteinSimilarity(qw, cw) >= 0.84) {
          matched += 1;
          break;
        }
      }
    }
  }

  const recall = matched / qSet.size;
  const precision = matched / cSet.size;
  const wordF1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0;
  const charSim = levenshteinSimilarity(qStr, cStr);
  return Math.max(wordF1, charSim);
}

function parseIsoDurationToMinutes(iso: string): number | null {
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return null;
  const hours = match[1] ? Number.parseInt(match[1], 10) : 0;
  const mins = match[2] ? Number.parseInt(match[2], 10) : 0;
  const secs = match[3] ? Number.parseInt(match[3], 10) : 0;
  const total = hours * 60 + mins + Math.round(secs / 60);
  return total > 0 ? total : null;
}

function mapGenreName(name: string): MovieGenre | null {
  const lower = name.toLowerCase();
  if (lower.includes('horror') || lower.includes('thriller') || lower.includes('supernatural')) {
    return 'Horror';
  }
  if (lower.includes('action') || lower.includes('adventure')) return 'Action';
  if (lower.includes('romantic') || lower.includes('romance')) return 'Romance';
  if (lower.includes('comedy')) return 'Comedy';
  if (lower.includes('drama') || lower.includes('family')) return 'Drama';
  return null;
}

function cleanWikiValue(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^/>]*\/>/gi, '')
    .replace(/<br\s*\/?>/gi, ', ')
    .replace(/\{\{(?:plainlist|plain list|ubl|unbulleted list|hlist|flatlist)\s*\|/gi, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/\}\}/g, '')
    .replace(/\|/g, ', ')
    .replace(/^\s*[*#]\s*/gm, ', ')
    .replace(/\s+/g, ' ')
    .replace(/(?:,\s*){2,}/g, ', ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .trim();
}

function extractInfoboxField(wikitext: string, fieldName: string): string | null {
  const regex = new RegExp(
    `\\|\\s*${fieldName}\\s*=\\s*([\\s\\S]*?)(?=\\n\\s*\\|\\s*[a-z_ ]+\\s*=|\\n\\}\\})`,
    'i',
  );
  const match = wikitext.match(regex);
  return match?.[1] ? match[1].trim() : null;
}

function parseWikiInfobox(wikitext: string): {
  director: string | null;
  cast: string[];
  runtimeMinutes: number | null;
  year: number | null;
  genre: MovieGenre | null;
} {
  const directorRaw = extractInfoboxField(wikitext, 'director');
  const starringRaw = extractInfoboxField(wikitext, 'starring');
  const runtimeRaw = extractInfoboxField(wikitext, 'runtime');
  const releasedRaw = extractInfoboxField(wikitext, 'released');
  const shortDescMatch = wikitext.match(/\{\{short description\|([^}]+)\}\}/i);

  const director = directorRaw ? cleanWikiValue(directorRaw).split(',')[0]?.trim() || null : null;

  const cast = starringRaw
    ? cleanWikiValue(starringRaw)
        .split(',')
        .map((name) => name.replace(/\([^)]*\)/g, '').trim())
        .filter((name) => name.length >= 2 && name.length <= 50)
        .slice(0, 5)
    : [];

  let runtimeMinutes: number | null = null;
  if (runtimeRaw) {
    const minsMatch = runtimeRaw.match(/(\d{2,3})\s*(?:min|minute)/i);
    if (minsMatch) {
      const parsed = Number.parseInt(minsMatch[1], 10);
      if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 400) {
        runtimeMinutes = parsed;
      }
    }
  }

  let year: number | null = null;
  if (releasedRaw) {
    const yrMatch = releasedRaw.match(/\b(19[3-9]\d|20[0-3]\d)\b/);
    if (yrMatch) {
      year = Number.parseInt(yrMatch[1], 10);
    }
  }
  if (!year && shortDescMatch?.[1]) {
    const yrMatch = shortDescMatch[1].match(/\b(19[3-9]\d|20[0-3]\d)\b/);
    if (yrMatch) {
      year = Number.parseInt(yrMatch[1], 10);
    }
  }

  const genre = shortDescMatch?.[1] ? mapGenreName(shortDescMatch[1]) : null;

  return { director, cast, runtimeMinutes, year, genre };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'PinoyFlix/1.0 (personal-use metadata lookup)',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.get('/api/config/status', (_req: Request, res: Response) => {
    res.json({
      youtubeApiConfigured: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
      tmdbApiConfigured: Boolean(process.env.TMDB_API_KEY?.trim()),
    });
  });

  const actorPortraitCache = new Map<string, string | null>();
  app.get('/api/actor-portraits', async (req: Request, res: Response) => {
    const tmdbKey = process.env.TMDB_API_KEY?.trim();
    if (!tmdbKey) {
      res.json({ configured: false, portraits: {} });
      return;
    }

    const rawNames = typeof req.query.names === 'string' ? req.query.names : '';
    const uniqueNames = Array.from(
      new Set(
        rawNames
          .split(',')
          .map((n) => n.trim())
          .filter((n) => n.length > 0 && n.length <= 80),
      ),
    ).slice(0, 30);

    if (uniqueNames.length === 0) {
      res.json({ configured: true, portraits: {} });
      return;
    }

    const portraits: Record<string, string | null> = {};
    const toFetch: string[] = [];

    for (const name of uniqueNames) {
      const key = name.toLowerCase();
      if (actorPortraitCache.has(key)) {
        portraits[name] = actorPortraitCache.get(key) ?? null;
      } else {
        toFetch.push(name);
      }
    }

    const batchSize = 6;
    for (let i = 0; i < toFetch.length; i += batchSize) {
      const batch = toFetch.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (name) => {
          const key = name.toLowerCase();
          try {
            const url = `https://api.themoviedb.org/3/search/person?api_key=${encodeURIComponent(
              tmdbKey,
            )}&query=${encodeURIComponent(name)}&include_adult=false`;
            const data = (await fetchJsonWithTimeout(url, 6000)) as {
              results?: Array<{
                name?: string;
                profile_path?: string | null;
                popularity?: number;
                known_for_department?: string;
              }>;
            } | null;
            if (!data) {
              portraits[name] = null;
              return;
            }
            const results = Array.isArray(data.results) ? data.results : [];
            const withPhoto = results.filter(
              (r) =>
                typeof r.profile_path === 'string' &&
                r.profile_path.startsWith('/'),
            );
            const exact = withPhoto.find(
              (r) => (r.name ?? '').trim().toLowerCase() === key,
            );
            const best = exact ?? withPhoto[0];
            const portraitUrl = best?.profile_path
              ? `https://image.tmdb.org/t/p/w185${best.profile_path}`
              : null;

            if (actorPortraitCache.size < 500) {
              actorPortraitCache.set(key, portraitUrl);
            }
            portraits[name] = portraitUrl;
          } catch {
            portraits[name] = null;
          }
        }),
      );
    }

    res.json({ configured: true, portraits });
  });

  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!ytKey) {
      res.status(503).json({
        error: 'YOUTUBE_API_KEY is not configured yet. Add it in your environment variables to enable built-in YouTube search for movies over 1 hour.',
      });
      return;
    }

    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const searchQuery = rawQuery || 'full tagalog movie';
    if (searchQuery.length > 120) {
      res.status(400).json({ error: 'Search query is too long.' });
      return;
    }

    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoDuration=long&videoEmbeddable=true&maxResults=15&q=${encodeURIComponent(
      searchQuery,
    )}&key=${encodeURIComponent(ytKey)}`;

    const searchData = (await fetchJsonWithTimeout(searchUrl, 6000)) as {
      items?: Array<{ id?: { videoId?: string } }>;
    } | null;

    const videoIds = (searchData?.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id));

    if (videoIds.length === 0) {
      res.json({ results: [] });
      return;
    }

    const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(
      videoIds.join(','),
    )}&key=${encodeURIComponent(ytKey)}`;

    const detailsData = (await fetchJsonWithTimeout(detailsUrl, 6000)) as {
      items?: Array<{
        id?: string;
        snippet?: {
          title?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: {
            medium?: { url?: string };
            high?: { url?: string };
            default?: { url?: string };
          };
        };
        contentDetails?: { duration?: string };
      }>;
    } | null;

    const results: YouTubeSearchResult[] = [];
    for (const item of detailsData?.items ?? []) {
      const id = item.id;
      const durationIso = item.contentDetails?.duration;
      const rawTitle = item.snippet?.title ?? '';
      if (!id || !durationIso || !rawTitle) continue;

      const runtimeMinutes = parseIsoDurationToMinutes(durationIso);
      if (!runtimeMinutes || runtimeMinutes <= 60) continue;

      const { cleanTitle, extractedYear } = cleanYouTubeMovieTitle(rawTitle);
      const publishedYear = item.snippet?.publishedAt
        ? Number.parseInt(item.snippet.publishedAt.slice(0, 4), 10)
        : null;

      results.push({
        youtubeId: id,
        title: cleanTitle,
        rawTitle,
        channelName: item.snippet?.channelTitle ?? 'YouTube',
        year: extractedYear ?? (Number.isFinite(publishedYear) ? publishedYear : null),
        runtimeMinutes,
        thumbnailUrl:
          item.snippet?.thumbnails?.medium?.url ??
          item.snippet?.thumbnails?.high?.url ??
          item.snippet?.thumbnails?.default?.url ??
          `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
    }

    res.json({ results });
  });

  app.get('/api/discover-movies', async (req: Request, res: Response) => {
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!ytKey) {
      res.json({ configured: false, discovered: [] });
      return;
    }

    const rawMax = Number.parseInt(String(req.query.maxPerChannel ?? '5'), 10);
    const maxPerChannel = Number.isFinite(rawMax)
      ? Math.min(Math.max(rawMax, 1), 10)
      : 5;

    const studioQueries: Array<{
      name: string;
      channelUrl: string;
      channelId?: string;
      playlistId?: string;
      query?: string;
    }> = [
      {
        name: 'ABS-CBN Star Cinema',
        channelUrl: 'https://www.youtube.com/@ABSCBNStarCinema',
        channelId: 'UC1D36wr10qyCfisHulZ5G8Q',
      },
      {
        name: 'VIVA Films',
        channelUrl: 'https://www.youtube.com/@VIVAFilms',
        playlistId: 'PL909iyocC7rQCDTXqwXibfuQWMNZXbAQZ',
      },
      {
        name: 'Regal Entertainment, Inc.',
        channelUrl: 'https://www.youtube.com/@RegalEntertainmentInc',
        query: 'Regal Entertainment full movie tagalog',
      },
      {
        name: 'OctoArts Films',
        channelUrl: 'https://www.youtube.com/@octoartsfilms',
        query: 'OctoArts Films full movie tagalog',
      },
      {
        name: 'FPJ Productions',
        channelUrl: 'https://www.youtube.com/@fpjproductions',
        query: 'FPJ Productions full movie',
      },
      {
        name: 'TBA Studios',
        channelUrl: 'https://www.youtube.com/@TBAStudios',
        query: 'TBA Studios full movie',
      },
      {
        name: 'Cinema One',
        channelUrl: 'https://www.youtube.com/@CinemaOne',
        query: 'Cinema One full movie digitally restored',
      },
      {
        name: 'SOLAR WATCH NOW',
        channelUrl: 'https://www.youtube.com/@Solar_Watch_Now',
        query: 'Solar Watch Now full movie tagalog',
      },
    ];

    const allowChannelKeywords = [
      'star cinema',
      'abs-cbn',
      'viva films',
      'regal',
      'octoarts',
      'fpj',
      'tba studios',
      'cinema one',
      'cinemo',
      'solar',
      'iwanttfc',
      'kip oebanda',
    ];

    const candidateMap = new Map<
      string,
      { fallbackChannelName: string; fallbackChannelUrl: string }
    >();

    for (const studio of studioQueries) {
      if (studio.playlistId) {
        const plUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=${maxPerChannel}&playlistId=${encodeURIComponent(
          studio.playlistId,
        )}&key=${encodeURIComponent(ytKey)}`;
        const plData = (await fetchJsonWithTimeout(plUrl)) as {
          items?: Array<{
            contentDetails?: { videoId?: string };
          }>;
        } | null;
        for (const item of plData?.items ?? []) {
          const id = item.contentDetails?.videoId;
          if (id && /^[A-Za-z0-9_-]{11}$/.test(id) && !candidateMap.has(id)) {
            candidateMap.set(id, {
              fallbackChannelName: studio.name,
              fallbackChannelUrl: studio.channelUrl,
            });
          }
        }
        continue;
      }

      const searchParams = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoDuration: 'long',
        videoEmbeddable: 'true',
        order: 'date',
        maxResults: String(maxPerChannel),
        key: ytKey,
      });
      if (studio.channelId) {
        searchParams.set('channelId', studio.channelId);
        searchParams.set('q', 'full movie');
      } else if (studio.query) {
        searchParams.set('q', studio.query);
      }

      const searchUrl = `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`;
      const searchData = (await fetchJsonWithTimeout(searchUrl)) as {
        items?: Array<{
          id?: { videoId?: string };
          snippet?: { channelTitle?: string };
        }>;
      } | null;

      for (const item of searchData?.items ?? []) {
        const id = item.id?.videoId;
        const chTitle = (item.snippet?.channelTitle ?? '').toLowerCase();
        if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id) || candidateMap.has(id)) {
          continue;
        }
        if (
          !studio.channelId &&
          !allowChannelKeywords.some((kw) => chTitle.includes(kw))
        ) {
          continue;
        }
        candidateMap.set(id, {
          fallbackChannelName: item.snippet?.channelTitle || studio.name,
          fallbackChannelUrl: studio.channelUrl,
        });
      }
    }

    const allIds = Array.from(candidateMap.keys());
    const discovered: Array<{
      youtubeId: string;
      title: string;
      year: number | null;
      runtimeMinutes: number;
      channelName: string;
      channelUrl: string;
      restored: boolean;
    }> = [];

    for (let i = 0; i < allIds.length; i += 50) {
      const chunk = allIds.slice(i, i + 50);
      const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${encodeURIComponent(
        chunk.join(','),
      )}&key=${encodeURIComponent(ytKey)}`;
      const detailsData = (await fetchJsonWithTimeout(detailsUrl)) as {
        items?: Array<{
          id?: string;
          snippet?: {
            title?: string;
            channelTitle?: string;
            publishedAt?: string;
          };
          contentDetails?: { duration?: string };
          status?: { embeddable?: boolean };
        }>;
      } | null;

      for (const item of detailsData?.items ?? []) {
        const id = item.id;
        if (!id || item.status?.embeddable === false) continue;
        const runtimeMinutes = item.contentDetails?.duration
          ? parseIsoDurationToMinutes(item.contentDetails.duration)
          : null;
        if (!runtimeMinutes || runtimeMinutes <= 60) continue;

        const rawTitle = item.snippet?.title ?? '';
        const chTitle = item.snippet?.channelTitle ?? '';
        const chLower = chTitle.toLowerCase();
        if (
          !allowChannelKeywords.some((kw) => chLower.includes(kw)) ||
          /\b(?:telugu|hindi|bhojpuri|tamil|malayalam|kannada|punjabi|supercut|marathon|compilation|trailer|teaser|full\s*episode)\b/i.test(
            `${rawTitle} ${chTitle}`,
          )
        ) {
          continue;
        }

        const fallback = candidateMap.get(id);
        const { cleanTitle, extractedYear } = cleanYouTubeMovieTitle(rawTitle);
        if (!cleanTitle || cleanTitle.length < 2) continue;

        const publishedYear = item.snippet?.publishedAt
          ? Number.parseInt(item.snippet.publishedAt.slice(0, 4), 10)
          : null;

        discovered.push({
          youtubeId: id,
          title: cleanTitle,
          year:
            extractedYear ??
            (publishedYear && Number.isFinite(publishedYear)
              ? publishedYear
              : null),
          runtimeMinutes,
          channelName:
            chTitle || fallback?.fallbackChannelName || 'Official Studio',
          channelUrl:
            fallback?.fallbackChannelUrl ||
            `https://www.youtube.com/watch?v=${id}`,
          restored: /restor|remaster|4k/i.test(rawTitle),
        });
      }
    }

    res.json({ configured: true, discovered });
  });

  app.get('/api/metadata', async (req: Request, res: Response) => {
    const rawId = typeof req.query.youtubeId === 'string' ? req.query.youtubeId.trim() : '';
    if (!/^[A-Za-z0-9_-]{11}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid YouTube video ID.' });
      return;
    }

    const result: MetadataPayload = {
      youtubeId: rawId,
      title: '',
      year: null,
      runtimeMinutes: null,
      genre: null,
      director: null,
      cast: [],
      channelName: null,
      channelUrl: `https://www.youtube.com/watch?v=${rawId}`,
      synopsis: null,
      posterUrl: null,
      backdropUrl: null,
      sources: [],
    };

    // 1. YouTube oEmbed (free, no API key required)
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${rawId}`,
    )}&format=json`;
    const oembed = (await fetchJsonWithTimeout(oembedUrl)) as {
      title?: string;
      author_name?: string;
      author_url?: string;
    } | null;

    if (oembed?.title) {
      const { cleanTitle, extractedYear } = cleanYouTubeMovieTitle(oembed.title);
      result.title = cleanTitle;
      result.year = extractedYear;
      result.channelName = oembed.author_name ?? null;
      result.channelUrl = oembed.author_url ?? result.channelUrl;
      result.sources.push('youtube-oembed');
    }

    let titleYear = result.year; // Only from the video title itself, not upload date

    // 2. Optional YouTube Data API v3 (exact runtime + description)
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    if (ytKey) {
      const ytApiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(
        rawId,
      )}&key=${encodeURIComponent(ytKey)}`;
      const ytData = (await fetchJsonWithTimeout(ytApiUrl)) as {
        items?: Array<{
          snippet?: {
            title?: string;
            channelTitle?: string;
            description?: string;
            publishedAt?: string;
          };
          contentDetails?: { duration?: string };
        }>;
      } | null;

      const videoItem = ytData?.items?.[0];
      if (videoItem) {
        if (!result.title && videoItem.snippet?.title) {
          const parsed = cleanYouTubeMovieTitle(videoItem.snippet.title);
          result.title = parsed.cleanTitle;
          result.year = parsed.extractedYear;
          titleYear = parsed.extractedYear;
        }
        if (videoItem.snippet?.channelTitle) {
          result.channelName = videoItem.snippet.channelTitle;
        }
        if (videoItem.contentDetails?.duration) {
          result.runtimeMinutes = parseIsoDurationToMinutes(
            videoItem.contentDetails.duration,
          );
        }
        if (videoItem.snippet?.description) {
          const candidateParagraphs = videoItem.snippet.description
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(
              (p) =>
                p.length >= 35 &&
                !/subscribe|like,\s*share|comments\s+after|follow\s+us|http:\/\/|https:\/\/|#/i.test(
                  p,
                ),
            );
          if (candidateParagraphs[0]) {
            result.synopsis = candidateParagraphs[0].slice(0, 360);
          }
        }
        result.sources.push('youtube-data-api');
      }
    }

    // 3. Optional TMDB API (official film year, runtime, genre, director, cast, synopsis)
    const tmdbKey = process.env.TMDB_API_KEY?.trim();
    if (tmdbKey && result.title) {
      const yearQuery = titleYear ? `&year=${titleYear}` : '';
      const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(
        tmdbKey,
      )}&query=${encodeURIComponent(result.title)}${yearQuery}`;
      const searchRes = (await fetchJsonWithTimeout(searchUrl)) as {
        results?: Array<{
          id: number;
          title?: string;
          original_title?: string;
          original_language?: string;
          release_date?: string;
          popularity?: number;
        }>;
      } | null;

      const candidates = searchRes?.results ?? [];
      let bestId: number | null = null;
      let bestScore = -1;
      for (const c of candidates) {
        const sim = Math.max(
          computeTitleSimilarity(result.title, c.title ?? ''),
          computeTitleSimilarity(result.title, c.original_title ?? ''),
        );
        if (sim < TITLE_MATCH_THRESHOLD) continue;

        let s = sim * 100;
        if (c.original_language === 'tl' || c.original_language === 'fil') s += 45;
        if (titleYear && c.release_date?.startsWith(String(titleYear))) s += 20;
        s += Math.min(c.popularity ?? 0, 10);
        if (s > bestScore) {
          bestScore = s;
          bestId = c.id;
        }
      }
      const tmdbId = bestId;

      if (tmdbId) {
        const detailsUrl = `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${encodeURIComponent(
          tmdbKey,
        )}&append_to_response=credits`;
        const details = (await fetchJsonWithTimeout(detailsUrl)) as {
          title?: string;
          release_date?: string;
          runtime?: number;
          overview?: string;
          backdrop_path?: string | null;
          poster_path?: string | null;
          genres?: Array<{ name: string }>;
          credits?: {
            cast?: Array<{ name: string }>;
            crew?: Array<{ name: string; job?: string }>;
          };
        } | null;

        if (details) {
          if (details.title) result.title = details.title;
          if (details.release_date) {
            const yr = Number.parseInt(details.release_date.slice(0, 4), 10);
            if (Number.isFinite(yr)) result.year = yr;
          }
          if (typeof details.runtime === 'number' && details.runtime > 0) {
            result.runtimeMinutes = details.runtime;
          }
          if (details.overview) {
            result.synopsis = details.overview;
          }
          if (details.poster_path) {
            result.posterUrl = `https://image.tmdb.org/t/p/w500${details.poster_path}`;
          }
          if (details.backdrop_path) {
            result.backdropUrl = `https://image.tmdb.org/t/p/w780${details.backdrop_path}`;
          }
          if (details.genres?.length) {
            for (const g of details.genres) {
              const mapped = mapGenreName(g.name);
              if (mapped) {
                result.genre = mapped;
                break;
              }
            }
          }
          const directorCrew = details.credits?.crew?.find(
            (person) => person.job === 'Director',
          );
          if (directorCrew?.name) {
            result.director = directorCrew.name;
          }
          if (details.credits?.cast?.length) {
            result.cast = details.credits.cast.slice(0, 5).map((c) => c.name);
          }
          result.sources.push('tmdb');
        }
      }
    }

    // 4. Wikipedia summary + infobox fallback (free, no API key required)
    const needsWiki =
      Boolean(result.title) &&
      (!result.synopsis ||
        !result.director ||
        result.cast.length === 0 ||
        !result.runtimeMinutes ||
        !result.genre ||
        !result.year);

    if (needsWiki) {
      const wikiSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        `${result.title} Filipino film`,
      )}&srlimit=8&format=json`;
      const wikiSearch = (await fetchJsonWithTimeout(wikiSearchUrl, 3500)) as {
        query?: { search?: Array<{ title?: string; snippet?: string }> };
      } | null;

      let pageTitle: string | undefined;
      let bestRank = -1;
      for (const hit of wikiSearch?.query?.search ?? []) {
        const candidateTitle = hit.title ?? '';
        const snippet = hit.snippet ?? '';
        if (!candidateTitle || candidateTitle.toLowerCase().startsWith('list of ')) {
          continue;
        }
        const sim = computeTitleSimilarity(result.title, candidateTitle);
        if (sim < TITLE_MATCH_THRESHOLD) continue;
        const rank = sim + (/philippine|filipino/i.test(`${candidateTitle} ${snippet}`) ? 0.25 : 0);
        if (rank > bestRank) {
          bestRank = rank;
          pageTitle = candidateTitle;
        }
      }

      if (pageTitle) {
        const [summaryRaw, infoboxRaw] = await Promise.all([
          fetchJsonWithTimeout(
            `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
              pageTitle.replace(/ /g, '_'),
            )}`,
            3500,
          ),
          fetchJsonWithTimeout(
            `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&titles=${encodeURIComponent(
              pageTitle,
            )}&format=json`,
            3500,
          ),
        ]);

        const summary = summaryRaw as {
          extract?: string;
          description?: string;
        } | null;

        const extractText = (summary?.extract ?? '').trim();
        const leadText = `${summary?.description ?? ''} ${extractText.slice(0, 240)}`;
        const isListPage = /^this is (?:a|an) (?:incomplete )?list of/i.test(extractText);
        const isBioPage =
          /\b(?:is|was) a(?:n)? (?:filipino|philippine|american|japanese) (?:former )?(?:actor|actress|singer|comedian|politician|model)/i.test(
            leadText,
          );
        const isFilmArticle =
          !isListPage &&
          !isBioPage &&
          /\b(?:film|movie|documentary|cinema)\b/i.test(leadText);

        let usedWiki = false;
        if (isFilmArticle && extractText && !result.synopsis) {
          result.synopsis = extractText.slice(0, 380);
          usedWiki = true;
        }

        const pagesObj = (
          infoboxRaw as {
            query?: {
              pages?: Record<
                string,
                { revisions?: Array<{ slots?: { main?: { '*'?: string } } }> }
              >;
            };
          } | null
        )?.query?.pages;
        const firstPage = pagesObj ? Object.values(pagesObj)[0] : undefined;
        const wikitext = firstPage?.revisions?.[0]?.slots?.main?.['*'] ?? '';

        if (wikitext && /\{\{Infobox film/i.test(wikitext)) {
          const parsed = parseWikiInfobox(wikitext);
          if (!result.director && parsed.director) {
            result.director = parsed.director;
            usedWiki = true;
          }
          if (result.cast.length === 0 && parsed.cast.length > 0) {
            result.cast = parsed.cast;
            usedWiki = true;
          }
          if (!result.runtimeMinutes && parsed.runtimeMinutes) {
            result.runtimeMinutes = parsed.runtimeMinutes;
            usedWiki = true;
          }
          if (!result.year && parsed.year) {
            result.year = parsed.year;
            usedWiki = true;
          }
          if (!result.genre && parsed.genre) {
            result.genre = parsed.genre;
            usedWiki = true;
          }
          if (!result.genre && summary?.extract) {
            const summaryGenre = mapGenreName(summary.extract);
            if (summaryGenre) {
              result.genre = summaryGenre;
              usedWiki = true;
            }
          }
        }

        if (usedWiki) {
          result.sources.push('wikipedia');
        }
      }
    }

    if (!result.title) {
      res.status(404).json({
        error: 'Could not look up metadata for this YouTube video. You can enter the details manually below.',
      });
      return;
    }

    res.json(result);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pinoy Flix server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Pinoy Flix server:', err);
  process.exit(1);
});
