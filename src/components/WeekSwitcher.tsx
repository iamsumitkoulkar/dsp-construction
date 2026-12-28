import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { addDaysISO, formatWeekRangeLabel } from '../lib/calculations';

interface WeekSwitcherProps {
  weekStart: string; // Monday YYYY-MM-DD
  onChange: (weekStart: string) => void;
  className?: string;
}

export const WeekSwitcher: React.FC<WeekSwitcherProps> = ({
  weekStart,
  onChange,
  className = '',
}) => {
  const { settings } = useSettings();

  return (
    <div
      className={`flex items-center justify-between rounded-xl bg-white px-2 py-2 shadow-card border border-gray-100 ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange(addDaysISO(weekStart, -7))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-brand active:scale-95 transition"
        aria-label="Previous Week"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <span className="text-[15px] font-bold text-slate-800 tracking-tight">
        {formatWeekRangeLabel(weekStart, settings.language)}
      </span>
      <button
        type="button"
        onClick={() => onChange(addDaysISO(weekStart, 7))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-brand active:scale-95 transition"
        aria-label="Next Week"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
};
