import { jsPDF } from "jspdf";
import type { PdfReport, PdfSection } from "@/lib/pdfReport";

/**
 * Lays a PdfReport out with jsPDF and returns the document. Rendering happens
 * entirely in the browser when the user clicks Download PDF; nothing is sent
 * to the server. Built-in Helvetica is used, so lib/pdfReport.ts converts all
 * text (including rupee amounts) to safe characters first.
 */

const MARGIN = 40;
const FOOTER_SPACE = 52;

const COLORS = {
  ink: [15, 23, 42] as const,
  body: [51, 65, 85] as const,
  muted: [100, 116, 139] as const,
  line: [226, 232, 240] as const,
  headerFill: [248, 250, 252] as const,
  highlight: [224, 242, 254] as const,
  accent: [3, 105, 161] as const,
};

export function buildScenarioPdf(report: PdfReport): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN * 2;
  const bottomLimit = pageHeight - FOOTER_SPACE;

  doc.setProperties({
    title: report.title,
    subject: "CloudWise simulated monthly costs and recommendation",
    creator: "CloudWise",
  });

  let y = MARGIN;

  const setColor = (rgb: readonly [number, number, number], target: "text" | "fill" | "draw") => {
    if (target === "text") doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    else if (target === "fill") doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    else doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  };

  const wrap = (text: string, width: number): string[] => doc.splitTextToSize(text, width) as string[];

  const addPageIfNeeded = (height: number): void => {
    if (y + height > bottomLimit) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const writeParagraph = (text: string, width: number, fontSize: number, lineHeight: number): void => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    setColor(COLORS.body, "text");
    for (const line of wrap(text, width)) {
      addPageIfNeeded(lineHeight);
      doc.text(line, MARGIN, y + fontSize);
      y += lineHeight;
    }
  };

  // ------------------------------------------------------------------ header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  setColor(COLORS.ink, "text");
  doc.text(report.title, MARGIN, y + 18);
  y += 30;

  report.subtitleLines.forEach((line, index) => {
    const first = index === 0;
    doc.setFont("helvetica", first ? "bold" : "normal");
    doc.setFontSize(first ? 11 : 9);
    setColor(first ? COLORS.ink : COLORS.muted, "text");
    const lineHeight = first ? 15 : 12.5;
    for (const wrapped of wrap(line, contentWidth)) {
      addPageIfNeeded(lineHeight);
      doc.text(wrapped, MARGIN, y + (first ? 11 : 9));
      y += lineHeight;
    }
  });

  y += 8;
  doc.setLineWidth(0.8);
  setColor(COLORS.line, "draw");
  doc.line(MARGIN, y, MARGIN + contentWidth, y);
  y += 6;

  // ---------------------------------------------------------------- sections
  const renderParagraphs = (section: Extract<PdfSection, { kind: "paragraphs" }>): void => {
    section.paragraphs.forEach((paragraph, index) => {
      writeParagraph(paragraph, contentWidth, 9.5, 13.5);
      if (index < section.paragraphs.length - 1) y += 4;
    });
  };

  const renderKeyValues = (section: Extract<PdfSection, { kind: "keyValues" }>): void => {
    const labelWidth = 168;
    const valueWidth = contentWidth - labelWidth - 12;

    for (const row of section.rows) {
      const labelLines = wrap(row.label, labelWidth);
      const valueLines = wrap(row.value, valueWidth);
      const lineCount = Math.max(labelLines.length, valueLines.length);
      const rowHeight = lineCount * 12 + 6;
      addPageIfNeeded(rowHeight);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      setColor(COLORS.muted, "text");
      labelLines.forEach((line, index) => {
        doc.text(line, MARGIN, y + 9.5 + index * 12);
      });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      setColor(COLORS.ink, "text");
      valueLines.forEach((line, index) => {
        doc.text(line, MARGIN + labelWidth + 12, y + 10 + index * 12);
      });

      y += rowHeight - 2;
      doc.setLineWidth(0.25);
      setColor(COLORS.line, "draw");
      doc.line(MARGIN, y, MARGIN + contentWidth, y);
      y += 2;
    }

    if (section.note) {
      y += 5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      setColor(COLORS.muted, "text");
      for (const line of wrap(section.note, contentWidth)) {
        addPageIfNeeded(12);
        doc.text(line, MARGIN, y + 8.5);
        y += 12;
      }
    }
  };

  const renderCostTable = (section: Extract<PdfSection, { kind: "costTable" }>): void => {
    const firstWidth = 196;
    const otherWidth = (contentWidth - firstWidth) / (section.columns.length - 1);
    const columnX = section.columns.map((_, index) =>
      index === 0 ? MARGIN : MARGIN + firstWidth + otherWidth * (index - 1),
    );
    const columnWidth = section.columns.map((_, index) => (index === 0 ? firstWidth : otherWidth));

    const drawHeader = (): void => {
      const headerHeight = 19;
      addPageIfNeeded(headerHeight + 8);
      setColor(COLORS.headerFill, "fill");
      doc.rect(MARGIN, y, contentWidth, headerHeight, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      setColor(COLORS.muted, "text");
      section.columns.forEach((column, index) => {
        if (index === 0) {
          doc.text(column, columnX[index] + 4, y + 12.5);
        } else {
          doc.text(column, columnX[index] + columnWidth[index] - 4, y + 12.5, { align: "right" });
        }
      });
      y += headerHeight;
    };

    drawHeader();

    for (const row of section.rows) {
      const firstCellLines = wrap(row.cells[0] ?? "", columnWidth[0] - 8);
      const rowHeight = Math.max(17, firstCellLines.length * 11 + 6);
      if (y + rowHeight > bottomLimit) {
        doc.addPage();
        y = MARGIN;
        drawHeader();
      }

      if (row.highlight) {
        setColor(COLORS.highlight, "fill");
        doc.rect(MARGIN, y, contentWidth, rowHeight, "F");
      }

      doc.setFont("helvetica", row.highlight ? "bold" : "normal");
      doc.setFontSize(8.5);
      setColor(COLORS.ink, "text");
      firstCellLines.forEach((line, index) => {
        doc.text(line, columnX[0] + 4, y + 11 + index * 11);
      });

      doc.setFont("helvetica", "normal");
      setColor(COLORS.body, "text");
      for (let index = 1; index < section.columns.length; index++) {
        doc.text(row.cells[index] ?? "", columnX[index] + columnWidth[index] - 4, y + 11.5, {
          align: "right",
        });
      }

      y += rowHeight;
      doc.setLineWidth(0.25);
      setColor(COLORS.line, "draw");
      doc.line(MARGIN, y, MARGIN + contentWidth, y);
    }

    if (section.note) {
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      setColor(COLORS.muted, "text");
      for (const line of wrap(section.note, contentWidth)) {
        addPageIfNeeded(12);
        doc.text(line, MARGIN, y + 8.5);
        y += 12;
      }
    }
  };

  for (const section of report.sections) {
    addPageIfNeeded(46);
    y += 10;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    setColor(COLORS.accent, "text");
    doc.text(section.heading, MARGIN, y + 12);
    y += 18;

    doc.setLineWidth(0.6);
    setColor(COLORS.line, "draw");
    doc.line(MARGIN, y, MARGIN + contentWidth, y);
    y += 9;

    if (section.kind === "paragraphs") renderParagraphs(section);
    else if (section.kind === "keyValues") renderKeyValues(section);
    else renderCostTable(section);
  }

  // ----------------------------------------------------------------- footers
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    const footerY = pageHeight - 28;
    doc.setLineWidth(0.4);
    setColor(COLORS.line, "draw");
    doc.line(MARGIN, footerY - 10, MARGIN + contentWidth, footerY - 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    setColor(COLORS.muted, "text");
    doc.text(report.footerNote, MARGIN, footerY);
    doc.text(`Page ${page} of ${pageCount}`, MARGIN + contentWidth, footerY, { align: "right" });
  }

  return doc;
}
