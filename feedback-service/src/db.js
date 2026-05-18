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
      console.log('[FeedbackService] Connected to Azure SQL');
      return pool;
    } catch (err) {
      lastErr = err;
      console.warn(`[FeedbackService] DB connect attempt ${attempt}/5 failed: ${err.code || err.message}`);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  throw lastErr;
}
async function initSchema() {
  const db = await getPool();
  await db.request().query(`IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name='feedback_service') EXEC('CREATE SCHEMA feedback_service')`);
  await db.request().query(`
    IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='feedback_service' AND TABLE_NAME='match_feedback')
    CREATE TABLE feedback_service.match_feedback (
      feedback_id      UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
      match_id         UNIQUEIDENTIFIER NOT NULL,
      schedule_id      UNIQUEIDENTIFIER NULL,
      reviewer_user_id UNIQUEIDENTIFIER NOT NULL,
      rating           SMALLINT         NULL CHECK (rating BETWEEN 1 AND 5),
      comment          NVARCHAR(MAX)    NULL,
      event_type       NVARCHAR(30)     NOT NULL CHECK (event_type IN ('session_completed','session_missed')),
      created_at       DATETIME2        NOT NULL DEFAULT GETUTCDATE()
    )
  `);
  console.log('[FeedbackService] Schema ready');
}
async function seedData() {
  const db = await getPool();
  const count = await db.request().query('SELECT COUNT(*) AS cnt FROM feedback_service.match_feedback');
  if (count.recordset[0].cnt > 0) return;
  await db.request().query(`
    INSERT INTO feedback_service.match_feedback (match_id,schedule_id,reviewer_user_id,rating,comment,event_type) VALUES
    (NEWID(),NEWID(),NEWID(),5,'Great session!','session_completed'),
    (NEWID(),NULL,NEWID(),NULL,NULL,'session_missed')
  `);
  console.log('[FeedbackService] Seed data inserted');
}
module.exports = { getPool, initSchema, seedData, sql };
