import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl border border-warning/40 bg-card/95 backdrop-blur-md px-3 py-2 text-xs font-medium text-warning shadow-lg animate-fade-in"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modo Offline — Dados salvos localmente</span>
    </div>
  );
};
