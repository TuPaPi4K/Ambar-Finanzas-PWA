import React, { useEffect, useRef, useState } from 'react';
import { PeriodId } from '../types/ambar';
import { PERIODS } from '../utils/format';
import { MaterialIcon } from './MaterialIcon';

interface PeriodSelectorButtonProps {
  period: PeriodId;
  onSelectPeriod: (period: PeriodId) => void;
  align?: 'left' | 'right';
  showIcon?: boolean;
  iconSize?: number;
  className?: string;
}

export const PeriodSelectorButton: React.FC<PeriodSelectorButtonProps> = ({
  period,
  onSelectPeriod,
  align = 'right',
  showIcon = true,
  iconSize = 16,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Seleccionar período (${period})`}
        onClick={() => setOpen((prev) => !prev)}
        className={
          className ||
          'inline-flex shrink-0 items-center gap-1 min-h-[40px] px-2.5 sm:px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer'
        }
      >
        {showIcon && <MaterialIcon name="calendar_month" size={iconSize} />}
        <span>{period}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Períodos disponibles"
          className={`absolute z-50 mt-1.5 w-40 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-1.5 shadow-lg flex flex-col gap-0.5 ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {PERIODS.map((p) => {
            const active = p === period;
            return (
              <button
                key={p}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onSelectPeriod(p);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-gutter-sm py-2 rounded-lg font-label text-label-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                <span>{p}</span>
                {active && <MaterialIcon name="check" size={16} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
