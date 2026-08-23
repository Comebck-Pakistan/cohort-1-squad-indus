import { Plus, X } from "lucide-react";
import { parseMoneyPkr } from "@/lib/catalog-product";

export type SizeRow = { label: string; pricePkr: string };

const rowInputClass =
  "min-h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-secondary/60 focus:ring-4 focus:ring-secondary/10";

/**
 * Turns the editor's raw rows into what the API expects, or an error to
 * show instead of saving. Empty rows are dropped; an empty result means
 * "no sizes" (the product keeps a single price), which is a normal,
 * valid state — most products don't need sizes at all.
 */
export function resolveSizesForSubmit(
  rows: SizeRow[],
): { sizes: Array<{ label: string; pricePkr: number }>; error: string | null } {
  const nonEmpty = rows.filter((row) => row.label.trim() || row.pricePkr.trim());
  if (nonEmpty.length === 0) return { sizes: [], error: null };

  const resolved: Array<{ label: string; pricePkr: number }> = [];
  for (const row of nonEmpty) {
    const label = row.label.trim().slice(0, 40);
    if (!label) return { sizes: [], error: "Each size needs a name, like “Half Kg”." };
    const price = parseMoneyPkr(row.pricePkr);
    if (price == null || price < 1) {
      return { sizes: [], error: `Enter a valid price for “${label}”.` };
    }
    resolved.push({ label, pricePkr: price });
  }

  const labels = resolved.map((row) => row.label.toLowerCase());
  if (new Set(labels).size !== labels.length) {
    return { sizes: [], error: "Size names must be unique — rename the duplicate." };
  }

  return { sizes: resolved, error: null };
}

export function SizesEditor({
  rows,
  onChange,
}: {
  rows: SizeRow[];
  onChange: (next: SizeRow[]) => void;
}) {
  return (
    <section>
      <h3 className="text-sm font-semibold">Sizes (optional)</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Add sizes like &ldquo;Half Kg&rdquo; and &ldquo;1 Kg&rdquo; if this product has more than one price. Leave empty to use a single price.
      </p>

      {rows.length > 0 ? (
        <div className="mt-3 space-y-2">
          {rows.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="text"
                value={row.label}
                maxLength={40}
                placeholder="e.g. Half Kg"
                onChange={(event) =>
                  onChange(rows.map((r, i) => (i === index ? { ...r, label: event.target.value } : r)))
                }
                className={`${rowInputClass} flex-1`}
              />
              <input
                inputMode="numeric"
                value={row.pricePkr}
                placeholder="Price"
                onChange={(event) =>
                  onChange(
                    rows.map((r, i) =>
                      i === index ? { ...r, pricePkr: event.target.value.replace(/\D/g, "").slice(0, 6) } : r,
                    ),
                  )
                }
                className={`${rowInputClass} w-28`}
              />
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
                aria-label={`Remove size ${row.label || index + 1}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => onChange([...rows, { label: "", pricePkr: "" }])}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
      >
        <Plus className="h-3.5 w-3.5" /> Add size
      </button>
    </section>
  );
}
