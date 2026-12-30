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

function cleanYouTubeMovieTitle(rawTitle: string): {
  cleanTitle: string;
  extractedYear: number | null;
} {
  let extractedYear: number | null = null;
  const yearMatch = rawTitle.match(/\b(19[5-9]\d|20[0-3]\d)\b/);
  if (yearMatch) {
    extractedYear = Number.parseInt(yearMatch[1], 10);
  }

  let title = rawTitle
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(
      /\([^)]*(?:full\s*movie|hd|4k|restored|tagalog|eng\s*sub|official)[^)]*\)/gi,
      ' ',
    )
    .replace(/\(\s*(?:19[5-9]\d|20[0-3]\d)\s*\)/g, ' ');

  const splitParts = title.split(
    /\s*[|•]\s*|\s+-\s+(?:full\s*movie|star\s*cinema|regal|viva|tba)/i,
  );
  if (splitParts[0] && splitParts[0].trim().length >= 2) {
    title = splitParts[0];
  }

  // Handle "MOVIE TITLE: Cast1, Cast2" pattern from Regal Entertainment uploads
  const colonParts = title.split(':');
  if (colonParts.length === 2 && colonParts[1].includes(',')) {
    title = colonParts[0];
  }

  title = title
    .replace(
      /\b(?:full\s*tagalog\s*movie|full\s*movie|digitally\s*restored|remastered|tagalog\s*movie|eng\s*sub|with\s*english\s*subtitles)\b/gi,
      ' ',
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-:|'"‘’“”]+|[\s\-:|'"‘’“”]+$/g, '')
    .trim();

  return {
    cleanTitle: title || rawTitle.trim(),
    extractedYear,
  };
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
          original_language?: string;
          release_date?: string;
          popularity?: number;
        }>;
      } | null;

      const candidates = searchRes?.results ?? [];
      const normalizedTarget = result.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      const scored = [...candidates].sort((a, b) => {
        const score = (c: (typeof candidates)[number]) => {
          let s = 0;
          if (c.original_language === 'tl' || c.original_language === 'fil') s += 100;
          const norm = (c.title ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
          if (norm === normalizedTarget) s += 40;
          if (titleYear && c.release_date?.startsWith(String(titleYear))) s += 30;
          s += Math.min(c.popularity ?? 0, 20);
          return s;
        };
        return score(b) - score(a);
      });
      const tmdbId = scored[0]?.id;

      if (tmdbId) {
        const detailsUrl = `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${encodeURIComponent(
          tmdbKey,
        )}&append_to_response=credits`;
        const details = (await fetchJsonWithTimeout(detailsUrl)) as {
          title?: string;
          release_date?: string;
          runtime?: number;
          overview?: string;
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
      )}&srlimit=1&format=json`;
      const wikiSearch = (await fetchJsonWithTimeout(wikiSearchUrl, 3500)) as {
        query?: { search?: Array<{ title?: string }> };
      } | null;

      let pageTitle = wikiSearch?.query?.search?.[0]?.title;
      if (!pageTitle) {
        const broadSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          `${result.title} film`,
        )}&srlimit=1&format=json`;
        const broadSearch = (await fetchJsonWithTimeout(broadSearchUrl, 3500)) as {
          query?: { search?: Array<{ title?: string }> };
        } | null;
        pageTitle = broadSearch?.query?.search?.[0]?.title;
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

        const isFilmArticle = /film|movie|philippine|filipino|directed|starring/i.test(
          `${summary?.description ?? ''} ${summary?.extract ?? ''}`,
        );

        let usedWiki = false;
        if (isFilmArticle && summary?.extract && !result.synopsis) {
          result.synopsis = summary.extract.slice(0, 360);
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
      server: { middlewareMode: true },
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
