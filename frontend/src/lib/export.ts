import type { Message } from "@/components/ChatMessage";

// Sample data that matches what ChatMessage renders
const SAMPLE_TABLE_DATA = {
  headers: ["Mês", "Total Vendas", "Num. Pedidos", "Ticket Médio"],
  rows: [
    ["Janeiro 2024", "R$ 245.890,00", "1.234", "R$ 199,27"],
    ["Fevereiro 2024", "R$ 312.450,00", "1.567", "R$ 199,39"],
    ["Março 2024", "R$ 289.320,00", "1.445", "R$ 200,22"],
  ],
};

export function exportCSV(messages: Message[]) {
  const assistantMsgs = messages.filter((m) => m.role === "assistant" && m.hasTable);
  if (assistantMsgs.length === 0) {
    alert("Nenhum dado para exportar.");
    return;
  }

  const lines: string[] = [];
  lines.push(SAMPLE_TABLE_DATA.headers.join(","));
  for (const row of SAMPLE_TABLE_DATA.rows) {
    lines.push(row.map((cell) => `"${cell}"`).join(","));
  }

  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  downloadBlob(blob, `datalens-export-${dateStamp()}.csv`);
}

export function exportPDF(messages: Message[]) {
  const assistantMsgs = messages.filter((m) => m.role === "assistant");
  if (assistantMsgs.length === 0) {
    alert("Nenhum dado para exportar.");
    return;
  }

  // Build a printable HTML document
  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>DataLens AI - Relatório</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #1a1a2e; }
    h1 { font-size: 22px; margin-bottom: 4px; color: #6c63ff; }
    .subtitle { font-size: 12px; color: #888; margin-bottom: 24px; }
    .section { margin-bottom: 28px; }
    .section-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; color: #333; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #6c63ff; color: white; padding: 8px 12px; text-align: left; }
    td { padding: 8px 12px; border-bottom: 1px solid #e0e0e0; }
    tr:nth-child(even) td { background: #f8f8fc; }
    .metrics { display: flex; gap: 16px; margin-bottom: 20px; }
    .metric-card { border: 1px solid #e0e0e0; border-radius: 8px; padding: 16px; flex: 1; }
    .metric-value { font-size: 20px; font-weight: 700; color: #6c63ff; }
    .metric-label { font-size: 12px; color: #888; margin-top: 4px; }
    .sql-block { background: #1e1e2e; color: #a6e3a1; padding: 16px; border-radius: 8px; font-family: monospace; font-size: 12px; white-space: pre-wrap; margin-top: 8px; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <h1>DataLens AI — Relatório de Consulta</h1>
  <p class="subtitle">Gerado em ${new Date().toLocaleString("pt-BR")}</p>

  <div class="section">
    <div class="section-title">Métricas Principais</div>
    <div class="metrics">
      <div class="metric-card">
        <div class="metric-value">R$ 847.660</div>
        <div class="metric-label">Total de Vendas</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">4.246</div>
        <div class="metric-label">Total de Pedidos</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">R$ 199,63</div>
        <div class="metric-label">Ticket Médio</div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Dados Detalhados</div>
    <table>
      <thead>
        <tr>${SAMPLE_TABLE_DATA.headers.map((h) => `<th>${h}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${SAMPLE_TABLE_DATA.rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>
  </div>

</body>
</html>`;

  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
