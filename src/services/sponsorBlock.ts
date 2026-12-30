export type SponsorCategory =
  | 'sponsor'
  | 'selfpromo'
  | 'interaction'
  | 'intro'
  | 'outro'
  | 'preview'
  | 'filler';

export interface SponsorSegment {
  uuid: string;
  category: SponsorCategory;
  start: number;
  end: number;
  actionType: string;
}

interface RawSponsorBlockItem {
  UUID?: string;
  category?: string;
  segment?: [number, number];
  actionType?: string;
}

const SPONSORBLOCK_CATEGORIES: SponsorCategory[] = [
  'sponsor',
  'selfpromo',
  'interaction',
  'intro',
  'outro',
  'preview',
  'filler',
];

const CATEGORY_LABELS: Record<SponsorCategory, string> = {
  sponsor: 'Sponsor',
  selfpromo: 'Self-Promotion',
  interaction: 'Subscribe Reminder',
  intro: 'Intro',
  outro: 'Outro / Credits',
  preview: 'Preview / Recap',
  filler: 'Filler',
};

export function getCategoryLabel(category: SponsorCategory): string {
  return CATEGORY_LABELS[category] ?? 'Segment';
}

export function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export async function fetchSponsorSegments(
  youtubeId: string,
  signal?: AbortSignal,
): Promise<{ segments: SponsorSegment[]; status: 'found' | 'none' | 'error' }> {
  const categoriesParam = encodeURIComponent(JSON.stringify(SPONSORBLOCK_CATEGORIES));
  const url = `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(youtubeId)}&categories=${categoriesParam}`;

  try {
    const response = await fetch(url, { signal });
    if (response.status === 404) {
      return { segments: [], status: 'none' };
    }
    if (!response.ok) {
      return { segments: [], status: 'error' };
    }

    const data = (await response.json()) as unknown;
    if (!Array.isArray(data)) {
      return { segments: [], status: 'none' };
    }

    const segments: SponsorSegment[] = [];
    for (const item of data as RawSponsorBlockItem[]) {
      if (
        Array.isArray(item.segment) &&
        item.segment.length === 2 &&
        typeof item.segment[0] === 'number' &&
        typeof item.segment[1] === 'number' &&
        item.segment[1] > item.segment[0]
      ) {
        const cat = (item.category ?? 'sponsor') as SponsorCategory;
        segments.push({
          uuid: item.UUID ?? `${cat}-${item.segment[0]}-${item.segment[1]}`,
          category: SPONSORBLOCK_CATEGORIES.includes(cat) ? cat : 'sponsor',
          start: item.segment[0],
          end: item.segment[1],
          actionType: item.actionType ?? 'skip',
        });
      }
    }

    segments.sort((a, b) => a.start - b.start);
    return {
      segments,
      status: segments.length > 0 ? 'found' : 'none',
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return { segments: [], status: 'error' };
  }
}
