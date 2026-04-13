# API Headless (Node.js + PostgreSQL)

Back-end sem front-end para gerar SQL com IA, executar no banco Docker e retornar JSON pronto para consumo do front.

Contrato padrao de resposta:

```json
{
  "ok": true,
  "sessionId": "sessao-do-chat",
  "query": "SELECT ...",
  "explanation": "Resumo em portugues do que a query faz",
  "rowCount": 10,
  "columns": ["coluna_a", "coluna_b"],
  "data": [{ "coluna_a": 1, "coluna_b": "x" }],
  "visualization": {
    "suggestion": "bar",
    "xAxis": "coluna_a",
    "yAxis": "coluna_b",
    "reason": "Categorias com medida numerica detectadas."
  }
}
```

## Setup rapido

1. Suba o banco (na pasta `database/`):

```bash
cd ../database
docker compose down -v
docker compose up -d
```

2. Volte para `backend/` e instale dependencias:

```bash
cd ../backend
npm install
```

Se nao tiver Node instalado localmente:

```bash
docker run --rm -v "$PWD":/app -w /app node:20 npm install
```

3. Configure ambiente:

```bash
cp .env.example .env
```

Preencha no `backend/.env`:

```env
# Banco
DB_HOST=localhost
DB_PORT=5432
DB_NAME=relatorios_db
DB_USER=api_user
DB_PASSWORD=senha_segura_trocar

# Groq
GROQ_API_KEY=sua_chave_real_aqui
GROQ_MODEL=llama-3.1-8b-instant
GROQ_BASE_URL=https://api.groq.com/openai/v1
```

4. Sincronize o schema para o prompt:

```bash
npm run prompt:sync
```

5. Rode a API:

```bash
npm run start
```

## Seguranca (usuario read-only)

O `init.sql` ja cria o usuario `api_user` com permissao de leitura.
Se quiser reaplicar manualmente:

```bash
docker exec -i banco_projeto psql -U admin -d relatorios_db < ../database/sql/setup_readonly_user.sql
```

No `.env`, use:

```env
DB_USER=api_user
DB_PASSWORD=senha_segura_trocar
```

## Prompt automatico por schema real

- Script: `src/generatePrompt.js`
- Comando: `npm run prompt:sync`
- Saida: `prompt.txt`

Esse fluxo le `information_schema` do banco atual para evitar que a IA invente tabelas/colunas.

## Endpoints

### `GET /health`
Valida conexao com o banco.

### `POST /execute-query`
Executa SQL somente leitura e retorna JSON:

```json
{
  "ok": true,
  "sessionId": "default",
  "query": "SELECT ...",
  "explanation": null,
  "rowCount": 10,
  "columns": ["coluna_a", "coluna_b"],
  "data": [{ "coluna_a": 1, "coluna_b": "x" }],
  "visualization": {
    "suggestion": "bar",
    "xAxis": "coluna_a",
    "yAxis": "coluna_b",
    "reason": "Categorias com medida numerica detectadas."
  }
}
```

Body:

```json
{
  "sql": "SELECT * FROM vendas LIMIT 10"
}
```

### `POST /run-sql`
Alias legado de `/execute-query` (mesmo comportamento).

### `POST /generate-sql`
Fluxo completo: pergunta -> IA gera SQL + explicacao -> API valida -> executa no banco -> retorna JSON.

Inclui historico curto por sessao (ultimas 4 trocas) para manter contexto de chat.

Body:

```json
{
  "question": "Quem sao os top 5 clientes?",
  "sessionId": "chat-aluno-1"
}
```

Tambem aceita:

```json
{
  "pergunta": "E qual o faturamento deles?",
  "session_id": "chat-aluno-1"
}
```

Voce tambem pode passar `x-session-id` no header.

### `POST /refresh-schema-prompt`
Regera `prompt.txt` a partir do schema em tempo de execucao.

## Validacoes de seguranca

- Aceita apenas `SELECT` ou `WITH ... SELECT`
- Bloqueia `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE`, `GRANT`, `REVOKE`
- Bloqueia multiplas instrucoes na mesma query
- Recomenda uso de usuario read-only (`api_user`)

## Tratamento de erros

Falhas retornam formato padrao:

```json
{
  "ok": false,
  "sessionId": "chat-aluno-1",
  "error": {
    "code": "SQL_SYNTAX_ERROR",
    "message": "SQL com erro de sintaxe.",
    "details": "syntax error at or near ..."
  }
}
```

## Teste de fluxo completo (cURL)

1) Pergunta para a IA:

```bash
curl -X POST http://localhost:3000/generate-sql \
  -H "Content-Type: application/json" \
  -d '{"question":"Qual o faturamento total por cliente?"}'
```

2) Execucao direta de SQL:

```bash
curl -X POST http://localhost:3000/execute-query \
  -H "Content-Type: application/json" \
  -d '{"sql":"SELECT * FROM vendas LIMIT 5"}'
```