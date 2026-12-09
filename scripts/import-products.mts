// Imports the product master workbook into the products table.
// Usage: npm run import:products -- "data/product-master.xlsx"
import fs from "node:fs";
import { connect } from "./db.mts";
import { parseProductMaster } from "../src/lib/products/parse.ts";

const file = process.argv.find((a) => a.endsWith(".xlsx"));
if (!file) {
  console.error("Pass the .xlsx path.");
  process.exit(1);
}
const { rows, errors } = await parseProductMaster(fs.readFileSync(file));
console.log(`Products: ${rows.length}${errors.length ? `, problems: ${errors.length}` : ""}`);
errors.slice(0, 20).forEach((e) => console.log("  " + e));

const client = connect();
await client.connect();
const cols = Object.keys(rows[0]).filter((c) => c !== "sku");
await client.query(
  `insert into products select * from jsonb_populate_recordset(null::products, $1::jsonb)
   on conflict (sku) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}, active = true, updated_at = now()`,
  [JSON.stringify(rows.map((r) => ({ ...r, active: true, updated_at: new Date().toISOString() })))],
);
const gone = await client.query("update products set active = false where not (sku = any($1)) and active returning sku", [rows.map((r) => r.sku)]);
const stats = await client.query(`
  select count(*) filter (where p.sku is not null) matched, count(*) total
  from (select distinct sku from order_items) i left join products p on p.sku = i.sku`);
console.log(`Upserted ${rows.length}; marked inactive: ${gone.rowCount}`);
console.log(`Order-data SKUs found in master: ${stats.rows[0].matched} of ${stats.rows[0].total}`);
await client.end();
