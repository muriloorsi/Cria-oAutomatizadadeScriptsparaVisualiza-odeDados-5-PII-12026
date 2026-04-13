const path = require("path");
const dotenv = require("dotenv");
const { Pool } = require("pg");
const { generatePromptFromDatabase } = require("./schemaPrompt");

dotenv.config();

async function main() {
  const pool = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || "relatorios_db",
    user: process.env.DB_USER || "admin",
    password: process.env.DB_PASSWORD || "123",
  });

  const outputPath = path.resolve(process.cwd(), "prompt.txt");

  try {
    await generatePromptFromDatabase(pool, outputPath);
    console.log(`prompt.txt atualizado em ${outputPath}`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Falha ao gerar prompt.txt:", error.message);
  process.exit(1);
});
