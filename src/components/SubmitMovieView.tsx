import { useState } from 'react';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import {
  DRAMA_STILL_ART,
  HERO_BANNER_ART,
  ROMANCE_STILL_ART,
  THRILLER_STILL_ART,
  extractYouTubeId,
  getYouTubeWatchUrl,
} from '../data/movies';
import type { MovieGenre, TagalogMovie } from '../types/movie';
import { MovieArtwork } from './MovieArtwork';

interface SubmitMovieViewProps {
  existingYoutubeIds: Set<string>;
  onAddMovie: (movie: TagalogMovie) => void;
  onCancel: () => void;
}

const GENRES: Exclude<MovieGenre, 'All'>[] = [
  'Drama',
  'Romance',
  'Comedy',
  'Action',
  'Horror',
];

function getFallbackForGenre(genre: Exclude<MovieGenre, 'All'>): string {
  switch (genre) {
    case 'Romance':
      return ROMANCE_STILL_ART;
    case 'Horror':
      return THRILLER_STILL_ART;
    case 'Drama':
      return DRAMA_STILL_ART;
    default:
      return HERO_BANNER_ART;
  }
}

export function SubmitMovieView({
  existingYoutubeIds,
  onAddMovie,
  onCancel,
}: SubmitMovieViewProps) {
  const [youtubeInput, setYoutubeInput] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('2020');
  const [runtimeMinutes, setRuntimeMinutes] = useState('110');
  const [genre, setGenre] = useState<Exclude<MovieGenre, 'All'>>('Drama');
  const [director, setDirector] = useState('');
  const [castInput, setCastInput] = useState('');
  const [channelName, setChannelName] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedId = extractYouTubeId(youtubeInput);
  const isDuplicate = parsedId ? existingYoutubeIds.has(parsedId) : false;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!parsedId) {
      setErrorMsg('Enter a valid YouTube movie URL or 11-character video ID.');
      return;
    }

    if (isDuplicate) {
      setErrorMsg('This YouTube movie is already compiled in your Pinoy Flix catalog.');
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Enter the movie title before saving.');
      return;
    }

    const parsedYear = Number.parseInt(year, 10);
    const safeYear =
      Number.isFinite(parsedYear) && parsedYear >= 1930 && parsedYear <= 2030
        ? parsedYear
        : new Date().getFullYear();

    const parsedRuntime = Number.parseInt(runtimeMinutes, 10);
    const safeRuntime =
      Number.isFinite(parsedRuntime) && parsedRuntime > 0 ? parsedRuntime : 105;

    const cleanCast = castInput
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);

    const newMovie: TagalogMovie = {
      id: `custom-${parsedId}-${Date.now()}`,
      youtubeId: parsedId,
      title: cleanTitle,
      year: safeYear,
      runtimeMinutes: safeRuntime,
      genre,
      director: director.trim() || 'Independent Release',
      cast: cleanCast.length > 0 ? cleanCast : ['Featured Filipino Cast'],
      channelName: channelName.trim() || 'YouTube Archive',
      channelUrl: getYouTubeWatchUrl(parsedId),
      synopsis:
        synopsis.trim() ||
        'User-compiled full-length Tagalog film hosted on YouTube.',
      fallbackArt: getFallbackForGenre(genre),
      isUserAdded: true,
      addedAt: new Date().toISOString(),
    };

    onAddMovie(newMovie);
  };

  return (
    <section aria-label="Compile a Tagalog movie from YouTube" className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
          Add Full Tagalog Movie
        </h1>
        <p className="mt-2 max-w-[65ch] text-sm text-[var(--pf-text-muted)]">
          Paste a YouTube link to any full-length Tagalog film to compile it into your local
          Pinoy Flix catalog. Entries stay saved on this device.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-6 lg:col-span-7"
        >
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-[var(--pf-danger)] bg-[var(--pf-surface-subtle)] p-3 text-sm text-[var(--pf-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="youtube-url"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              YouTube Video URL or ID
            </label>
            <input
              id="youtube-url"
              type="text"
              required
              value={youtubeInput}
              onChange={(e) => setYoutubeInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
            {youtubeInput.trim().length > 0 && (
              <div className="mt-2 flex items-center gap-1.5 text-xs">
                {parsedId && !isDuplicate ? (
                  <>
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-[var(--pf-success)]"
                      aria-hidden="true"
                    />
                    <span className="text-[var(--pf-success)]">
                      Detected video ID:{' '}
                      <span className="font-mono-tabular">{parsedId}</span>
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle
                      className="h-3.5 w-3.5 text-[var(--pf-warning)]"
                      aria-hidden="true"
                    />
                    <span className="text-[var(--pf-warning)]">
                      {isDuplicate
                        ? 'Already in your catalog'
                        : 'Waiting for a valid youtube.com or youtu.be link'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="movie-title"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              Film Title
            </label>
            <input
              id="movie-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Heneral Luna"
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="movie-genre"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Genre
              </label>
              <select
                id="movie-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value as Exclude<MovieGenre, 'All'>)}
                className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2.5 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="movie-year"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Release Year
              </label>
              <input
                id="movie-year"
                type="number"
                min={1930}
                max={2030}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2.5 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="movie-runtime"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Runtime (mins)
              </label>
              <input
                id="movie-runtime"
                type="number"
                min={30}
                max={400}
                value={runtimeMinutes}
                onChange={(e) => setRuntimeMinutes(e.target.value)}
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2.5 text-sm text-[var(--pf-text-ink)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="movie-director"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                Director
              </label>
              <input
                id="movie-director"
                type="text"
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                placeholder="e.g. Jerrold Tarog"
                className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="movie-channel"
                className="block text-sm font-medium text-[var(--pf-text-ink)]"
              >
                YouTube Channel
              </label>
              <input
                id="movie-channel"
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="e.g. ABS-CBN Star Cinema"
                className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="movie-cast"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              Lead Cast (comma separated)
            </label>
            <input
              id="movie-cast"
              type="text"
              value={castInput}
              onChange={(e) => setCastInput(e.target.value)}
              placeholder="e.g. John Arcilla, Mon Confiado"
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="movie-synopsis"
              className="block text-sm font-medium text-[var(--pf-text-ink)]"
            >
              Synopsis
            </label>
            <textarea
              id="movie-synopsis"
              rows={3}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Brief overview of the story..."
              className="mt-1.5 w-full rounded-lg border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2.5 text-sm text-[var(--pf-text-ink)] placeholder:text-[var(--pf-text-muted)] focus:border-[var(--pf-accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-2 text-sm font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--pf-accent)] px-5 py-2 text-sm font-medium text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Save to Catalog</span>
            </button>
          </div>
        </form>

        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--pf-text-ink)]">
              Catalog Entry Preview
            </h2>
            <div className="mt-4 overflow-hidden rounded-lg border border-[var(--pf-border)] bg-[var(--pf-surface-subtle)]">
              <div className="aspect-video w-full">
                {parsedId ? (
                  <MovieArtwork
                    youtubeId={parsedId}
                    title={title.trim() || 'Preview Film'}
                    fallbackArt={getFallbackForGenre(genre)}
                  />
                ) : (
                  <img
                    src={getFallbackForGenre(genre)}
                    alt="Default cinema preview"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="bg-[var(--pf-surface)] p-4">
                <p className="text-xs text-[var(--pf-text-muted)]">
                  <span>{genre}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular">{year || '2020'}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{channelName.trim() || 'YouTube Archive'}</span>
                </p>
                <p className="mt-1.5 text-base font-semibold text-[var(--pf-text-ink)]">
                  {title.trim() || 'Untitled Tagalog Film'}
                </p>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[var(--pf-text-muted)]">
                  {synopsis.trim() ||
                    'Your compiled synopsis and YouTube stream link will appear here.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
