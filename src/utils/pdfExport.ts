import { WeeklyRecap } from '../types/study';
import { formatDayAndDate, formatDuration } from './dateUtils';

function toPdfAscii(input: string): string {
  const normalized = input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2192/g, '->')
    .replace(/[^\x20-\x7E]/g, ' ');

  return normalized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Builds a minimal, standards-compliant PDF 1.4 document (US Letter)
 * containing the StudySprint Weekly Recap so "Save as PDF" works offline
 * and inside embedded preview iframes where window.print() is blocked.
 */
export function buildWeeklyRecapPdfBlob(recap: WeeklyRecap): Blob {
  const deltaPrefix = recap.deltaMinutes >= 0 ? '+' : '-';
  const deltaText = `${deltaPrefix}${formatDuration(Math.abs(recap.deltaMinutes))} vs prior 7 days`;
  const confText =
    recap.avgConfidence !== null
      ? `${recap.avgConfidence.toFixed(1)} / 5` +
        (recap.confidenceDelta !== null
          ? ` (${recap.confidenceDelta >= 0 ? '+' : ''}${recap.confidenceDelta.toFixed(1)} vs prior 7 days)`
          : '')
      : 'No ratings yet';

  const ops: string[] = [];

  const drawText = (
    font: 'F1' | 'F2',
    size: number,
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    text: string
  ) => {
    ops.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x} ${y} Tm (${toPdfAscii(text)}) Tj ET`
    );
  };

  // Header accent bar
  ops.push('0.114 0.306 0.847 rg 48 716 516 36 re f');
  drawText('F2', 15, 62, 729, 1, 1, 1, 'StudySprint - Smart Study Planner');

  // Document title & rolling window
  drawText('F2', 18, 48, 682, 0.11, 0.098, 0.09, 'Weekly Recap');
  drawText(
    'F1',
    11,
    48,
    664,
    0.341,
    0.325,
    0.306,
    `Rolling 7-day period: ${recap.periodStart} to ${recap.periodEnd}`
  );

  // Hairline rule
  ops.push('0.898 0.875 0.827 RG 1 w 48 650 m 564 650 l S');

  let y = 622;
  const drawRow = (label: string, value: string) => {
    drawText('F2', 11, 48, y, 0.341, 0.325, 0.306, label);
    const wrapped = wrapLines(value, 54);
    for (const line of wrapped) {
      drawText('F1', 12, 235, y, 0.11, 0.098, 0.09, line);
      y -= 18;
    }
    y -= 6;
  };

  drawText('F2', 13, 48, y, 0.114, 0.306, 0.847, 'Overview');
  y -= 24;

  drawRow(
    'Total Study Time:',
    `${formatDuration(recap.totalMinutes)} (${deltaText})`
  );
  drawRow(
    'Sessions Logged:',
    `${recap.sessionsCount} (Prior 7 days: ${recap.prevSessionsCount})`
  );
  drawRow(
    'Weekly Goal Progress:',
    `${recap.goalPercent}% of ${formatDuration(recap.goalMinutes)}`
  );
  drawRow('Average Confidence:', confText);

  y -= 8;
  ops.push('0.898 0.875 0.827 RG 1 w 48 ' + (y + 12) + ' m 564 ' + (y + 12) + ' l S');
  y -= 10;

  drawText('F2', 13, 48, y, 0.114, 0.306, 0.847, 'Subject & Schedule Highlights');
  y -= 24;

  drawRow(
    'Most-Studied Subject:',
    recap.mostStudiedSubject
      ? `${recap.mostStudiedSubject} (${formatDuration(recap.mostStudiedMinutes)})`
      : 'None'
  );
  drawRow(
    'Needs Attention:',
    recap.neglectedSubject
      ? `${recap.neglectedSubject} (${recap.neglectedReason})`
      : recap.neglectedReason
  );
  drawRow(
    'Best Study Day:',
    recap.bestDayKey
      ? `${formatDayAndDate(recap.bestDayKey)} (${formatDuration(recap.bestDayMinutes)})`
      : 'None'
  );

  y -= 10;
  const verdictLines = wrapLines(recap.verdict, 74);
  const boxHeight = Math.max(44, verdictLines.length * 16 + 28);
  const boxBottom = y - boxHeight;

  ops.push(
    `0.953 0.937 0.902 rg 48 ${boxBottom} 516 ${boxHeight} re f`
  );
  ops.push(
    `0.898 0.875 0.827 RG 1 w 48 ${boxBottom} 516 ${boxHeight} re S`
  );
  drawText('F2', 10, 62, y - 16, 0.341, 0.325, 0.306, 'WEEKLY VERDICT');
  let vy = y - 33;
  for (const line of verdictLines) {
    drawText('F1', 11, 62, vy, 0.11, 0.098, 0.09, line);
    vy -= 16;
  }

  drawText(
    'F1',
    9,
    48,
    44,
    0.341,
    0.325,
    0.306,
    'Generated locally by StudySprint - all data stored in your browser.'
  );

  const streamContent = ops.join('\n');
  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(streamContent);

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  const chunks: Uint8Array[] = [encoder.encode(header)];
  let offset = chunks[0].length;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(offset);
    const bytes = encoder.encode(obj);
    chunks.push(bytes);
    offset += bytes.length;
  }

  const xrefStart = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(encoder.encode(xref));

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}
