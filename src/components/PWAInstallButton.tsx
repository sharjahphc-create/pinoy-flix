import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'rail' | 'compact';
}

export function PWAInstallButton({ variant = 'rail' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isCompact = variant === 'compact';

  const buttonClasses = isCompact
    ? 'inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-canvas)] px-3 py-2 text-xs font-semibold text-[var(--pf-text-ink)] transition-colors hover:bg-[var(--pf-surface-subtle)] active:scale-[0.98]'
    : 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--pf-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)] active:scale-[0.98]';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClasses}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{isCompact ? 'Install' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={buttonClasses}
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isCompact ? 'Install' : 'Install App'}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-t-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-6 sm:rounded-2xl pb-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[var(--pf-border)] sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <h2
                  id="ios-install-title"
                  className="font-display text-lg font-semibold text-[var(--pf-text-ink)]"
                >
                  Install Pinoy Flix
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--pf-text-muted)] hover:bg-[var(--pf-surface-subtle)] hover:text-[var(--pf-text-ink)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--pf-text-muted)]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[var(--pf-text-ink)]">
                    1.
                  </span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-[var(--pf-text-ink)]">
                      Share <Share className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>{' '}
                    button in your Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[var(--pf-text-ink)]">
                    2.
                  </span>
                  <span>
                    Scroll down and select{' '}
                    <strong className="font-semibold text-[var(--pf-text-ink)]">
                      Add to Home Screen
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[var(--pf-text-ink)]">
                    3.
                  </span>
                  <span>
                    Tap{' '}
                    <strong className="font-semibold text-[var(--pf-text-ink)]">
                      Add
                    </strong>{' '}
                    to launch Pinoy Flix full-screen like a native app.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 min-h-[44px] w-full rounded-xl bg-[var(--pf-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--pf-accent-contrast)] transition-colors hover:bg-[var(--pf-accent-hover)]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
