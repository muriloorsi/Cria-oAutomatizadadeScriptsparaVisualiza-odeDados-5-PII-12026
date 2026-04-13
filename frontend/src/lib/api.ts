export interface VisualizationHint {
  suggestion: "line" | "bar" | "scatter" | "metric" | "table";
  xAxis: string | null;
  yAxis: string | null;
  reason: string;
}

export interface QuerySuccess {
  ok: true;
  sessionId: string;
  query: string;
  explanation: string | null;
  rowCount: number;
  columns: string[];
  data: Record<string, unknown>[];
  visualization: VisualizationHint;
}

export interface QueryError {
  ok: false;
  sessionId?: string;
  error: {
    code: string;
    message: string;
    details?: string;
  };
}

export type ApiResponse = QuerySuccess | QueryError;

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

async function post<TBody extends Record<string, unknown>>(path: string, body: TBody): Promise<ApiResponse> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as ApiResponse;
  return payload;
}

export function generateSql(question: string, sessionId: string): Promise<ApiResponse> {
  return post("/generate-sql", { question, sessionId });
}

export function executeQuery(sql: string, sessionId: string): Promise<ApiResponse> {
  return post("/execute-query", { sql, sessionId });
}

export function buildFallbackSql(question: string): string {
  const q = question.toLowerCase();

  if (q.includes("faturamento") && q.includes("cliente")) {
    return "SELECT c.nome, SUM(v.quantidade * p.preco_venda) AS faturamento FROM vendas v JOIN clientes c ON c.id=v.id_cliente JOIN produtos p ON p.id=v.id_produto GROUP BY c.nome ORDER BY faturamento DESC";
  }

  if (q.includes("top") && q.includes("cliente")) {
    return "SELECT c.nome, SUM(v.quantidade * p.preco_venda) AS faturamento FROM vendas v JOIN clientes c ON c.id=v.id_cliente JOIN produtos p ON p.id=v.id_produto GROUP BY c.nome ORDER BY faturamento DESC LIMIT 5";
  }

  if (q.includes("vendas") || q.includes("total")) {
    return "SELECT COUNT(*) AS total_vendas FROM vendas";
  }

  return "SELECT c.nome, p.nome AS produto, v.quantidade, v.data_venda FROM vendas v JOIN clientes c ON c.id=v.id_cliente JOIN produtos p ON p.id=v.id_produto ORDER BY v.data_venda DESC LIMIT 10";
}
