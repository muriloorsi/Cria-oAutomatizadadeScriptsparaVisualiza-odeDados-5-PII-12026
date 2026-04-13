import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Expand } from "lucide-react";
import type { VisualizationHint } from "@/lib/api";

const CHART_COLOR = "hsl(173, 58%, 45%)";

interface DataChartProps {
  data: Record<string, unknown>[];
  visualization: VisualizationHint;
}

function normalizeNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  return 0;
}

function parsePossibleDate(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateLabel(value: unknown, withYear = false): string {
  const parsed = parsePossibleDate(value);
  if (!parsed) return String(value ?? "-");
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(parsed);
}

export function DataChart({ data, visualization }: DataChartProps) {
  const [expanded, setExpanded] = useState(false);
  const hasGraph = visualization.suggestion !== "table" && visualization.suggestion !== "metric";
  const xAxis = visualization.xAxis || undefined;
  const yAxis = visualization.yAxis || undefined;
  const yearColumn = useMemo(
    () => Object.keys(data[0] || {}).find((col) => /^ano$/i.test(col) || /year/i.test(col)),
    [data]
  );
  const monthColumn = useMemo(
    () => Object.keys(data[0] || {}).find((col) => /^mes$/i.test(col) || /month/i.test(col)),
    [data]
  );
  const hasMonthlyColumns = Boolean(yearColumn && monthColumn && yAxis && data.length);
  const effectiveSuggestion = hasMonthlyColumns ? "line" : visualization.suggestion;

  const xAxisLooksLikeDate = useMemo(() => {
    if (!xAxis || hasMonthlyColumns) return false;
    return data.every((row) => row[xAxis] == null || parsePossibleDate(row[xAxis]) !== null);
  }, [data, hasMonthlyColumns, xAxis]);

  const chartData = useMemo(() => {
    const normalized = data.map((row) => ({
      ...row,
      ...(yAxis ? { [yAxis]: normalizeNumber(row[yAxis]) } : {}),
      ...(xAxis && effectiveSuggestion === "scatter" ? { [xAxis]: normalizeNumber(row[xAxis]) } : {}),
      ...(hasMonthlyColumns
        ? {
            __periodo: `${String(row[monthColumn as string]).padStart(2, "0")}/${String(row[yearColumn as string])}`,
            __anoMesSort:
              Number(row[yearColumn as string] || 0) * 100 + Number(row[monthColumn as string] || 0),
          }
        : {}),
    }));

    if (hasMonthlyColumns) {
      normalized.sort((a, b) => Number(a.__anoMesSort || 0) - Number(b.__anoMesSort || 0));
    } else if (effectiveSuggestion === "line" && xAxis && xAxisLooksLikeDate) {
      normalized.sort((a, b) => {
        const da = parsePossibleDate(a[xAxis])?.getTime() ?? 0;
        const db = parsePossibleDate(b[xAxis])?.getTime() ?? 0;
        return da - db;
      });
    }

    return normalized;
  }, [data, effectiveSuggestion, hasMonthlyColumns, monthColumn, xAxis, xAxisLooksLikeDate, yAxis, yearColumn]);

  const effectiveXAxis = hasMonthlyColumns ? "__periodo" : xAxis;

  return (
    <div
      className={`rounded-xl border border-border bg-card overflow-hidden transition-all ${
        expanded ? "fixed inset-4 z-50 shadow-2xl" : ""
      }`}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="text-xs font-medium text-muted-foreground">
          Sugestao: <span className="text-primary">{effectiveSuggestion}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground"
          onClick={() => setExpanded(!expanded)}
        >
          <Expand className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className={`p-4 ${expanded ? "h-[calc(100%-52px)]" : "h-64"}`}>
        {!data.length ? (
          <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
            Sem dados para grafico.
          </div>
        ) : effectiveSuggestion === "metric" && yAxis ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">Metrica principal</p>
            <p className="text-3xl font-semibold text-foreground">{String(data[0][yAxis] ?? "-")}</p>
            <p className="text-xs text-muted-foreground mt-2">{visualization.reason}</p>
          </div>
        ) : hasGraph && effectiveXAxis && yAxis ? (
          <ResponsiveContainer width="100%" height="100%">
            {effectiveSuggestion === "line" ? (
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 20%)" />
              <XAxis
                dataKey={effectiveXAxis}
                tick={{ fontSize: 12, fill: "hsl(220, 10%, 55%)" }}
                minTickGap={18}
                tickFormatter={(value) => (xAxisLooksLikeDate ? formatDateLabel(value) : String(value))}
              />
              <YAxis tick={{ fontSize: 12, fill: "hsl(220, 10%, 55%)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(222, 20%, 12%)",
                  border: "1px solid hsl(220, 15%, 18%)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "hsl(210, 20%, 92%)",
                }}
                labelFormatter={(label) => (xAxisLooksLikeDate ? formatDateLabel(label, true) : String(label))}
              />
              <Line
                type="monotone"
                dataKey={yAxis}
                stroke={CHART_COLOR}
                strokeWidth={2.5}
                dot={{ fill: CHART_COLOR, r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          ) : effectiveSuggestion === "bar" ? (
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 20%)" />
              <XAxis
                dataKey={effectiveXAxis}
                tick={{ fontSize: 11, fill: "hsl(220, 10%, 55%)" }}
                minTickGap={18}
                tickFormatter={(value) => (xAxisLooksLikeDate ? formatDateLabel(value) : String(value))}
              />
              <YAxis tick={{ fontSize: 12, fill: "hsl(220, 10%, 55%)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(222, 20%, 12%)",
                  border: "1px solid hsl(220, 15%, 18%)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "hsl(210, 20%, 92%)",
                }}
                labelFormatter={(label) => (xAxisLooksLikeDate ? formatDateLabel(label, true) : String(label))}
              />
              <Bar dataKey={yAxis} radius={[6, 6, 0, 0]} fill={CHART_COLOR} />
            </BarChart>
          ) : (
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 20%)" />
              <XAxis
                dataKey={effectiveXAxis}
                tick={{ fontSize: 11, fill: "hsl(220, 10%, 55%)" }}
                minTickGap={18}
                tickFormatter={(value) => (xAxisLooksLikeDate ? formatDateLabel(value) : String(value))}
              />
              <YAxis dataKey={yAxis} tick={{ fontSize: 12, fill: "hsl(220, 10%, 55%)" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(222, 20%, 12%)",
                  border: "1px solid hsl(220, 15%, 18%)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "hsl(210, 20%, 92%)",
                }}
                labelFormatter={(label) => (xAxisLooksLikeDate ? formatDateLabel(label, true) : String(label))}
              />
              <Scatter data={chartData} fill={CHART_COLOR} />
            </ScatterChart>
          )}
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
            {visualization.reason}
          </div>
        )}
      </div>

      {expanded && (
        <div
          className="fixed inset-0 bg-background/80 -z-10"
          onClick={() => setExpanded(false)}
        />
      )}
    </div>
  );
}
