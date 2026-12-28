import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { getMonthName } from '../lib/i18n';

interface MonthSwitcherProps {
  year: number;
  monthIndex: number; // 0-11
  onChange: (year: number, monthIndex: number) => void;
  className?: string;
}

export const MonthSwitcher: React.FC<MonthSwitcherProps> = ({
  year,
  monthIndex,
  onChange,
  className = '',
}) => {
  const { settings } = useSettings();

  const handlePrev = () => {
    if (monthIndex === 0) onChange(year - 1, 11);
    else onChange(year, monthIndex - 1);
  };

  const handleNext = () => {
    if (monthIndex === 11) onChange(year + 1, 0);
    else onChange(year, monthIndex + 1);
  };

  return (
    <div
      className={`flex items-center justify-between rounded-xl bg-white px-2 py-2 shadow-card border border-gray-100 ${className}`}
    >
      <button
        type="button"
        onClick={handlePrev}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-brand active:scale-95 transition"
        aria-label="Previous Month"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <span className="text-[15px] font-bold text-slate-800 tracking-tight">
        {getMonthName(monthIndex, settings.language)} {year}
      </span>
      <button
        type="button"
        onClick={handleNext}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-brand active:scale-95 transition"
        aria-label="Next Month"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
};
