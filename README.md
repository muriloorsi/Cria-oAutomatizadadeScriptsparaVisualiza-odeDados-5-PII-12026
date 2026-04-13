# Estrutura do Projeto

O projeto foi separado para facilitar a integracao do front-end.

## Pastas

- `backend/`: API Node.js/Express, integracao com IA e execucao de SQL.
- `frontend/`: pasta reservada para colar o projeto front-end.
- `database/`: configuracao do Postgres (Docker Compose), schema e scripts SQL.

## Como usar

1. Subir banco:

```bash
cd database
docker compose up -d
```

O volume `postgres_data` guarda os dados entre reinicios. **Nao use** `docker compose down -v` no dia a dia: a flag `-v` **apaga o volume** e voce perde tudo (so use se quiser comecar do zero com `init.sql` de novo).

Backup rapido (com o container no ar):

```bash
docker exec -t banco_projeto pg_dump -U admin relatorios_db > backup_relatorios.sql
```

Restaurar em banco vazio (apos recriar o container/volume):

```bash
docker exec -i banco_projeto psql -U admin -d relatorios_db < backup_relatorios.sql
```

2. Rodar backend:

```bash
cd ../backend
npm install
npm run start
```
o
3. Colar front-end:

- cp .env.example .env
- npm install
- npm run dev
