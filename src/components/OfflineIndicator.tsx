import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { MaterialIcon } from './MaterialIcon';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-gutter-xs rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm shadow-sm"
    >
      <MaterialIcon name="cloud_off" size={16} />
      <span>Modo sin conexión · Datos locales activos</span>
    </div>
  );
};
