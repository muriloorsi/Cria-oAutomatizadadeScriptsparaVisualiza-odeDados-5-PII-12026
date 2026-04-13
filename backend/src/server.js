const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");
const { Pool } = require("pg");
const { format: formatSql } = require("sql-formatter");
const { generatePromptFromDatabase } = require("./schemaPrompt");

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || "relatorios_db",
  user: process.env.DB_USER || "admin",
  password: process.env.DB_PASSWORD || "123",
});

const promptPath = path.resolve(process.cwd(), "prompt.txt");
let promptCache = "";
const conversationMemory = new Map();
const MAX_TURNS_PER_SESSION = 4;

function sanitizeAiOutput(rawText) {
  const text = (rawText || "").trim();
  if (!text) {
    throw new Error("A IA nao retornou SQL.");
  }

  let sql = text
    .replace(/^```sql\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  sql = sql.replace(/;+\s*$/, "").trim();
  return sql;
}

function sanitizeJsonOutput(rawText) {
  const text = (rawText || "").trim();
  if (!text) {
    throw new Error("A IA nao retornou conteudo.");
  }

  let normalized = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  const firstBrace = normalized.indexOf("{");
  const lastBrace = normalized.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    normalized = normalized.slice(firstBrace, lastBrace + 1);
  }

  return normalized;
}

function normalizePercentualSql(sql) {
  // Corrige padrao comum da IA: (1 - desconto_percentual) em vez de dividir por 100.
  return sql.replace(
    /1\s*-\s*((?:"?[a-zA-Z_][\w$]*"?\.)?"?desconto_percentual"?)(?!\s*\/\s*100(?:\.0+)?)/gi,
    "1 - ($1 / 100.0)"
  );
}

function keepFirstSqlStatement(sql) {
  const statements = String(sql || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);

  if (!statements.length) return String(sql || "").trim();
  return statements[0];
}

function parseAiSqlPayload(outputText) {
  const text = (outputText || "").trim();
  if (!text) {
    throw new Error("A IA nao retornou conteudo.");
  }

  // Caminho principal: JSON no contrato esperado.
  try {
    const parsed = JSON.parse(sanitizeJsonOutput(text));
    const sql = sanitizeAiOutput(parsed.sql || "");
    const explanation =
      typeof parsed.explanation === "string" && parsed.explanation.trim()
        ? parsed.explanation.trim()
        : "SQL gerado automaticamente com base na pergunta.";
    return { sql, explanation };
  } catch (_jsonError) {
    // Fallback: alguns modelos retornam SQL puro sem JSON.
    const sqlStart = text.search(/\b(with|select)\b/i);
    if (sqlStart >= 0) {
      const rawSql = text.slice(sqlStart).trim();
      return {
        sql: sanitizeAiOutput(rawSql),
        explanation: "SQL gerado automaticamente com base na pergunta.",
      };
    }
    throw new Error("A resposta da IA nao esta em JSON nem SQL valido.");
  }
}

function formatSqlForDisplay(sql) {
  try {
    return formatSql(sql, {
      language: "postgresql",
      keywordCase: "upper",
      tabWidth: 2,
    });
  } catch (_error) {
    return sql;
  }
}

function buildDidacticExplanation({ question, aiExplanation, query, rowCount, columns }) {
  const compactSql = String(query || "").replace(/\s+/g, " ").trim();
  const hasWhere = /\bwhere\b/i.test(compactSql);
  const hasGroupBy = /\bgroup by\b/i.test(compactSql);
  const hasOrderBy = /\border by\b/i.test(compactSql);
  const hasLimit = /\blimit\b/i.test(compactSql);
  const intervalMatch = compactSql.match(/interval\s+'([^']+)'/i);
  const groupByMatch = compactSql.match(/group by\s+(.+?)(?:\s+order by|\s+limit|$)/i);
  const groupedBy = groupByMatch?.[1]?.trim();

  const steps = [];
  if (hasWhere) {
    steps.push(
      intervalMatch
        ? `aplicou filtro de periodo (${intervalMatch[1]})`
        : "aplicou filtros nos dados"
    );
  }
  if (hasGroupBy) {
    steps.push(groupedBy ? `agrupou os resultados por ${groupedBy}` : "agrupou os resultados");
  }
  if (hasOrderBy) {
    steps.push("ordenou os resultados para facilitar a leitura");
  }
  if (hasLimit) {
    steps.push("limitou a quantidade de linhas para foco no resultado principal");
  }

  const columnPreview = columns.slice(0, 4).join(", ");
  const columnSuffix = columns.length > 4 ? ", ..." : "";
  const aiText = (aiExplanation || "").trim();
  const explanationBase = aiText && aiText !== "SQL gerado automaticamente com base na pergunta."
    ? aiText
    : `Consulta gerada para responder: ${question}`;

  const stepsText = steps.length
    ? `\nPassos executados: ${steps.join("; ")}.`
    : "";

  return `${explanationBase}${stepsText}\nResultado: ${rowCount} registro(s) em ${columns.length} coluna(s) (${columnPreview}${columnSuffix}).`;
}

function getSessionId(req) {
  const fromBody = req.body?.sessionId || req.body?.session_id;
  const fromHeader = req.headers["x-session-id"];
  return String(fromBody || fromHeader || "default");
}

function getHistory(sessionId) {
  return conversationMemory.get(sessionId) || [];
}

function appendHistory(sessionId, role, content) {
  const history = getHistory(sessionId);
  history.push({ role, content });
  const maxMessages = MAX_TURNS_PER_SESSION * 2;
  while (history.length > maxMessages) {
    history.shift();
  }
  conversationMemory.set(sessionId, history);
}

function isNumericValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !Number.isNaN(Number(trimmed));
}

function isDateLikeValue(value) {
  if (value === null || value === undefined) return false;
  if (value instanceof Date) return true;
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const isoLike = /^\d{4}-\d{2}-\d{2}(?:[ tT]\d{2}:\d{2}(?::\d{2})?)?$/.test(trimmed);
  const brLike = /^\d{2}\/\d{2}\/\d{4}$/.test(trimmed);
  if (!isoLike && !brLike) return false;
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed);
}

function isIdentifierColumnName(column) {
  return /^id$/i.test(column) || /_id$/i.test(column);
}

function isYearColumnName(column) {
  return /^ano$/i.test(column) || /year/i.test(column);
}

function isMonthColumnName(column) {
  return /^mes$/i.test(column) || /month/i.test(column);
}

function inferVisualization(columns, rows) {
  if (!rows.length || !columns.length) {
    return {
      suggestion: "table",
      xAxis: null,
      yAxis: null,
      reason: "Sem dados para visualizacao grafica.",
    };
  }

  const numericColumns = columns.filter((column) =>
    rows.every((row) => row[column] == null || isNumericValue(row[column]))
  );
  const dateColumns = columns.filter((column) =>
    rows.every((row) => row[column] == null || isDateLikeValue(row[column]))
  );
  const identifierColumns = columns.filter((column) => isIdentifierColumnName(column));
  const yearColumn = columns.find((column) => isYearColumnName(column));
  const monthColumn = columns.find((column) => isMonthColumnName(column));
  const numericMeasureColumns = numericColumns.filter(
    (column) => !identifierColumns.includes(column) && column !== yearColumn && column !== monthColumn
  );
  const categoryColumns = columns.filter(
    (column) => (!numericColumns.includes(column) || identifierColumns.includes(column)) && !dateColumns.includes(column)
  );

  if (yearColumn && monthColumn && numericMeasureColumns.length >= 1) {
    return {
      suggestion: "line",
      xAxis: monthColumn,
      yAxis: numericMeasureColumns[0],
      reason: "Serie mensal detectada (ano + mes + valor).",
    };
  }

  if (dateColumns.length >= 1 && numericMeasureColumns.length >= 1) {
    return {
      suggestion: "line",
      xAxis: dateColumns[0],
      yAxis: numericMeasureColumns[0],
      reason: "Serie temporal detectada (data + valor numerico).",
    };
  }

  if (categoryColumns.length >= 1 && numericMeasureColumns.length >= 1) {
    return {
      suggestion: "bar",
      xAxis: categoryColumns[0],
      yAxis: numericMeasureColumns[0],
      reason: "Categorias com medida numerica detectadas.",
    };
  }

  if (numericMeasureColumns.length >= 2 && rows.length <= 200) {
    return {
      suggestion: "scatter",
      xAxis: numericMeasureColumns[0],
      yAxis: numericMeasureColumns[1],
      reason: "Duas medidas numericas detectadas.",
    };
  }

  if (numericMeasureColumns.length >= 1 && rows.length === 1) {
    return {
      suggestion: "metric",
      xAxis: null,
      yAxis: numericMeasureColumns[0],
      reason: "Resultado unico numerico adequado para KPI.",
    };
  }

  return {
    suggestion: "table",
    xAxis: null,
    yAxis: null,
    reason: "Estrutura melhor representada em tabela.",
  };
}

function successResponse({
  sessionId,
  query,
  explanation = null,
  rowCount,
  columns,
  data,
  visualization,
}) {
  return {
    ok: true,
    sessionId,
    query,
    explanation,
    rowCount,
    columns,
    data,
    visualization,
  };
}

function validateReadOnlySql(sql) {
  const normalized = sql.trim().toLowerCase();
  const forbidden = /\b(insert|update|delete|drop|alter|truncate|create|grant|revoke)\b/i;

  if (forbidden.test(normalized)) {
    throw new Error("A query gerada contem comando nao permitido.");
  }

  if (!(normalized.startsWith("select") || normalized.startsWith("with"))) {
    throw new Error("Apenas SELECT (ou WITH ... SELECT) e permitido.");
  }

  const statements = sql
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);

  if (statements.length > 1) {
    throw new Error("A query deve conter apenas uma instrucao SQL.");
  }
}

function classifyError(error) {
  const message = String(error?.message || "");

  if (error?.status === 429) {
    return {
      status: 429,
      message: "Provedor de IA sem quota no momento. Verifique credito e billing.",
      code: "AI_QUOTA_EXCEEDED",
      details: error.message,
    };
  }

  if (error?.status === 401 || error?.status === 403) {
    return {
      status: error.status,
      message: "Falha de autenticacao com provedor de IA. Verifique API key e permissoes.",
      code: "AI_AUTH_ERROR",
      details: error.message,
    };
  }

  if (/api key not valid|invalid api key|api_key_invalid/i.test(message)) {
    return {
      status: 401,
      message: "Falha de autenticacao com Groq. Verifique GROQ_API_KEY.",
      code: "AI_AUTH_ERROR",
      details: message,
    };
  }

  if (error?.code === "ECONNREFUSED") {
    return {
      status: 503,
      message: "Banco indisponivel no momento.",
      code: "DB_UNAVAILABLE",
      details: error.message,
    };
  }

  if (error?.code === "EMPTY_SCHEMA") {
    return {
      status: 503,
      message: error.message,
      code: "DB_SCHEMA_EMPTY",
      details: error.details,
    };
  }

  if (error?.code === "42601") {
    return {
      status: 400,
      message: "SQL com erro de sintaxe.",
      code: "SQL_SYNTAX_ERROR",
      details: error.message,
    };
  }

  if (error?.code === "42P01" || error?.code === "42703") {
    return {
      status: 400,
      message: "SQL referencia tabela ou coluna inexistente.",
      code: "SQL_SCHEMA_ERROR",
      details: error.message,
    };
  }

  return {
    status: 400,
    message: error?.message || "Falha inesperada ao processar requisicao.",
    code: "REQUEST_FAILED",
    details: error?.details || undefined,
  };
}

async function refreshPrompt() {
  promptCache = await generatePromptFromDatabase(pool, promptPath);
  return promptCache;
}

async function generateSqlAndExplanation(question, sessionId) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY nao configurada no .env.");
  }

  // Sempre atualiza o prompt com o schema real para evitar drift apos migrations.
  await refreshPrompt();

  const history = getHistory(sessionId);
  const groqModel = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
  const groqBaseUrl = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
  const endpoint = `${groqBaseUrl}/chat/completions`;

  const promptText = [
    promptCache,
    "",
    "CONTEXTO DE CONVERSA RECENTE:",
    ...history.map((item) => `${item.role === "assistant" ? "Assistente" : "Usuario"}: ${item.content}`),
    "",
    "TAREFA:",
    "Retorne um JSON puro no formato:",
    '{"sql":"SELECT ...","explanation":"Explique em portugues simples o que a consulta fez (filtro, agrupamento e ordenacao)."}',
    `Pergunta do usuario: ${question}`,
    "O SQL deve ser didatico e legivel para humanos.",
    "Evite GROUP BY 1 e ORDER BY 1; use nomes de colunas/aliases.",
    "Nao inclua markdown.",
  ].join("\n");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: groqModel,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: "Voce e um assistente especialista em SQL. Retorne somente o que foi solicitado.",
        },
        {
          role: "user",
          content: promptText,
        },
      ],
    }),
  });

  if (!response.ok) {
    let details = `HTTP ${response.status}`;
    try {
      const errorPayload = await response.json();
      details = errorPayload?.error?.message || details;
    } catch (_error) {
      // no-op
    }
    const err = new Error(details);
    err.status = response.status;
    throw err;
  }

  const responsePayload = await response.json();
  const outputText = (responsePayload?.choices?.[0]?.message?.content || "").trim();

  if (!outputText) {
    throw new Error("Groq nao retornou conteudo.");
  }

  const { sql, explanation } = parseAiSqlPayload(outputText);

  return { sql, explanation };
}

async function fixSqlFromSchemaError({ question, previousSql, dbErrorMessage, sessionId }) {
  await refreshPrompt();

  const history = getHistory(sessionId);
  const groqModel = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
  const groqBaseUrl = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
  const endpoint = `${groqBaseUrl}/chat/completions`;

  const promptText = [
    promptCache,
    "",
    "CONTEXTO DE CONVERSA RECENTE:",
    ...history.map((item) => `${item.role === "assistant" ? "Assistente" : "Usuario"}: ${item.content}`),
    "",
    "TAREFA DE CORRECAO:",
    "Corrija o SQL com base no erro do banco e retorne JSON puro no formato:",
    '{"sql":"SELECT ...","explanation":"Explique em portugues simples o que a consulta corrigida fez."}',
    `Pergunta original do usuario: ${question}`,
    `SQL anterior: ${previousSql}`,
    `Erro do banco: ${dbErrorMessage}`,
    "Use somente tabelas/colunas existentes no schema acima.",
    "Retorne SQL didatico, legivel e sem GROUP BY 1/ORDER BY 1.",
    "Nao inclua markdown.",
  ].join("\n");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: groqModel,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: "Voce e um assistente especialista em SQL. Corrija o SQL com base no erro e schema.",
        },
        {
          role: "user",
          content: promptText,
        },
      ],
    }),
  });

  if (!response.ok) {
    let details = `HTTP ${response.status}`;
    try {
      const errorPayload = await response.json();
      details = errorPayload?.error?.message || details;
    } catch (_error) {
      // no-op
    }
    const err = new Error(details);
    err.status = response.status;
    throw err;
  }

  const responsePayload = await response.json();
  const outputText = (responsePayload?.choices?.[0]?.message?.content || "").trim();
  if (!outputText) {
    throw new Error("Groq nao retornou conteudo para correcao de SQL.");
  }

  const parsedPayload = parseAiSqlPayload(outputText);
  const sql = parsedPayload.sql;
  const explanation =
    parsedPayload.explanation && parsedPayload.explanation !== "SQL gerado automaticamente com base na pergunta."
      ? parsedPayload.explanation
      : "SQL corrigido automaticamente com base no erro de schema.";

  return { sql, explanation };
}

async function runReadOnlyQuery(sql) {
  const singleStatementSql = keepFirstSqlStatement(sql);
  const normalizedSql = normalizePercentualSql(singleStatementSql);
  validateReadOnlySql(normalizedSql);
  const result = await pool.query(normalizedSql);
  const columns = result.fields.map((field) => field.name);
  return {
    query: formatSqlForDisplay(normalizedSql),
    rowCount: result.rowCount,
    columns,
    data: result.rows,
    visualization: inferVisualization(columns, result.rows),
  };
}

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    let schema = { ok: false };
    try {
      const tableCount = await pool.query(`
        SELECT COUNT(*)::int AS n
        FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind = 'r'
          AND NOT c.relispartition
          AND pg_catalog.has_table_privilege(c.oid, 'SELECT')
      `);
      schema = {
        ok: true,
        publicTableCount: tableCount.rows[0]?.n ?? 0,
      };
    } catch (schemaErr) {
      schema = { ok: false, error: schemaErr.message };
    }
    res.json({ ok: true, database: "connected", schema });
  } catch (error) {
    res.status(500).json({ ok: false, database: "disconnected", error: error.message });
  }
});

app.post("/generate-sql", async (req, res) => {
  const { question, pergunta } = req.body || {};
  const userQuestion = question || pergunta;
  const sessionId = getSessionId(req);
  if (!userQuestion || typeof userQuestion !== "string") {
    return res.status(400).json({
      ok: false,
      sessionId,
      error: {
        code: "INVALID_INPUT",
        message: "Campo 'question' (ou 'pergunta') e obrigatorio.",
      },
    });
  }

  try {
    const { sql, explanation } = await generateSqlAndExplanation(userQuestion, sessionId);
    let payload;
    let finalExplanation = explanation;
    let finalSql = sql;

    try {
      payload = await runReadOnlyQuery(sql);
    } catch (dbError) {
      if (dbError?.code === "42P01" || dbError?.code === "42703") {
        let corrected = await fixSqlFromSchemaError({
          question: userQuestion,
          previousSql: sql,
          dbErrorMessage: dbError.message,
          sessionId,
        });
        finalSql = corrected.sql;
        finalExplanation = corrected.explanation;
        try {
          payload = await runReadOnlyQuery(finalSql);
        } catch (dbError2) {
          if (dbError2?.code === "42P01" || dbError2?.code === "42703") {
            corrected = await fixSqlFromSchemaError({
              question: userQuestion,
              previousSql: finalSql,
              dbErrorMessage: dbError2.message,
              sessionId,
            });
            finalSql = corrected.sql;
            finalExplanation = corrected.explanation;
            payload = await runReadOnlyQuery(finalSql);
          } else {
            throw dbError2;
          }
        }
      } else {
        throw dbError;
      }
    }

    finalExplanation = buildDidacticExplanation({
      question: userQuestion,
      aiExplanation: finalExplanation,
      query: payload.query,
      rowCount: payload.rowCount,
      columns: payload.columns,
    });

    // Salva apenas interacoes com SQL executado com sucesso.
    appendHistory(sessionId, "user", `Pergunta: ${userQuestion}`);
    appendHistory(sessionId, "assistant", `SQL: ${payload.query}\nExplicacao: ${finalExplanation}`);
    return res.json(
      successResponse({
        sessionId,
        query: payload.query,
        explanation: finalExplanation,
        rowCount: payload.rowCount,
        columns: payload.columns,
        data: payload.data,
        visualization: payload.visualization,
      })
    );
  } catch (error) {
    const normalized = classifyError(error);
    return res.status(normalized.status).json({
      ok: false,
      sessionId,
      error: {
        code: normalized.code,
        message: normalized.message,
        details: normalized.details,
      },
    });
  }
});

async function handleExecuteQuery(req, res) {
  const { sql } = req.body || {};
  const sessionId = getSessionId(req);
  if (!sql || typeof sql !== "string") {
    return res.status(400).json({
      ok: false,
      sessionId,
      error: {
        code: "INVALID_INPUT",
        message: "Campo 'sql' e obrigatorio.",
      },
    });
  }

  try {
    const payload = await runReadOnlyQuery(sql);
    return res.json(
      successResponse({
        sessionId,
        query: payload.query,
        explanation: null,
        rowCount: payload.rowCount,
        columns: payload.columns,
        data: payload.data,
        visualization: payload.visualization,
      })
    );
  } catch (error) {
    const normalized = classifyError(error);
    return res.status(normalized.status).json({
      ok: false,
      sessionId,
      error: {
        code: normalized.code,
        message: normalized.message,
        details: normalized.details,
      },
    });
  }
}

app.post("/execute-query", handleExecuteQuery);

app.post("/run-sql", async (req, res) => {
  return handleExecuteQuery(req, res);
});

app.post("/refresh-schema-prompt", async (_req, res) => {
  try {
    await refreshPrompt();
    return res.json({ ok: true, message: "prompt.txt atualizado a partir do schema real." });
  } catch (error) {
    const normalized = classifyError(error);
    return res.status(normalized.status).json({
      ok: false,
      error: {
        code: normalized.code,
        message: normalized.message,
        details: normalized.details,
      },
    });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`API pronta em http://localhost:${port}`);
  refreshPrompt()
    .then(() => console.log("[schema-prompt] Schema do banco carregado para a IA."))
    .catch((e) => console.error("[schema-prompt] Nao foi possivel carregar o schema:", e.message));
});
