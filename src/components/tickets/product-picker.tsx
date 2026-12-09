"use client";

import { useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";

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

type Selected = { sku: string; label: string; inMaster: boolean };

const STEPS = [
  { key: "category", label: "Category" },
  { key: "model", label: "Model" },
  { key: "variation", label: "Variation" },
  { key: "size", label: "Size" },
  { key: "dimensions", label: "Dimensions (inch)" },
  { key: "height", label: "Height (inch)" },
] as const;
type StepKey = (typeof STEPS)[number]["key"];

const val = (p: PickerProduct, k: StepKey) => (p[k] == null ? "—" : String(p[k]));
export const describe = (p: PickerProduct) =>
  [p.variation ?? p.model, p.size, p.dimensions && `${p.dimensions}″`, p.height != null && `${p.height}″ H`].filter(Boolean).join(" · ");

function sortValues(k: StepKey, vals: string[]) {
  if (k === "height") return vals.sort((a, b) => Number(a) - Number(b));
  if (k === "dimensions") return vals.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (k === "size") {
    const order = ["Single", "Double", "Queen", "King", "Standard", "1 Seater", "3 Seater"];
    return vals.sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99 || a.localeCompare(b));
  }
  return vals.sort((a, b) => a.localeCompare(b));
}

/**
 * Pick products from the product master by clicking through Category → Model → Variation → Size → Dimensions → Height,
 * or by typing a SKU / ASIN / FSN. Emits hidden inputs `${name}` (SKU) and `${name}_names` ("SKU::label").
 */
export function ProductPicker({
  products,
  name = "items",
  single = false,
  initial = [],
  suggestions = [],
  suggestionsLabel = "From this order",
}: {
  products: PickerProduct[];
  name?: string;
  single?: boolean;
  initial?: { sku: string; label?: string | null }[];
  suggestions?: { sku: string; label: string }[];
  suggestionsLabel?: string;
}) {
  const bySku = useMemo(() => new Map(products.map((p) => [p.sku.toUpperCase(), p])), [products]);
  const toSelected = (sku: string, label?: string | null): Selected => {
    const p = bySku.get(sku.toUpperCase());
    return { sku: p?.sku ?? sku, label: p ? describe(p) : label || sku, inMaster: !!p };
  };
  const [selected, setSelected] = useState<Selected[]>(() => initial.map((i) => toSelected(i.sku, i.label)));
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Partial<Record<StepKey, string>>>({});
  const [open, setOpen] = useState(initial.length === 0);

  const add = (s: Selected) => {
    setSelected((cur) => (single ? [s] : cur.some((c) => c.sku === s.sku) ? cur : [...cur, s]));
    setQuery("");
    setFilters({});
    setOpen(false);
  };
  const remove = (sku: string) => setSelected((cur) => cur.filter((c) => c.sku !== sku));

  // Typed search: SKU contains, or exact ASIN / FSN.
  const q = query.trim().toUpperCase();
  const typed = q.length >= 3
    ? products.filter((p) => p.sku.toUpperCase().includes(q) || p.asin?.toUpperCase() === q || p.fsn?.toUpperCase() === q).slice(0, 8)
    : [];

  // Click-through filters: each step lists the values left after the earlier choices.
  const steps: { key: StepKey; label: string; values: string[]; chosen?: string }[] = [];
  let pool = products;
  for (const s of STEPS) {
    const values = sortValues(s.key, [...new Set(pool.map((p) => val(p, s.key)))]);
    const chosen = filters[s.key];
    steps.push({ key: s.key, label: s.label, values, chosen });
    if (chosen) pool = pool.filter((p) => val(p, s.key) === chosen);
    else if (values.length > 1) break; // show the next step only after this one is decided
  }
  const anyFilter = Object.keys(filters).length > 0;

  return (
    <div className="space-y-3">
      {/* hidden values */}
      {selected.map((s) => (
        <span key={s.sku} hidden>
          <input type="hidden" name={name} value={s.sku} />
          {!single && <input type="hidden" name={`${name}_names`} value={`${s.sku}::${s.label}`} />}
        </span>
      ))}
      {!single && <input type="hidden" name={`${name}_present`} value="1" />}

      {selected.length > 0 && (
        <ul className="space-y-1.5">
          {selected.map((s) => (
            <li key={s.sku} className="flex items-start gap-2 rounded-ds-medium border border-ds-border-selected bg-ds-background-selected px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[13px] font-semibold">{s.sku}</div>
                <div className="text-ds-text-subtle">{s.label}</div>
                {!s.inMaster && <div className="text-xs text-ds-text-warning">Not in the product master</div>}
              </div>
              <button type="button" onClick={() => remove(s.sku)} aria-label={`Remove ${s.sku}`}
                className="grid h-7 w-7 place-items-center rounded-ds-small text-ds-icon-subtle hover:bg-ds-background-neutral-subtle-hovered">
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {suggestions.length > 0 && (
        <div>
          <p className="ds-heading-xxsmall mb-1.5 text-ds-text-subtle">{suggestionsLabel}</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => {
              const on = selected.some((x) => x.sku === s.sku);
              return (
                <button key={s.sku} type="button" aria-pressed={on}
                  onClick={() => (on ? remove(s.sku) : add(toSelected(s.sku, s.label)))}
                  className={`rounded-ds-medium border px-3 py-1.5 text-left ${on ? "border-transparent bg-ds-background-selected text-ds-text-selected" : "border-ds-border bg-ds-surface text-ds-text-subtle hover:bg-ds-surface-hovered"}`}>
                  <span className="block">{s.label}</span>
                  <span className="block font-mono text-xs">{s.sku}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-ds-link hover:underline">
          <Plus size={16} aria-hidden /> {single ? (selected.length ? "Change product" : "Choose product") : selected.length ? "Add another product" : "Add product"}
        </button>
      ) : (
        <div className="space-y-3 rounded-ds-medium border border-ds-border bg-ds-surface-sunken p-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ds-icon-subtle" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const exact = bySku.get(q) ?? products.find((p) => p.asin?.toUpperCase() === q || p.fsn?.toUpperCase() === q);
                  if (exact) add(toSelected(exact.sku));
                  else if (typed.length === 1) add(toSelected(typed[0].sku));
                }
              }}
              placeholder="Type SKU, ASIN or FSN"
              aria-label="Search product by SKU, ASIN or FSN"
              className="ds-input pl-8 font-mono"
            />
          </div>

          {q.length >= 3 ? (
            <div className="space-y-1">
              {typed.map((p) => (
                <button key={p.sku} type="button" onClick={() => add(toSelected(p.sku))}
                  className="flex w-full items-center gap-3 rounded-ds-small px-2 py-1.5 text-left hover:bg-ds-background-neutral-subtle-hovered">
                  <span className="font-mono text-[13px] font-semibold">{p.sku}</span>
                  <span className="truncate text-ds-text-subtle">{describe(p)}</span>
                </button>
              ))}
              {typed.length === 0 && (
                <div className="flex flex-wrap items-center gap-2 text-ds-text-subtle">
                  No product matches “{query.trim()}”.
                  {!single && (
                    <button type="button" onClick={() => add({ sku: query.trim(), label: "As told by the customer", inMaster: false })} className="text-ds-link hover:underline">
                      Use it anyway
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              <p className="text-xs text-ds-text-subtlest">Or click through:</p>
              {steps.map((s) => (
                <div key={s.key}>
                  <p className="ds-heading-xxsmall mb-1 text-ds-text-subtle">{s.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {s.values.map((v) => {
                      const on = s.chosen === v || (s.values.length === 1 && !s.chosen);
                      return (
                        <button key={v} type="button" aria-pressed={on}
                          onClick={() =>
                            setFilters((f) => {
                              // choosing a step clears the later ones
                              const next: Partial<Record<StepKey, string>> = {};
                              for (const st of STEPS) {
                                if (st.key === s.key) break;
                                if (f[st.key]) next[st.key] = f[st.key];
                              }
                              if (s.chosen !== v) next[s.key] = v;
                              return next;
                            })
                          }
                          className={`h-8 rounded-ds-medium border px-3 ${on ? "border-transparent bg-ds-background-selected text-ds-text-selected" : "border-ds-border bg-ds-surface text-ds-text-subtle hover:bg-ds-surface-hovered"}`}>
                          {v}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {anyFilter && pool.length <= 12 && (
                <div className="space-y-1 border-t border-ds-border pt-2">
                  <p className="ds-heading-xxsmall text-ds-text-subtle">{pool.length === 1 ? "Product" : `${pool.length} products`}</p>
                  {pool.map((p) => (
                    <button key={p.sku} type="button" onClick={() => add(toSelected(p.sku))}
                      className="flex w-full items-center gap-3 rounded-ds-small border border-ds-border bg-ds-surface px-2 py-1.5 text-left hover:bg-ds-surface-hovered">
                      <span className="font-mono text-[13px] font-semibold">{p.sku}</span>
                      <span className="flex-1 truncate text-ds-text-subtle">{describe(p)}</span>
                      <span className="text-ds-link">Select</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <div className="flex gap-3">
            {anyFilter && <button type="button" onClick={() => setFilters({})} className="text-ds-link hover:underline">Start over</button>}
            {selected.length > 0 && <button type="button" onClick={() => setOpen(false)} className="text-ds-text-subtle hover:underline">Done</button>}
          </div>
        </div>
      )}
    </div>
  );
}
