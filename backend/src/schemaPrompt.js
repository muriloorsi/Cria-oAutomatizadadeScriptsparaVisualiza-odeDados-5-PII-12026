const fs = require("fs");
const path = require("path");

function quoteIdentifier(identifier) {
  return `"${identifier}"`;
}

async function fetchSchemaDetails(pool) {
  // pg_catalog + has_*_privilege: mesmo conjunto de tabelas/colunas que o usuario pode usar em SELECT
  // (information_schema as vezes diverge ou vem vazio com alguns usuarios/poolers).
  const tableQuery = `
    SELECT c.relname AS table_name
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND NOT c.relispartition
      AND pg_catalog.has_table_privilege(c.oid, 'SELECT')
    ORDER BY c.relname
  `;

  const columnQuery = `
    SELECT
      a.attname AS column_name,
      pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
      CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END AS is_nullable
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = $1::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND pg_catalog.has_column_privilege(a.attrelid, a.attnum, 'SELECT')
    ORDER BY a.attnum
  `;

  const fkQuery = `
    SELECT
      a_src.attname AS source_column,
      dst.relname AS target_table,
      a_dst.attname AS target_column
    FROM pg_catalog.pg_constraint con
    JOIN pg_catalog.pg_class src ON con.conrelid = src.oid
    JOIN pg_catalog.pg_namespace src_ns ON src.relnamespace = src_ns.oid
    JOIN pg_catalog.pg_class dst ON con.confrelid = dst.oid
    JOIN LATERAL unnest(con.conkey, con.confkey) AS u(att_src, att_dst) ON TRUE
    JOIN pg_catalog.pg_attribute a_src
      ON a_src.attrelid = src.oid AND a_src.attnum = u.att_src AND NOT a_src.attisdropped
    JOIN pg_catalog.pg_attribute a_dst
      ON a_dst.attrelid = dst.oid AND a_dst.attnum = u.att_dst AND NOT a_dst.attisdropped
    WHERE con.contype = 'f'
      AND src_ns.nspname = 'public'
      AND src.relname = $1
    ORDER BY u.att_src
  `;

  const tableResult = await pool.query(tableQuery);
  const tables = [];

  for (const row of tableResult.rows) {
    const tableName = row.table_name;
    const qualified = `public.${tableName}`;
    const columnsResult = await pool.query(columnQuery, [qualified]);
    const fkResult = await pool.query(fkQuery, [tableName]);

    tables.push({
      name: tableName,
      columns: columnsResult.rows,
      foreignKeys: fkResult.rows,
    });
  }

  return tables;
}

function buildPromptFromSchema(schemaDetails) {
  const lines = [];
  lines.push("Voce e um especialista em SQL para PostgreSQL 15.");
  lines.push("Converta perguntas em SQL valido para o schema abaixo.");
  lines.push("");
  lines.push("REGRAS:");
  lines.push("1) Responda apenas SQL puro, sem markdown e sem explicacoes.");
  lines.push("2) Gere apenas SELECT, ou WITH seguido de SELECT.");
  lines.push("3) Nunca use INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, CREATE, GRANT ou REVOKE.");
  lines.push("4) Use somente tabelas e colunas existentes no schema.");
  lines.push("5) Para agregacao por entidades, prefira colunas descritivas (ex: nome) em vez de somente ids.");
  lines.push("6) Para analises mensais, retorne periodo em coluna unica (ex: TO_CHAR(data_coluna, 'YYYY-MM') AS periodo) e ordene por periodo.");
  lines.push("7) Colunas com sufixo _percentual estao na escala 0..100; sempre converta para fracao com / 100.0 (ex: 1 - desconto_percentual / 100.0).");
  lines.push("8) Escreva SQL didatico e legivel: quebre em multiplas linhas, use aliases claros em portugues e mantenha JOINs explicitos.");
  lines.push("9) Evite GROUP BY 1 / ORDER BY 1; prefira nomes de colunas ou aliases descritivos (ex: GROUP BY periodo).");
  lines.push("10) Para metricas de receita/faturamento, mantenha o resultado positivo e coerente com as colunas de preco e quantidade.");
  lines.push(
    "11) Regiao geografica macro (Sudeste, Nordeste, Sul, etc.) existe apenas em vendedores.regiao. A tabela clientes tem cidade e estado (UF), sem coluna regiao; nunca use clientes.regiao ou invente regiao em clientes."
  );
  lines.push(
    "12) Ticket medio por regiao: JOIN vendas com produtos (id_produto) e vendedores (id_vendedor). Valor da linha = (produtos.preco_venda * vendas.quantidade) * (1 - vendas.desconto_percentual / 100.0) + COALESCE(vendas.valor_frete, 0). Agrupe por vendedores.regiao e use AVG(...) dessa expressao (alias claro, ex: ticket_medio)."
  );
  lines.push("");
  lines.push("SCHEMA ATUAL:");
  lines.push("");

  if (!schemaDetails.length) {
    lines.push("Nenhuma tabela encontrada no schema public.");
  }

  for (const table of schemaDetails) {
    lines.push(`Tabela ${quoteIdentifier(table.name)}`);
    for (const column of table.columns) {
      const nullableText = column.is_nullable === "YES" ? "NULL" : "NOT NULL";
      lines.push(`- ${quoteIdentifier(column.column_name)} (${column.data_type}, ${nullableText})`);
    }

    if (table.foreignKeys.length) {
      lines.push("- Foreign keys:");
      for (const fk of table.foreignKeys) {
        lines.push(
          `  - ${quoteIdentifier(fk.source_column)} -> ${quoteIdentifier(fk.target_table)}.${quoteIdentifier(fk.target_column)}`
        );
      }
    }
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}

async function generatePromptFromDatabase(pool, outputFilePath) {
  const schemaDetails = await fetchSchemaDetails(pool);
  if (!schemaDetails.length) {
    const err = new Error(
      "Nenhuma tabela em public com permissao de leitura para o usuario do banco. Confira DB_USER/DB_PASSWORD no .env (use admin se api_user nao tiver GRANT), ou rode o init.sql no Postgres."
    );
    err.code = "EMPTY_SCHEMA";
    throw err;
  }

  const prompt = buildPromptFromSchema(schemaDetails);

  if (outputFilePath) {
    try {
      fs.writeFileSync(path.resolve(outputFilePath), prompt, "utf8");
    } catch (writeErr) {
      console.warn("[schema-prompt] Nao foi possivel gravar prompt.txt:", writeErr.message);
    }
  }

  return prompt;
}

module.exports = {
  generatePromptFromDatabase,
};
