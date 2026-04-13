import { useMemo, useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";

interface DataTableProps {
  columns: string[];
  data: Record<string, unknown>[];
}

function parsePossibleDate(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoLike = /^\d{4}-\d{2}-\d{2}(?:[ tT]\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z)?)?$/.test(trimmed);
  const brLike = /^\d{2}\/\d{2}\/\d{4}$/.test(trimmed);
  if (!isoLike && !brLike) return null;

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatCellValue(column: string, value: unknown): string {
  if (value == null) return "-";

  const normalizedColumn = column.toLowerCase();
  const looksLikeDateColumn = normalizedColumn.includes("data");
  const parsedDate = parsePossibleDate(value);
  if (looksLikeDateColumn && parsedDate) {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(parsedDate);
  }

  if (typeof value === "number" || (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value)))) {
    const numeric = Number(value);
    const isCurrencyColumn = /(faturamento|receita|valor|preco|custo|ticket)/i.test(normalizedColumn);
    if (isCurrencyColumn) {
      return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(numeric);
    }
    const hasDecimals = !Number.isInteger(numeric);
    return new Intl.NumberFormat("pt-BR", {
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(numeric);
  }

  return String(value);
}

export function DataTable({ columns, data }: DataTableProps) {
  const [sortKey, setSortKey] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sortedData = useMemo(() => {
    if (!sortKey) return data;

    const cloned = [...data];
    cloned.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const sa = va == null ? "" : String(va);
      const sb = vb == null ? "" : String(vb);
      const cmp = sa.localeCompare(sb, "pt-BR", { numeric: true, sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });
    return cloned;
  }, [data, sortKey, sortDir]);

  const handleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
      return;
    }

    if (sortDir === "asc") {
      setSortDir("desc");
      return;
    }

    setSortKey("");
    setSortDir("asc");
  };

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="overflow-x-auto">
        {data.length === 0 ? (
          <div className="p-6 text-sm text-muted-foreground">Sem dados para exibir.</div>
        ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50">
              {columns.map((col) => (
                <th
                  key={col}
                  onClick={() => handleSort(col)}
                  className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer hover:text-foreground transition-colors select-none"
                >
                  <span className="inline-flex items-center gap-1">
                    {col}
                    {sortKey === col &&
                      (sortDir === "asc" ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      ))}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedData.map((row, i) => (
              <tr
                key={`${i}-${sortKey}`}
                className="border-t border-border hover:bg-muted/30 transition-colors"
              >
                {columns.map((col) => (
                  <td key={col} className="px-4 py-3 text-foreground">
                    {formatCellValue(col, row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>
    </div>
  );
}
