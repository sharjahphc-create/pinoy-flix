import { Clock, Monitor, Moon, PlusSquare, Sun, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CatalogMeta } from '../services/catalogSync';
import type { ThemePreference } from '../types/movie';
import { CatalogSyncPanel } from './CatalogSyncPanel';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  totalMovies: number;
  firestoreMovieCount: number;
  watchlistCount: number;
  historyCount: number;
  catalogMeta: CatalogMeta | null;
  isSyncing: boolean;
  syncStatusMessage: string | null;
  syncError: string | null;
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onGoToSubmit: () => void;
  onGoToHistory?: () => void;
  onClearWatchlist: () => void;
  onClearHistory: () => void;
}

const THEME_OPTIONS = [
  { value: 'system' as const, label: 'System', Icon: Monitor },
  { value: 'light' as const, label: 'Light', Icon: Sun },
  { value: 'dark' as const, label: 'Dark', Icon: Moon },
];

export function SettingsView({
  user,
  authReady,
  isAdmin,
  totalMovies,
  firestoreMovieCount,
  watchlistCount,
  historyCount,
  catalogMeta,
  isSyncing,
  syncStatusMessage,
  syncError,
  themePref,
  onChangeTheme,
  onSignIn,
  onSignOut,
  onSyncNow,
  onGoToSubmit,
  onGoToHistory,
  onClearWatchlist,
  onClearHistory,
}: SettingsViewProps) {
  return (
    <section aria-label="Settings" className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[var(--pf-border)] pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--pf-text-ink)] sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--pf-text-muted)]">
          Manage your account, automatic catalog sync, appearance, and saved data.
        </p>
      </div>

      {/* Account & Automatic Catalog Sync */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold tracking-wide text-[var(--pf-text-muted)] uppercase">
          Account & Catalog Sync
        </h2>
        <CatalogSyncPanel
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          firestoreMovieCount={firestoreMovieCount}
          catalogMeta={catalogMeta}
          isSyncing={isSyncing}
          syncStatusMessage={syncStatusMessage}
          syncError={syncError}
          onSignIn={onSignIn}
          onSignOut={onSignOut}
          onSyncNow={onSyncNow}
        />
      </div>

      {/* Add Title / Catalog */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold tracking-wide text-[var(--pf-text-muted)] uppercase">
          Catalog
        </h2>
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5 sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1">
            <h3 className="text-sm font-semibold text-[var(--pf-text-ink)]">
              Add a Tagalog Movie
            </h3>
            <p className="text-xs leading-relaxed text-[var(--pf-text-muted)]">
              <span className="font-mono-tabular font-medium text-[var(--pf-text-ink)]">
                {totalMovies}
              </span>{' '}
              full-length films currently in your library. Add a film link to
              auto-fill details and vertical poster art.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSubmit}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
          >
            <PlusSquare className="h-4 w-4" aria-hidden="true" />
            <span>Add Title</span>
          </button>
        </div>
      </div>

      {/* Appearance */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold tracking-wide text-[var(--pf-text-muted)] uppercase">
          Appearance
        </h2>
        <div className="rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-[var(--pf-text-ink)]">
                Theme
              </h3>
              <p className="mt-0.5 text-xs text-[var(--pf-text-muted)]">
                Choose light, dark, or match your device setting.
              </p>
            </div>
            <div
              role="group"
              aria-label="Theme preference"
              className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] p-1 sm:w-64"
            >
              {THEME_OPTIONS.map(({ value, label, Icon }) => {
                const active = themePref === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onChangeTheme(value)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border border-[var(--pf-border)] bg-[var(--pf-surface)] text-[var(--pf-text-ink)]'
                        : 'text-[var(--pf-text-muted)] hover:text-[var(--pf-text-ink)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* App Install */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold tracking-wide text-[var(--pf-text-muted)] uppercase">
          App
        </h2>
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-[var(--pf-text-ink)]">
              Install Pinoy Flix
            </h3>
            <p className="mt-0.5 text-xs text-[var(--pf-text-muted)]">
              Add Pinoy Flix to your home screen for quick full-screen access.
            </p>
          </div>
          <div className="shrink-0 sm:w-44">
            <PWAInstallButton variant="rail" />
          </div>
        </div>
      </div>

      {/* Saved Data */}
      {(onGoToHistory || watchlistCount > 0 || historyCount > 0) && (
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold tracking-wide text-[var(--pf-text-muted)] uppercase">
            Library & Saved Data
          </h2>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
            {onGoToHistory && (
              <button
                type="button"
                onClick={onGoToHistory}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:border-[var(--pf-accent)] hover:text-[var(--pf-accent)]"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Watch History ({historyCount})</span>
              </button>
            )}
            {watchlistCount > 0 && (
              <button
                type="button"
                onClick={onClearWatchlist}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-xs font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Watchlist ({watchlistCount})</span>
              </button>
            )}
            {historyCount > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-4 py-2 text-xs font-medium text-[var(--pf-danger)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear History & Progress ({historyCount})</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
