import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-20 left-4 z-50 mx-auto flex max-w-md items-center gap-2.5 rounded-xl border border-[var(--pf-border)] bg-[var(--pf-surface)] px-4 py-3 text-xs font-medium text-[var(--pf-text-ink)] md:right-6 md:bottom-6 md:left-auto"
    >
      <WifiOff
        className="h-4 w-4 shrink-0 text-[var(--pf-warning)]"
        aria-hidden="true"
      />
      <span>Offline mode — showing your cached Pinoy Flix catalog.</span>
    </div>
  );
}
