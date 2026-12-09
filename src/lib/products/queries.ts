import "server-only";
import { db } from "@/lib/supabase/server";

export type PickerProduct = {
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
};

/** Active products for the picker (no prices or costs leave the server). */
export async function getPickerProducts(): Promise<PickerProduct[]> {
  const { data, error } = await db()
    .from("products")
    .select("sku, category, model, variation, color, size, dimensions, height, asin, fsn")
    .eq("active", true)
    .order("category")
    .order("model")
    .order("sku")
    .limit(5000);
  if (error) throw error;
  return (data ?? []).map((p) => ({ ...p, height: p.height == null ? null : Number(p.height) }));
}

export function productLabel(p: Pick<PickerProduct, "variation" | "model" | "size" | "dimensions" | "height">) {
  return [p.variation ?? p.model, p.size, p.dimensions && `${p.dimensions}″`, p.height != null && `${p.height}″ H`].filter(Boolean).join(" · ");
}
