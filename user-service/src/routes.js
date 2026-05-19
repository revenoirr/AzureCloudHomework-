const express = require('express');
const { getPool, sql } = require('./db');
const logger = require('./logger');
const router = express.Router();

router.get('/', async (req, res) => {
  const { native, learning } = req.query;
  try {
    const db = await getPool();
    const request = db.request();
    let query = 'SELECT * FROM user_service.users WHERE is_active=1';
    if (native)   { request.input('native',   sql.NVarChar, native);   query += ' AND native_language=@native'; }
    if (learning) { request.input('learning', sql.NVarChar, learning); query += ' AND learning_language=@learning'; }
    const result = await request.query(query);
    res.json(result.recordset);
  } catch (err) {
    logger.error(`GET /api/users failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:userId', async (req, res) => {
  try {
    const db = await getPool();
    const result = await db.request()
      .input('userId', sql.UniqueIdentifier, req.params.userId)
      .query('SELECT * FROM user_service.users WHERE user_id=@userId');
    if (!result.recordset.length) return res.status(404).json({ error: 'User not found' });
    res.json(result.recordset[0]);
  } catch (err) {
    logger.error(`GET /api/users/${req.params.userId} failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { name, email, native_language, learning_language, proficiency_level } = req.body;
  if (!name||!email||!native_language||!learning_language||!proficiency_level)
    return res.status(400).json({ error: 'Missing required fields' });
  try {
    const db = await getPool();
    const result = await db.request()
      .input('name',              sql.NVarChar, name)
      .input('email',             sql.NVarChar, email)
      .input('native_language',   sql.NVarChar, native_language)
      .input('learning_language', sql.NVarChar, learning_language)
      .input('proficiency_level', sql.NVarChar, proficiency_level)
      .query(`INSERT INTO user_service.users (name,email,native_language,learning_language,proficiency_level)
              OUTPUT INSERTED.* VALUES (@name,@email,@native_language,@learning_language,@proficiency_level)`);
    logger.info(`User created: ${email}`);
    res.status(201).json(result.recordset[0]);
  } catch (err) {
    if (err.number===2627) return res.status(409).json({ error: 'Email already exists' });
    logger.error(`POST /api/users failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
