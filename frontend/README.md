# Frontend (Vite + React)

## Configuracao

1. Instale dependencias:

```bash
npm install
```

2. Configure variaveis de ambiente:

```bash
cp .env.example .env
```

3. Rode o front:

```bash
npm run dev
```

## Integracao com backend

- A URL da API vem de `VITE_API_BASE_URL`.
- Se nao definir, usa `http://localhost:3000`.
- O chat chama:
  - `POST /generate-sql`
  - fallback para `POST /execute-query` quando a IA estiver sem quota.
