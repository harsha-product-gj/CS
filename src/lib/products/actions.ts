"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { parseProductMaster } from "./parse";

export type PState = { error?: string; ok?: string; details?: string[] };

export async function uploadProductMaster(_: PState, f: FormData): Promise<PState> {
  const admin = await requireUser("admin");
  const file = f.get("file");
  if (!file || typeof file !== "object" || !("arrayBuffer" in file) || (file as File).size === 0) return { error: "Choose the product master .xlsx file." };
  if ((file as File).size > 900_000) return { error: "File is larger than 900 KB. Remove extra sheets or images and try again." };
  let parsed;
  try {
    parsed = await parseProductMaster(await (file as File).arrayBuffer());
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not read the file." };
  }
  if (!parsed.rows.length) return { error: "No products found in the first sheet." };
  const now = new Date().toISOString();
  const client = db();
  const { error } = await client.from("products").upsert(parsed.rows.map((r) => ({ ...r, active: true, updated_at: now })));
  if (error) return { error: error.message };
  const { data: all } = await client.from("products").select("sku").eq("active", true);
  const keep = new Set(parsed.rows.map((r) => r.sku));
  const gone = (all ?? []).map((p) => p.sku).filter((s) => !keep.has(s));
  if (gone.length) await client.from("products").update({ active: false }).in("sku", gone);
  await client.from("audit_log").insert({ entity: "products", entity_id: "master", action: "upload", changed_by: admin.id, changes: { products: parsed.rows.length, deactivated: gone.length } });
  revalidatePath("/admin/products");
  return {
    ok: `${parsed.rows.length} products saved${gone.length ? `, ${gone.length} no longer in the file marked inactive` : ""}.`,
    details: parsed.errors.length ? parsed.errors : undefined,
  };
}
