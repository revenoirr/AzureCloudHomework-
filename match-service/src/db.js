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
      console.log('[MatchService] Connected to Azure SQL');
      return pool;
    } catch (err) {
      lastErr = err;
      console.warn(`[MatchService] DB connect attempt ${attempt}/5 failed: ${err.code || err.message}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  throw lastErr;
}
async function initSchema() {
  const db = await getPool();
  await db.request().query(`IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name='match_service') EXEC('CREATE SCHEMA match_service')`);
  await db.request().query(`
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='match_service' AND TABLE_NAME='matches')
    CREATE TABLE match_service.matches (
      match_id      UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
      user_id_1     UNIQUEIDENTIFIER NOT NULL,
      user_id_2     UNIQUEIDENTIFIER NOT NULL,
      language_pair NVARCHAR(20)     NOT NULL,
      status        NVARCHAR(20)     NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','completed','cancelled')),
      created_at    DATETIME2        NOT NULL DEFAULT GETUTCDATE(),
      updated_at    DATETIME2        NOT NULL DEFAULT GETUTCDATE()
    )
  `);
  await db.request().query(`
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='match_service' AND TABLE_NAME='schedules')
    CREATE TABLE match_service.schedules (
      schedule_id      UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
      match_id         UNIQUEIDENTIFIER NOT NULL REFERENCES match_service.matches(match_id),
      scheduled_at     DATETIME2        NOT NULL,
      duration_minutes SMALLINT         NOT NULL DEFAULT 60,
      status           NVARCHAR(20)     NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','completed','missed')),
      created_at       DATETIME2        NOT NULL DEFAULT GETUTCDATE()
    )
  `);
  console.log('[MatchService] Schema ready');
}
async function seedData() {
  const db = await getPool();
  const count = await db.request().query('SELECT COUNT(*) AS cnt FROM match_service.matches');
  if (count.recordset[0].cnt > 0) return;
  await db.request().query(`INSERT INTO match_service.matches (user_id_1,user_id_2,language_pair,status) VALUES (NEWID(),NEWID(),'en-ru','active'),(NEWID(),NEWID(),'fr-en','pending')`);
  console.log('[MatchService] Seed data inserted');
}
module.exports = { getPool, initSchema, seedData, sql };
