const sql = require('mssql');
const config = {
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  options: { encrypt: true, trustServerCertificate: false },
  connectionTimeout: 30000,
  requestTimeout: 30000,
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};
let pool = null;
async function getPool() {
  if (pool) return pool;
  let lastErr;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      pool = await sql.connect(config);
      console.log('[UserService] Connected to Azure SQL');
      return pool;
    } catch (err) {
      lastErr = err;
      console.warn(`[UserService] DB connect attempt ${attempt}/5 failed: ${err.code || err.message}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  throw lastErr;
}
async function initSchema() {
  const db = await getPool();
  await db.request().query(`IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name='user_service') EXEC('CREATE SCHEMA user_service')`);
  await db.request().query(`
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='user_service' AND TABLE_NAME='users')
    CREATE TABLE user_service.users (
      user_id           UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
      name              NVARCHAR(255) NOT NULL,
      email             NVARCHAR(255) NOT NULL UNIQUE,
      native_language   NVARCHAR(50)  NOT NULL,
      learning_language NVARCHAR(50)  NOT NULL,
      proficiency_level NVARCHAR(5)   NOT NULL CHECK (proficiency_level IN ('A1','A2','B1','B2','C1','C2')),
      is_active         BIT           NOT NULL DEFAULT 1,
      created_at        DATETIME2     NOT NULL DEFAULT GETUTCDATE(),
      updated_at        DATETIME2     NOT NULL DEFAULT GETUTCDATE()
    )
  `);
  console.log('[UserService] Schema ready');
}
async function seedData() {
  const db = await getPool();
  const count = await db.request().query('SELECT COUNT(*) AS cnt FROM user_service.users');
  if (count.recordset[0].cnt > 0) return;
  await db.request().query(`
    INSERT INTO user_service.users (name,email,native_language,learning_language,proficiency_level) VALUES
    ('Alice Johnson','alice@example.com','en','ru','B1'),
    ('Ivan Petrov','ivan@example.com','ru','en','A2'),
    ('Marie Dupont','marie@example.com','fr','en','C1'),
    ('Carlos Ruiz','carlos@example.com','es','fr','B2'),
    ('Yuki Tanaka','yuki@example.com','ja','en','A1')
  `);
  console.log('[UserService] Seed data inserted');
}
module.exports = { getPool, initSchema, seedData, sql };
