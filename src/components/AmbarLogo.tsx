import React, { useEffect, useState } from 'react';
import { AMBAR_LOGO_URL } from '../data/seedData';

export const CUSTOM_LOGO_STORAGE_KEY = 'ambar_custom_logo_v1';

interface AmbarLogoProps {
  className?: string;
}

export const AmbarLogo: React.FC<AmbarLogoProps> = ({
  className = 'w-8 h-8',
}) => {
  const [customSrc, setCustomSrc] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const syncLogo = () => {
      try {
        setCustomSrc(localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY));
        setFailed(false);
      } catch {
        setCustomSrc(null);
      }
    };
    window.addEventListener('ambar-logo-updated', syncLogo);
    window.addEventListener('storage', syncLogo);
    return () => {
      window.removeEventListener('ambar-logo-updated', syncLogo);
      window.removeEventListener('storage', syncLogo);
    };
  }, []);

  const src = customSrc || AMBAR_LOGO_URL;

  if (failed && !customSrc) {
    return (
      <div
        role="img"
        aria-label="Logo Ambar"
        title="El enlace privado de Stitch requiere sesión de Google; puedes subir tu logo_ambar.png en Ajustes"
        className={`${className} shrink-0 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center font-headline font-bold text-light-on-surface dark:text-dark-on-surface select-none`}
      >
        A
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Logo Ambar"
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0`}
    />
  );
};
