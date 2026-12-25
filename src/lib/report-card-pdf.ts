import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { overlayPdf, wrapText, type Mark } from "@/lib/pdf-overlay";
import { formatMark, gradedRankParts, sheetDate, type ReportSheet } from "@/lib/report-card";
import type { PerformanceBand, ResultLine, SectionTotal } from "@/lib/grading";

// Positions are in PDF points measured on assets/report-card-template.pdf. If
// the club changes that form, these are what need measuring again.
const SCORE_X = 380;
const AGGREGATE_X = 481;
const ROW_HEIGHT = 23.95;
const TECHNICAL_TOP = 603.5;
const BEHAVIOURAL_TOP = 330;
const BOX_LEFT: Record<PerformanceBand, number> = {
  excellent: 320.7,
  good: 388.3,
  fair: 447.5,
  fail: 509.3,
};

type TextMark = Extract<Mark, { kind: "text" }>;

const text = (value: string, x: number, y: number, more: Partial<TextMark> = {}): Mark => ({
  kind: "text",
  text: value,
  x,
  y,
  ...more,
});

function rows(lines: ResultLine[], total: SectionTotal | null, top: number): Mark[] {
  const cell = (value: string, x: number, y: number, bold = false) =>
    text(value, x, y, { bold, size: 10.5, align: "center" });
  const marks = lines.flatMap((line, i): Mark[] => {
    const y = top - i * ROW_HEIGHT;
    if (line.notExamined) return [cell("Not examined", SCORE_X, y), cell("-", AGGREGATE_X, y)];
    return [
      cell(line.score === null ? "-" : formatMark(line.score), SCORE_X, y),
      cell(line.aggregate === null ? "-" : formatMark(line.aggregate), AGGREGATE_X, y),
    ];
  });
  if (total) {
    const y = top - lines.length * ROW_HEIGHT;
    marks.push(
      cell(`${formatMark(total.score)} / ${total.max}`, SCORE_X, y, true),
      cell(`${formatMark(total.aggregate)} / ${total.max}`, AGGREGATE_X, y, true)
    );
  }
  return marks;
}

export async function renderReportCard(sheet: ReportSheet): Promise<Buffer> {
  const template = await readFile(join(process.cwd(), "assets", "report-card-template.pdf"));
  const graded = gradedRankParts(sheet);

  const marks: Mark[] = [
    text(sheet.name, 120, 721, { size: 12, bold: true, maxWidth: 300 }),
    text(sheet.age === null ? "-" : String(sheet.age), 513, 723, {
      size: 12,
      bold: true,
      align: "center",
    }),
    text(sheet.presentRank, 139, 691, { maxWidth: 134 }),
    text(sheet.rankAttempting, 407, 691, { maxWidth: 127 }),
    ...rows(sheet.technical, sheet.technicalTotal, TECHNICAL_TOP),
    ...rows(sheet.behavioural, sheet.behaviouralTotal, BEHAVIOURAL_TOP),
    text(graded.grade, 189, 140, { size: 11, bold: true, align: "center", maxWidth: 100 }),
    text(graded.belt, 410, 140, { size: 11, bold: true, align: "center", maxWidth: 150 }),
    text(sheet.chiefExaminer ?? "", 140, 58, { align: "center", maxWidth: 142 }),
    // The left of this line is kept clear for the signature.
    text(sheetDate(sheet.gradingDate), 500, 58, { align: "center", maxWidth: 62 }),
  ];

  if (sheet.percentage !== null) {
    // The form has no box for a trial pass, so it is written out and none is ticked.
    marks.push(
      sheet.trial
        ? text(`Overall ${sheet.percentage}% - Passed on trial`, 390, 186, { bold: true, maxWidth: 145 })
        : text(`Overall ${sheet.percentage}%`, 455, 186, { bold: true })
    );
  }
  if (sheet.band) {
    const x = BOX_LEFT[sheet.band];
    marks.push({
      kind: "line",
      width: 2,
      points: [
        [x + 4.5, 165],
        [x + 8.5, 160.5],
        [x + 15.5, 169.5],
      ],
    });
  }

  const remarks = wrapText(sheet.remarks ?? "", 9.5, (line) => (line === 0 ? 365 : 466), 3);
  remarks.forEach((line, i) => {
    marks.push(text(line, i === 0 ? 165 : 66, [122.5, 102, 81.5][i], { size: 9.5 }));
  });

  return overlayPdf(template, marks);
}
