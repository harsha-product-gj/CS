// Parses the "SH Product Master" workbook into product rows. Used by the importer script and the admin upload.
import ExcelJS from "exceljs";

export type ProductRow = {
  sku: string;
  category: string;
  model: string;
  variation: string | null;
  color: string | null;
  size: string | null;
  dimensions: string | null;
  height: number | null;
  asin: string | null;
  fsn: string | null;
  product_length: number | null;
  product_width: number | null;
  product_height: number | null;
  package_length: number | null;
  package_width: number | null;
  package_height: number | null;
  cogs: number | null;
  mrp: number | null;
  selling_price: number | null;
  listing_price: number | null;
};

const COLUMNS: Record<string, keyof ProductRow> = {
  "category": "category",
  "model name": "model",
  "sku": "sku",
  "variation name": "variation",
  "color": "color",
  "size": "size",
  "dimensions (inch)": "dimensions",
  "height (inch)": "height",
  "asin": "asin",
  "fsn": "fsn",
  "product length (inch)": "product_length",
  "product width (inch)": "product_width",
  "product height (inch)": "product_height",
  "package length (inch)": "package_length",
  "package width (inch)": "package_width",
  "package height (inch)": "package_height",
  "cogs": "cogs",
  "mrp": "mrp",
  "selling price": "selling_price",
  "listing price": "listing_price",
};
const NUMERIC = new Set<keyof ProductRow>([
  "height", "product_length", "product_width", "product_height", "package_length", "package_width", "package_height",
  "cogs", "mrp", "selling_price", "listing_price",
]);
const REQUIRED: (keyof ProductRow)[] = ["sku", "category", "model"];

function cellValue(v: ExcelJS.CellValue): string | number | null {
  if (v == null) return null;
  if (typeof v === "object") {
    if ("result" in v) return (v.result as string | number) ?? null;
    if ("text" in v) return String(v.text);
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if (v instanceof Date) return v.toISOString();
    return null;
  }
  return v as string | number;
}

export async function parseProductMaster(data: ArrayBuffer | Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("The workbook has no sheets.");

  const header = (ws.getRow(1).values as ExcelJS.CellValue[]).slice(1).map((h) => String(cellValue(h) ?? "").trim().toLowerCase());
  const map = header.map((h) => COLUMNS[h]);
  const missing = REQUIRED.filter((k) => !map.includes(k));
  if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}. Expected the SH Product Master format.`);

  const rows: ProductRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  ws.eachRow((row, i) => {
    if (i === 1) return;
    const vals = (row.values as ExcelJS.CellValue[]).slice(1).map(cellValue);
    if (vals.every((v) => v == null || v === "")) return;
    const p = {} as Record<string, unknown>;
    map.forEach((key, j) => {
      if (!key) return;
      const v = vals[j];
      if (NUMERIC.has(key)) {
        const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d.-]/g, ""));
        p[key] = v == null || v === "" || v === "-" || !Number.isFinite(n) ? null : n;
      } else {
        const s = v == null ? "" : String(v).trim();
        p[key] = s === "" || s === "-" ? null : s;
      }
    });
    const r = p as ProductRow;
    if (!r.sku || !r.category || !r.model) {
      errors.push(`Row ${i}: missing SKU, category or model`);
      return;
    }
    if (seen.has(r.sku)) {
      errors.push(`Row ${i}: duplicate SKU ${r.sku}`);
      return;
    }
    seen.add(r.sku);
    rows.push(r);
  });
  return { rows, errors };
}
