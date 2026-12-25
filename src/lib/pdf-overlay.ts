// Writes text and strokes on top of an existing one-page PDF.
//
// The PDF format lets a file be updated by appending to it: the original bytes
// stay untouched, and a new copy of the page object plus the drawing
// instructions go on the end. That keeps the club's printed form exactly as
// designed and needs no PDF library. It only supports templates with a plain
// cross-reference table (PDF 1.4 and earlier), which `overlayPdf` checks for.

/** Helvetica advance widths for ASCII 32-126, in thousandths of the font size. */
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/**
 * The built-in PDF fonts only cover Western European letters. Characters they
 * lack lose their marks rather than disappearing: "Ọlá" prints as "Olá".
 */
export function printable(text: string): string {
  return Array.from(text.normalize("NFC"))
    .map((char) => {
      const code = char.codePointAt(0)!;
      if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) return char;
      if (/\s/.test(char)) return " ";
      if ("‘’ʼ".includes(char)) return "'";
      if ("“”".includes(char)) return '"';
      if ("–—".includes(char)) return "-";
      const base = char.normalize("NFD").replace(/[^\x20-\x7e]/g, "");
      return base;
    })
    .join("");
}

export function textWidth(text: string, size: number): number {
  let total = 0;
  for (const char of printable(text)) {
    // An accented letter is as wide as its base letter.
    const base = char.normalize("NFD").charCodeAt(0);
    total += WIDTHS[base - 32] ?? 556;
  }
  return (total * size) / 1000;
}

/** Splits text into at most `maxLines` lines; the last line is cut with "..." if needed. */
export function wrapText(
  text: string,
  size: number,
  widthOf: (line: number) => number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let line = "";
  const words = printable(text).split(/\s+/).filter(Boolean);
  for (let word of words) {
    // A single unbroken word longer than the line has to be split.
    while (textWidth(word, size) > widthOf(lines.length + (line ? 1 : 0))) {
      if (line) lines.push(line);
      const width = widthOf(lines.length);
      let cut = word.length - 1;
      while (cut > 1 && textWidth(word.slice(0, cut), size) > width) cut--;
      lines.push(word.slice(0, cut));
      line = "";
      word = word.slice(cut);
    }
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size) <= widthOf(lines.length)) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && textWidth(`${last}...`, size) > widthOf(maxLines - 1)) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}...`;
  return kept;
}

export type Mark =
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      size?: number;
      bold?: boolean;
      align?: "left" | "center";
      /** Shrinks the text to fit this width, never below 6pt. */
      maxWidth?: number;
    }
  | { kind: "line"; points: [number, number][]; width?: number };

function literal(text: string): string {
  return printable(text)
    .replace(/[\\()]/g, "\\$&")
    .replace(/[\u00a0-\u00ff]/g, (c) => `\\${c.charCodeAt(0).toString(8).padStart(3, "0")}`);
}

function draw(marks: Mark[]): string {
  const out = ["q", "0.08 0.12 0.3 rg", "0.08 0.12 0.3 RG"];
  for (const mark of marks) {
    if (mark.kind === "line") {
      const [first, ...rest] = mark.points;
      out.push(
        `${mark.width ?? 1} w 1 J 1 j ${first.join(" ")} m ${rest.map((p) => `${p.join(" ")} l`).join(" ")} S`
      );
      continue;
    }
    let text = printable(mark.text);
    if (!text) continue;
    let size = mark.size ?? 10;
    // Bold runs slightly wider than the regular widths measured here.
    const measure = () => textWidth(text, size) * (mark.bold ? 1.07 : 1);
    if (mark.maxWidth) {
      while (size > 6 && measure() > mark.maxWidth) size -= 0.5;
      while (text.length > 1 && measure() > mark.maxWidth) text = text.slice(0, -1);
    }
    const x = mark.align === "center" ? mark.x - measure() / 2 : mark.x;
    out.push(
      `BT /${mark.bold ? "FillB" : "Fill"} ${size} Tf ${x.toFixed(2)} ${mark.y.toFixed(2)} Td (${literal(text)}) Tj ET`
    );
  }
  out.push("Q");
  return out.join("\n");
}

export function overlayPdf(template: Buffer, marks: Mark[]): Buffer {
  const source = template.toString("latin1");
  const trailer = source.slice(source.lastIndexOf("trailer"));
  const size = Number(trailer.match(/\/Size (\d+)/)?.[1]);
  const root = trailer.match(/\/Root (\d+ \d+ R)/)?.[1];
  const previous = trailer.match(/startxref\s+(\d+)/)?.[1];
  const page = source.match(/\n(\d+) 0 obj\s*(<<\s*\/Type \/Page\b[\s\S]*?)\nendobj/);
  if (!size || !root || !previous || !page) throw new Error("Unsupported PDF template");

  const pageId = Number(page[1]);
  const [open, content, regular, bold] = [size, size + 1, size + 2, size + 3];
  const contents = page[2].match(/\/Contents (\d+ \d+ R)/)?.[1];
  if (!contents) throw new Error("Unsupported PDF template");

  // The form's own drawing is wrapped in q/Q so its scaling cannot leak out.
  const pageBody = page[2]
    .replace(/\/Contents \d+ \d+ R/, `/Contents [${open} 0 R ${contents} ${content} 0 R]`)
    .replace(
      /\/Resources <</,
      `/Resources <<\n/Font << /Fill ${regular} 0 R /FillB ${bold} 0 R >>`
    );
  const drawing = `Q\n${draw(marks)}`;
  const font = (name: string) =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects: [number, string][] = [
    [pageId, pageBody],
    [open, "<< /Length 1 >>\nstream\nq\nendstream"],
    [content, `<< /Length ${Buffer.byteLength(drawing, "latin1")} >>\nstream\n${drawing}\nendstream`],
    [regular, font("Helvetica")],
    [bold, font("Helvetica-Bold")],
  ];

  let body = "\n";
  const offsets = new Map<number, number>();
  for (const [id, value] of objects) {
    offsets.set(id, template.length + Buffer.byteLength(body, "latin1"));
    body += `${id} 0 obj\n${value}\nendobj\n`;
  }
  const entry = (id: number) => `${String(offsets.get(id)).padStart(10, "0")} 00000 n\r\n`;
  const xref = template.length + Buffer.byteLength(body, "latin1");
  body +=
    `xref\n${pageId} 1\n${entry(pageId)}${open} 4\n${[open, content, regular, bold].map(entry).join("")}` +
    `trailer\n<< /Size ${size + 4} /Root ${root} /Prev ${previous} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.concat([template, Buffer.from(body, "latin1")]);
}
