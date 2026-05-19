const express = require('express');
const { getPool, sql } = require('./db');
const logger = require('./logger');
const router = express.Router();

router.get('/byMatch/:matchId', async (req, res) => {
  try {
    const db = await getPool();
    const result = await db.request()
      .input('matchId',sql.UniqueIdentifier,req.params.matchId)
      .query('SELECT * FROM feedback_service.match_feedback WHERE match_id=@matchId ORDER BY created_at DESC');
    res.json(result.recordset);
  } catch (err) {
    logger.error(`GET /api/feedback/byMatch/${req.params.matchId} failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.get('/byUser/:userId', async (req, res) => {
  try {
    const db = await getPool();
    const result = await db.request()
      .input('userId',sql.UniqueIdentifier,req.params.userId)
      .query('SELECT * FROM feedback_service.match_feedback WHERE reviewer_user_id=@userId ORDER BY created_at DESC');
    res.json(result.recordset);
  } catch (err) {
    logger.error(`GET /api/feedback/byUser/${req.params.userId} failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
