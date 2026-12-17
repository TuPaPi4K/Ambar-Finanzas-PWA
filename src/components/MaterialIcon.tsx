import React from 'react';

interface MaterialIconProps {
  name: string;
  size?: number;
  className?: string;
}

export const MaterialIcon: React.FC<MaterialIconProps> = ({
  name,
  size = 20,
  className = '',
}) => {
  return (
    <span
      className={`material-symbols-outlined shrink-0 select-none ${className}`}
      style={{ fontSize: `${size}px` }}
      aria-hidden="true"
    >
      {name}
    </span>
  );
};
