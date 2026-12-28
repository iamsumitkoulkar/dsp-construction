import React, { useState } from 'react';
import { CheckCheck, Check, Edit3, Clock } from 'lucide-react';
import type { PendingApprovalItem } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { formatDisplayDate, getInitials } from '../../lib/calculations';
import { Modal } from '../Modal';

interface PendingApprovalsModalProps {
  open: boolean;
  onClose: () => void;
  items: PendingApprovalItem[];
  onApproveOne: (item: PendingApprovalItem) => Promise<void>;
  onApproveAll: () => Promise<void>;
  onChangeOne: (item: PendingApprovalItem) => void;
}

export const PendingApprovalsModal: React.FC<PendingApprovalsModalProps> = ({
  open,
  onClose,
  items,
  onApproveOne,
  onApproveAll,
  onChangeOne,
}) => {
  const { settings, t } = useSettings();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);

  const handleApproveAll = async () => {
    setBusyAll(true);
    try {
      await onApproveAll();
      onClose();
    } finally {
      setBusyAll(false);
    }
  };

  const handleApproveOne = async (item: PendingApprovalItem) => {
    setBusyId(item.id);
    try {
      await onApproveOne(item);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${t.pendingApprovals} (${items.length})`}
      variant="sheet"
      maxWidthClass="max-w-lg"
    >
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">{t.noData}</p>
      ) : (
        <div className="space-y-3">
          {items.length > 1 && (
            <button
              type="button"
              disabled={busyAll}
              onClick={handleApproveAll}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-present py-2.5 text-sm font-bold text-white shadow-sm hover:bg-green-700 disabled:opacity-60 transition"
            >
              <CheckCheck className="h-4 w-4" />
              <span>{t.approveAll} ({items.length})</span>
            </button>
          )}

          <div className="space-y-2.5">
            {items.map((item) => {
              const name = item.labor?.name || 'Worker';
              const isPresent = item.status === 'P';
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">
                        {getInitials(name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                        <p className="text-xs text-slate-500">
                          {formatDisplayDate(item.date, settings.language)}
                          {item.check_in && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-slate-600">
                              <Clock className="h-3 w-3" />
                              {item.check_in.slice(0, 5)}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex h-8 min-w-[34px] items-center justify-center rounded-full px-2 text-xs font-extrabold text-white shrink-0 ${
                        isPresent ? 'bg-present' : 'bg-absent'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {item.notes && (
                    <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs text-slate-600 border border-amber-100">
                      {item.notes}
                    </p>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeOne(item)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white py-2 text-xs font-bold text-slate-700 hover:bg-gray-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{t.change}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id || busyAll}
                      onClick={() => handleApproveOne(item)}
                      className="flex items-center justify-center gap-1.5 rounded-lg bg-present py-2 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.approve}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
};
