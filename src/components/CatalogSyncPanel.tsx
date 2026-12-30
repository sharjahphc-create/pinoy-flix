import { Loader2, LogIn, LogOut, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CatalogMeta } from '../services/catalogSync';

interface CatalogSyncPanelProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  firestoreMovieCount: number;
  catalogMeta: CatalogMeta | null;
  isSyncing: boolean;
  syncStatusMessage: string | null;
  syncError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export function CatalogSyncPanel({
  user,
  authReady,
  isAdmin,
  firestoreMovieCount,
  catalogMeta,
  isSyncing,
  syncStatusMessage,
  syncError,
  onSignIn,
  onSignOut,
  onSyncNow,
}: CatalogSyncPanelProps) {
  const lastUpdatedText = catalogMeta?.lastSyncedAt
    ? new Date(catalogMeta.lastSyncedAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <h2 className="font-display text-base font-semibold text-[var(--pf-text-ink)]">
            Automatic Catalog Database
          </h2>
          <p className="text-xs leading-relaxed text-[var(--pf-text-muted)]">
            {firestoreMovieCount > 0 ? (
              <>
                <span className="font-mono-tabular font-medium text-[var(--pf-text-ink)]">
                  {firestoreMovieCount}
                </span>{' '}
                films stored live in Firestore
                {lastUpdatedText && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>Updated {lastUpdatedText}</span>
                  </>
                )}
                {catalogMeta && catalogMeta.lastSyncAdded > 0 && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>+{catalogMeta.lastSyncAdded} added last sync</span>
                  </>
                )}
              </>
            ) : (
              'Sign in as the catalog owner to populate Firestore and automatically add new Tagalog films.'
            )}
          </p>
          {syncStatusMessage && (
            <p className="text-xs font-medium text-[var(--pf-accent)]">
              {syncStatusMessage}
            </p>
          )}
          {syncError && (
            <p className="text-xs text-[var(--pf-danger)]">{syncError}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {authReady && !user && (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          )}

          {authReady && user && isAdmin && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncNow}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--pf-accent)] px-4 py-2 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] disabled:opacity-60"
            >
              {isSyncing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isSyncing ? 'Syncing...' : 'Sync New Movies'}</span>
            </button>
          )}

          {authReady && user && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
