import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AdvanceRecord, AttendanceRecord, Labor, MonthlySummary } from '../types';
import { formatDayCount, formatWeekRangeLabel, getWeekDates, parseISODate } from './calculations';
import { getMonthName, getShortWeekday } from './i18n';

function moneyAscii(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `Rs. ${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface ReportPdfParams {
  businessName: string;
  labor: Labor;
  mode: 'weekly' | 'monthly';
  year: number;
  monthIndex: number;
  weekStart: string; // Monday YYYY-MM-DD
  summary: MonthlySummary;
  attendance: AttendanceRecord[];
  advances: AdvanceRecord[];
}

export function buildReportPdfBlob(params: ReportPdfParams): { blob: Blob; filename: string } {
  const { businessName, labor, mode, year, monthIndex, weekStart, summary, attendance, advances } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 36;

  const isWeekly = mode === 'weekly';
  const periodLabel = isWeekly
    ? formatWeekRangeLabel(weekStart, 'en', { includeYear: true, padDay: true })
    : `${getMonthName(monthIndex, 'en')} ${year}`;
  const headerSubtitle = isWeekly
    ? `Weekly Report: ${periodLabel}`
    : `Monthly Attendance & Wage Statement  |  ${periodLabel}`;

  // Header Banner
  doc.setFillColor(29, 78, 216); // #1D4ED8
  doc.rect(0, 0, pageW, 74, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`${businessName} - Labor Report`, margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(headerSubtitle, margin, 56);

  // Worker Details Card
  const cardTop = 94;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, cardTop, pageW - margin * 2, 74, 8, 8, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(labor.name, margin + 16, cardTop + 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Phone: ${labor.phone || 'N/A'}`, margin + 16, cardTop + 46);
  doc.text(
    isWeekly ? `Week Range: ${periodLabel}` : `Month / Year: ${periodLabel}`,
    margin + 16,
    cardTop + 62
  );

  const rightCol = pageW / 2 + 20;
  doc.text(
    `Salary: ${moneyAscii(Number(labor.salary_amount))} / ${labor.salary_type === 'monthly' ? 'monthly' : 'daily'}`,
    rightCol,
    cardTop + 46
  );
  doc.text(`OT Rate: ${moneyAscii(Number(labor.ot_rate))} / hour`, rightCol, cardTop + 62);

  // Attendance Summary Boxes
  const sumTop = cardTop + 92;
  const boxGap = 10;
  const boxW = (pageW - margin * 2 - boxGap * 3) / 4;
  const summaryBoxes = [
    { label: 'Present', value: formatDayCount(summary.presentDays), color: [22, 163, 74] as const },
    { label: 'Absent', value: String(summary.absentDays), color: [220, 38, 38] as const },
    { label: 'OT (Hours)', value: `${formatDayCount(summary.otHours)}h`, color: [234, 88, 12] as const },
    { label: 'Week Off / PL', value: String(summary.weekOffDays), color: [124, 58, 237] as const },
  ];

  summaryBoxes.forEach((b, i) => {
    const x = margin + i * (boxW + boxGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, sumTop, boxW, 52, 6, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(b.color[0], b.color[1], b.color[2]);
    doc.text(b.value, x + boxW / 2, sumTop + 24, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(b.label, x + boxW / 2, sumTop + 40, { align: 'center' });
  });

  // Payment Summary Table
  autoTable(doc, {
    startY: sumTop + 70,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Payment Summary', 'Amount']],
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold', fontSize: 10 },
    bodyStyles: { fontSize: 10, textColor: [15, 23, 42] },
    columnStyles: {
      1: { halign: 'right', cellWidth: 140 },
    },
    body: [
      ['Basic Earnings', moneyAscii(summary.basicEarnings)],
      ['Overtime Earnings', moneyAscii(summary.overtimeEarnings)],
      [
        { content: 'Total Earnings', styles: { fontStyle: 'bold' } },
        { content: moneyAscii(summary.totalEarnings), styles: { fontStyle: 'bold' } },
      ],
      [
        { content: 'Advance Payments', styles: { textColor: [220, 38, 38] } },
        { content: `- ${moneyAscii(summary.totalAdvance)}`, styles: { textColor: [220, 38, 38] } },
      ],
      [
        {
          content: 'Net Payment',
          styles: { fontStyle: 'bold', fillColor: [239, 246, 255], textColor: [29, 78, 216], fontSize: 11 },
        },
        {
          content: moneyAscii(summary.netPayment),
          styles: { fontStyle: 'bold', fillColor: [239, 246, 255], textColor: [29, 78, 216], fontSize: 11 },
        },
      ],
    ],
  });

  // Build Attendance Details rows combining attendance & advances by date
  const advByDate = new Map<string, number>();
  for (const a of advances) {
    advByDate.set(a.date, (advByDate.get(a.date) || 0) + Number(a.amount || 0));
  }
  const attByDate = new Map<string, AttendanceRecord>();
  for (const r of attendance) {
    attByDate.set(r.date, r);
  }
  const allDates = isWeekly
    ? getWeekDates(weekStart)
    : Array.from(new Set([...attByDate.keys(), ...advByDate.keys()])).sort();

  const detailRows = allDates.map((d) => {
    const rec = attByDate.get(d);
    const adv = advByDate.get(d) || 0;
    const statusLabel = rec
      ? rec.status === '½'
        ? '1/2'
        : rec.status === 'P+½'
          ? 'P+1/2'
          : rec.status
      : '-';
    const approvalSuffix = rec?.approval_status === 'pending' ? ' (Pending)' : '';
    const dateLabel = isWeekly
      ? `${d} (${getShortWeekday(parseISODate(d).getDay(), 'en')})`
      : d;
    return [
      dateLabel,
      `${statusLabel}${approvalSuffix}`,
      rec && Number(rec.ot_hours) > 0 ? `${formatDayCount(Number(rec.ot_hours))}h` : '-',
      adv > 0 ? moneyAscii(adv) : 'Rs. 0',
      rec?.notes || '',
    ];
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 360;

  autoTable(doc, {
    startY: lastY + 20,
    margin: { left: margin, right: margin },
    theme: 'striped',
    head: [['Date', 'Status', 'OT Hrs', 'Advance', 'Notes']],
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: isWeekly ? 110 : 82 },
      1: { cellWidth: 82 },
      2: { cellWidth: 54, halign: 'center' },
      3: { cellWidth: 90, halign: 'right' },
    },
    body: detailRows.length > 0 ? detailRows : [['-', 'No entries recorded', '-', '-', '']],
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Generated by ${businessName}  •  Page ${i} of ${pageCount}`,
      pageW / 2,
      doc.internal.pageSize.getHeight() - 18,
      { align: 'center' }
    );
  }

  const safeName = labor.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Worker';
  const filePeriod = isWeekly
    ? `Week_${weekStart}`
    : `${getMonthName(monthIndex, 'en')}_${year}`;
  const filename = `DSP_Report_${safeName}_${filePeriod}.pdf`;
  return { blob: doc.output('blob'), filename };
}

export async function shareOrDownloadPdf(
  params: ReportPdfParams & { forceDownload?: boolean }
): Promise<'shared' | 'downloaded'> {
  const { blob, filename } = buildReportPdfBlob(params);
  const file = new File([blob], filename, { type: 'application/pdf' });

  const periodText =
    params.mode === 'weekly'
      ? `Weekly Report: ${formatWeekRangeLabel(params.weekStart, 'en', { includeYear: true, padDay: true })}`
      : `${getMonthName(params.monthIndex, 'en')} ${params.year}`;

  if (!params.forceDownload && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: `${params.businessName} - ${params.labor.name} Report`,
        text: `Labor report for ${params.labor.name} (${periodText})`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}

export function buildWhatsAppReportUrl(params: {
  businessName: string;
  labor: Labor;
  mode: 'weekly' | 'monthly';
  year: number;
  monthIndex: number;
  weekStart: string;
  summary: MonthlySummary;
  currency: string;
}): string {
  const { businessName, labor, mode, year, monthIndex, weekStart, summary, currency } = params;
  const periodLine =
    mode === 'weekly'
      ? `Weekly Report: ${formatWeekRangeLabel(weekStart, 'en', { includeYear: true, padDay: true })}`
      : `Month: ${getMonthName(monthIndex, 'en')} ${year}`;
  const text = [
    `*${businessName} - Labor Report*`,
    `Name: ${labor.name}`,
    periodLine,
    ``,
    `Present: ${formatDayCount(summary.presentDays)}`,
    `Absent: ${summary.absentDays}`,
    `OT Hours: ${formatDayCount(summary.otHours)}h`,
    `Week Off/PL: ${summary.weekOffDays}`,
    ``,
    `Basic Earnings: ${currency}${summary.basicEarnings.toLocaleString('en-IN')}`,
    `Overtime: ${currency}${summary.overtimeEarnings.toLocaleString('en-IN')}`,
    `Total Earnings: ${currency}${summary.totalEarnings.toLocaleString('en-IN')}`,
    `Advance: -${currency}${summary.totalAdvance.toLocaleString('en-IN')}`,
    `*Net Payment: ${currency}${summary.netPayment.toLocaleString('en-IN')}*`,
  ].join('\n');

  const digits = (labor.phone || '').replace(/\D/g, '');
  const waPhone = digits.length === 10 ? `91${digits}` : digits;
  return waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}
