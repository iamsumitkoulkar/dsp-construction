import React, { useState } from 'react';
import { Copy, Check, MessageCircle } from 'lucide-react';
import type { Labor, MonthlySummary } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { formatCurrency, formatWeekRangeLabel, getInitials, getAvatarColor } from '../../lib/calculations';
import { Modal } from '../Modal';

export interface WorkerWeeklyBreakdownItem {
  labor: Labor;
  summary: MonthlySummary;
}

interface WeeklyBreakdownModalProps {
  open: boolean;
  onClose: () => void;
  weekStart: string;
  items: WorkerWeeklyBreakdownItem[];
  totalEarnings: number;
  totalAdvance: number;
  grandTotalNetPayable: number;
  onSelectWorker?: (labor: Labor) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export const WeeklyBreakdownModal: React.FC<WeeklyBreakdownModalProps> = ({
  open,
  onClose,
  weekStart,
  items,
  totalEarnings,
  totalAdvance,
  grandTotalNetPayable,
  onSelectWorker,
  onToast,
}) => {
  const { settings, t } = useSettings();
  const [copied, setCopied] = useState(false);

  const weekLabelEn = formatWeekRangeLabel(weekStart, 'en', { includeYear: true, padDay: true });
  const weekLabelDisplay = formatWeekRangeLabel(weekStart, settings.language, {
    includeYear: true,
    padDay: true,
  });

  const buildSummaryText = () => {
    const business = settings.businessName || t.appName;
    const c = settings.currency;
    const lines: string[] = [
      `*${business} - Weekly Payout Summary*`,
      `Week: ${weekLabelEn} (Mon-Sun)`,
      ``,
    ];

    for (const { labor, summary } of items) {
      lines.push(
        `• ${labor.name}: Earnings ${c}${summary.totalEarnings.toLocaleString('en-IN')} | Adv -${c}${summary.totalAdvance.toLocaleString('en-IN')} | *Net ${c}${summary.netPayment.toLocaleString('en-IN')}*`
      );
    }

    lines.push(``);
    lines.push(`Total Earnings: ${c}${totalEarnings.toLocaleString('en-IN')}`);
    lines.push(`Total Advance: -${c}${totalAdvance.toLocaleString('en-IN')}`);
    lines.push(`*Grand Total Net Payable: ${c}${grandTotalNetPayable.toLocaleString('en-IN')}*`);

    return lines.join('\n');
  };

  const handleCopy = async () => {
    const text = buildSummaryText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onToast('success', t.summaryCopied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older mobile webviews
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        onToast('success', t.summaryCopied);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        onToast('error', 'Could not copy summary');
      }
      document.body.removeChild(ta);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(buildSummaryText())}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.weeklyBreakdown}
      subtitle={`${t.sundayPayout} • ${weekLabelDisplay}`}
      variant="sheet"
      maxWidthClass="max-w-lg"
    >
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">{t.noData}</p>
      ) : (
        <div className="space-y-3">
          {/* Column Header */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-2 pb-1.5 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <div>{t.name}</div>
            <div className="text-right w-[74px]">{t.totalEarnings}</div>
            <div className="text-right w-[66px]">{t.advance}</div>
            <div className="text-right w-[76px]">{t.netPayment}</div>
          </div>

          {/* Worker Rows */}
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white overflow-hidden">
            {items.map(({ labor, summary }) => (
              <button
                key={labor.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectWorker?.(labor);
                }}
                className="grid w-full grid-cols-[1fr_auto_auto_auto] items-center gap-2 px-2.5 py-3 text-left hover:bg-blue-50/50 active:bg-blue-50 transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white ${getAvatarColor(
                      labor.id
                    )}`}
                  >
                    {getInitials(labor.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{labor.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {t.basicPlusOt}: {formatCurrency(summary.basicEarnings, settings.currency)}
                      {summary.overtimeEarnings > 0
                        ? ` + ${formatCurrency(summary.overtimeEarnings, settings.currency)}`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="w-[74px] text-right text-xs font-semibold text-slate-800 tabular-nums">
                  {formatCurrency(summary.totalEarnings, settings.currency)}
                </div>
                <div className="w-[66px] text-right text-xs font-bold text-absent tabular-nums">
                  {summary.totalAdvance > 0
                    ? `-${formatCurrency(summary.totalAdvance, settings.currency)}`
                    : `${settings.currency}0`}
                </div>
                <div className="w-[76px] text-right text-xs font-extrabold text-brand tabular-nums">
                  {formatCurrency(summary.netPayment, settings.currency)}
                </div>
              </button>
            ))}
          </div>

          {/* Grand Total Summary */}
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>{t.totalEarnings}</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatCurrency(totalEarnings, settings.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-absent">
              <span>{t.advancePayments}</span>
              <span className="font-bold tabular-nums">
                - {formatCurrency(totalAdvance, settings.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-blue-200 pt-2 mt-1">
              <span className="text-sm font-extrabold text-brand">{t.grandTotalNetPayable}</span>
              <span className="text-lg font-extrabold text-brand tabular-nums">
                {formatCurrency(grandTotalNetPayable, settings.currency)}
              </span>
            </div>
          </div>

          {/* Copy & WhatsApp Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-3 text-xs font-bold text-slate-800 hover:bg-gray-50 active:scale-[0.98] transition"
            >
              {copied ? <Check className="h-4 w-4 text-present" /> : <Copy className="h-4 w-4 text-brand" />}
              <span>{copied ? 'Copied!' : t.copySummary}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-present py-3 text-xs font-bold text-white shadow-sm hover:bg-green-700 active:scale-[0.98] transition"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t.shareWhatsApp}</span>
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
};
