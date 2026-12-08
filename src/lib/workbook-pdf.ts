import type { Cell, Workbook } from "exceljs";
import { PDFDocument } from "pdf-lib";
import { buildWideTablePdf } from "./wide-table-pdf";

function cellText(cell: Cell) {
  if (cell.value instanceof Date) {
    return cell.value.toISOString().slice(0, 10);
  }
  if (typeof cell.value === "number" && cell.numFmt?.startsWith("#,##0")) {
    const decimals = cell.numFmt.split(".")[1] ?? "";
    return cell.value.toLocaleString("en-PK", {
      minimumFractionDigits: decimals.replace(/#/g, "").length,
      maximumFractionDigits: decimals.length,
    });
  }
  return cell.text.replace(/⚠/g, "Warning:").replace(/▼/g, "").trim();
}

/** Render the same populated report worksheets as a single printable file. */
export async function workbookPdf(
  workbook: Workbook,
  headerRow: number,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (const sheet of workbook.worksheets) {
    const header = sheet.getRow(headerRow);
    const columns = Array.from({ length: header.cellCount }, (_, index) => {
      const column = index + 1;
      return {
        key: String(column),
        header: header.getCell(column).text,
        weight: sheet.getColumn(column).width ?? 16,
      };
    });
    const rows: Record<string, string>[] = [];
    for (let rowIndex = headerRow + 1; rowIndex <= sheet.rowCount; rowIndex++) {
      const row = sheet.getRow(rowIndex);
      if (!row.hasValues) continue;
      rows.push(
        Object.fromEntries(
          columns.map(({ key }) => [key, cellText(row.getCell(Number(key)))]),
        ),
      );
    }
    const title = sheet.getCell("A1").text;
    const subtitle = [sheet.getCell("A2").text, sheet.getCell("A3").text]
      .slice(0, Math.max(0, headerRow - 2))
      .filter(Boolean)
      .join(" · ");
    const section = await PDFDocument.load(
      await buildWideTablePdf({
        title: title === sheet.name ? title : `${title} · ${sheet.name}`,
        subtitle,
        columns,
        rows,
        wrap: true,
      }),
    );
    for (const page of await document.copyPages(
      section,
      section.getPageIndices(),
    )) {
      document.addPage(page);
    }
  }
  return document.save({ useObjectStreams: false });
}

export async function workbookPdfResponse(
  workbook: Workbook,
  headerRow: number,
  filename: string,
) {
  return new Response(new Uint8Array(await workbookPdf(workbook, headerRow)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
