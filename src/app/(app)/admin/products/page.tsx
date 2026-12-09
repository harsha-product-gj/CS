import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { uploadProductMaster } from "@/lib/products/actions";
import { fmtDateTime } from "@/lib/format";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";

export default async function ProductsPage() {
  await requireUser("admin");
  const { data } = await db().from("products").select("category, model, active, updated_at").limit(5000);
  const active = (data ?? []).filter((p) => p.active);
  const byCat = new Map<string, Set<string>>();
  const countCat = new Map<string, number>();
  for (const p of active) {
    if (!byCat.has(p.category)) byCat.set(p.category, new Set());
    byCat.get(p.category)!.add(p.model);
    countCat.set(p.category, (countCat.get(p.category) ?? 0) + 1);
  }
  const last = (data ?? []).reduce((m, p) => (p.updated_at > m ? p.updated_at : m), "");

  return (
    <>
      <PageHeader title="Products" description={`${active.length} active SKUs from the product master${last ? ` · last updated ${fmtDateTime(last)}` : ""}. Agents pick from these on tickets.`} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <CardHeader title="Catalogue" />
          <table className="ds-table">
            <thead><tr><th>Category</th><th className="ds-num">SKUs</th><th>Models</th></tr></thead>
            <tbody>
              {[...byCat].sort((a, b) => (countCat.get(b[0]) ?? 0) - (countCat.get(a[0]) ?? 0)).map(([cat, models]) => (
                <tr key={cat}>
                  <td className="font-medium">{cat}</td>
                  <td className="ds-num">{countCat.get(cat)}</td>
                  <td className="text-ds-text-subtle">{[...models].sort().join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <CardHeader title="Upload a new version" />
          <ActionForm action={uploadProductMaster} submitLabel="Upload" pendingLabel="Uploading…" className="p-4">
            <input name="file" type="file" accept=".xlsx" required className="block text-ds-text-subtle file:mr-3 file:h-8 file:rounded-ds-medium file:border-0 file:bg-ds-background-neutral file:px-3 file:text-ds-text-subtle" />
            <p className="mt-2 text-xs text-ds-text-subtlest">
              Same columns as “SH Product Master” (Category, Model Name, SKU, Variation Name, Color, Size, Dimensions, Height, ASIN, FSN …). SKUs missing from the new file are marked inactive, not deleted, so old tickets keep their products.
            </p>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
