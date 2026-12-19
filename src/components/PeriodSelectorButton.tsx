import React, { useEffect, useRef, useState } from 'react';
import { PeriodId } from '../types/ambar';
import {
  formatPeriodId,
  getCurrentPeriodId,
  getYearPeriodId,
  MONTHS_TITLE,
  parsePeriodId,
} from '../utils/format';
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
  const parsed = parsePeriodId(period);
  const [viewYear, setViewYear] = useState<number>(parsed.year);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const currentPeriod = getCurrentPeriodId();
  const currentParsed = parsePeriodId(currentPeriod);
  const yearPeriodId = getYearPeriodId(viewYear);
  const isViewingSelectedYear = parsed.isYear && parsed.year === viewYear;

  useEffect(() => {
    if (open) {
      setViewYear(parsePeriodId(period).year);
    }
  }, [open, period]);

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

  const selectAndClose = (nextPeriod: PeriodId) => {
    onSelectPeriod(nextPeriod);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Seleccionar período (${period})`}
        onClick={() => setOpen((prev) => !prev)}
        className={
          className ||
          'inline-flex shrink-0 items-center gap-1 min-h-[40px] px-2.5 sm:px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer'
        }
      >
        {showIcon && (
          <MaterialIcon
            name={parsed.isYear ? 'calendar_today' : 'calendar_month'}
            size={iconSize}
          />
        )}
        <span>{period}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selector de mes y año"
          className={`absolute z-50 mt-1.5 w-64 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm shadow-xl flex flex-col gap-gutter-xs ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {/* Year navigation header */}
          <div className="flex items-center justify-between gap-1 px-1">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Año anterior"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <MaterialIcon name="chevron_left" size={18} />
            </button>
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Año siguiente"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <MaterialIcon name="chevron_right" size={18} />
            </button>
          </div>

          {/* 12-month grid */}
          <div className="grid grid-cols-3 gap-1">
            {MONTHS_TITLE.map((abbr, idx) => {
              const id = formatPeriodId(viewYear, idx);
              const active = !parsed.isYear && period === id;
              const isCurrentReal =
                currentParsed.year === viewYear &&
                currentParsed.monthIndex === idx;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectAndClose(id)}
                  className={`py-2 px-1 rounded-lg font-label text-label-sm transition-colors cursor-pointer relative ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : isCurrentReal
                        ? 'bg-butter-bg/70 dark:bg-dark-butter-bg/70 text-butter-fg dark:text-dark-butter-fg hover:opacity-90'
                        : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  {abbr}
                </button>
              );
            })}
          </div>

          {/* Annual & current month quick actions */}
          <div className="pt-1 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1">
            <button
              type="button"
              aria-pressed={isViewingSelectedYear}
              onClick={() => selectAndClose(yearPeriodId)}
              className={`flex-1 py-1.5 px-2 rounded-lg font-label text-label-sm inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isViewingSelectedYear
                  ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <MaterialIcon name="bar_chart" size={14} />
              <span>Todo {viewYear}</span>
            </button>
            <button
              type="button"
              onClick={() => selectAndClose(currentPeriod)}
              className="py-1.5 px-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
            >
              Hoy
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
