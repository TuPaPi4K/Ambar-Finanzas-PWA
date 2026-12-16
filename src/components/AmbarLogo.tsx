import React, { useState } from 'react';
import { AMBAR_LOGO_URL } from '../data/seedData';

interface AmbarLogoProps {
  className?: string;
}

export const AmbarLogo: React.FC<AmbarLogoProps> = ({
  className = 'w-8 h-8',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`${className} shrink-0`}
        role="img"
        aria-label="Logo Ambar"
      >
        <rect width="64" height="64" rx="16" fill="#E8DAFF" />
        <path
          d="M32 13C24 22 19 29 19 37C19 44.18 24.82 50 32 50C39.18 50 45 44.18 45 37C45 29 40 22 32 13Z"
          fill="#534372"
        />
        <path
          d="M32 23C27 29 24 33 24 37C24 41.42 27.58 45 32 45C36.42 45 40 41.42 40 37C40 33 37 29 32 23Z"
          fill="#FDCAAB"
        />
        <circle cx="32" cy="37" r="3.5" fill="#534372" />
      </svg>
    );
  }

  return (
    <img
      src={AMBAR_LOGO_URL}
      alt="Logo Ambar"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0`}
    />
  );
};
