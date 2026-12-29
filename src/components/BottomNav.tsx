import React from 'react';
import { Users, Wallet, ClipboardList, Settings, CalendarCheck, FileText, LogOut } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

export type OwnerTab = 'labors' | 'cashbook' | 'totalLabor' | 'settings';
export type WorkerTab = 'attendance' | 'report';

interface OwnerBottomNavProps {
  active: OwnerTab;
  onChange: (tab: OwnerTab) => void;
}

export const OwnerBottomNav: React.FC<OwnerBottomNavProps> = ({ active, onChange }) => {
  const { t } = useSettings();
  const items: { id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'labors', label: t.labors, icon: Users },
    { id: 'cashbook', label: t.cashbook, icon: Wallet },
    { id: 'totalLabor', label: t.totalLabor, icon: ClipboardList },
    { id: 'settings', label: t.settings, icon: Settings },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur safe-bottom no-print">
      <div className="mx-auto grid max-w-2xl grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
                isActive ? 'text-brand' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-blue-50' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

interface WorkerBottomNavProps {
  active: WorkerTab;
  onChange: (tab: WorkerTab) => void;
  onLogout: () => void;
}

export const WorkerBottomNav: React.FC<WorkerBottomNavProps> = ({
  active,
  onChange,
  onLogout,
}) => {
  const { t } = useSettings();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur safe-bottom no-print">
      <div className="mx-auto grid max-w-2xl grid-cols-3">
        <button
          type="button"
          onClick={() => onChange('attendance')}
          className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition-colors ${
            active === 'attendance' ? 'text-brand' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span
            className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
              active === 'attendance' ? 'bg-blue-50' : ''
            }`}
          >
            <CalendarCheck className="h-5 w-5" />
          </span>
          <span>{t.myAttendance}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange('report')}
          className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold transition-colors ${
            active === 'report' ? 'text-brand' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span
            className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
              active === 'report' ? 'bg-blue-50' : ''
            }`}
          >
            <FileText className="h-5 w-5" />
          </span>
          <span>{t.myReport}</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50/60 transition-colors"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-full">
            <LogOut className="h-5 w-5" />
          </span>
          <span>{t.logout}</span>
        </button>
      </div>
    </nav>
  );
};
