const express = require('express');
const axios = require('axios');
const { getPool, sql } = require('./db');
const { publishEvent } = require('./serviceBus');
const logger = require('./logger');
const router = express.Router();
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3001';

router.post('/', async (req, res) => {
  const { user_id_1, user_id_2, language_pair } = req.body;
  if (!user_id_1||!user_id_2||!language_pair) return res.status(400).json({ error: 'Missing required fields' });
  try {
    await Promise.all([axios.get(`${USER_SERVICE_URL}/api/users/${user_id_1}`), axios.get(`${USER_SERVICE_URL}/api/users/${user_id_2}`)]);
  } catch (err) {
    logger.warn(`User validation failed for new match: ${err.message}`);
    return res.status(404).json({ error: 'One or both users not found' });
  }
  try {
    const db = await getPool();
    const result = await db.request()
      .input('user_id_1',sql.UniqueIdentifier,user_id_1)
      .input('user_id_2',sql.UniqueIdentifier,user_id_2)
      .input('language_pair',sql.NVarChar,language_pair)
      .query(`INSERT INTO match_service.matches (user_id_1,user_id_2,language_pair) OUTPUT INSERTED.* VALUES (@user_id_1,@user_id_2,@language_pair)`);
    logger.info(`Match created: ${result.recordset[0].match_id}`);
    res.status(201).json(result.recordset[0]);
  } catch (err) {
    logger.error(`POST /api/matches failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:matchId', async (req, res) => {
  try {
    const db = await getPool();
    const result = await db.request()
      .input('matchId',sql.UniqueIdentifier,req.params.matchId)
      .query('SELECT * FROM match_service.matches WHERE match_id=@matchId');
    if (!result.recordset.length) return res.status(404).json({ error: 'Match not found' });
    res.json(result.recordset[0]);
  } catch (err) {
    logger.error(`GET /api/matches/${req.params.matchId} failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:matchId/status', async (req, res) => {
  const { status, schedule_id } = req.body;
  if (!['pending','active','completed','cancelled'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });
  try {
    const db = await getPool();
    const result = await db.request()
      .input('matchId',sql.UniqueIdentifier,req.params.matchId)
      .input('status',sql.NVarChar,status)
      .query(`UPDATE match_service.matches SET status=@status,updated_at=GETUTCDATE() OUTPUT INSERTED.* WHERE match_id=@matchId`);
    if (!result.recordset.length) return res.status(404).json({ error: 'Match not found' });
    const match = result.recordset[0];
    if (status==='completed'||status==='cancelled') {
      logger.info(`Match ${match.match_id} -> ${status}, triggering Service Bus event`);
      await publishEvent(status==='completed'?'session_completed':'session_missed', match.match_id, schedule_id||null, match.user_id_1, match.user_id_2);
    }
    res.json(match);
  } catch (err) {
    logger.error(`PATCH /api/matches/${req.params.matchId}/status failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:matchId/schedule', async (req, res) => {
  const { scheduled_at, duration_minutes } = req.body;
  if (!scheduled_at) return res.status(400).json({ error: 'scheduled_at is required' });
  try {
    const db = await getPool();
    const check = await db.request().input('matchId',sql.UniqueIdentifier,req.params.matchId).query('SELECT match_id FROM match_service.matches WHERE match_id=@matchId');
    if (!check.recordset.length) return res.status(404).json({ error: 'Match not found' });
    const result = await db.request()
      .input('matchId',sql.UniqueIdentifier,req.params.matchId)
      .input('scheduled_at',sql.DateTime2,new Date(scheduled_at))
      .input('duration_minutes',sql.SmallInt,duration_minutes||60)
      .query(`INSERT INTO match_service.schedules (match_id,scheduled_at,duration_minutes) OUTPUT INSERTED.* VALUES (@matchId,@scheduled_at,@duration_minutes)`);
    res.status(201).json(result.recordset[0]);
  } catch (err) {
    logger.error(`POST /api/matches/${req.params.matchId}/schedule failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:matchId/schedule', async (req, res) => {
  try {
    const db = await getPool();
    const result = await db.request()
      .input('matchId',sql.UniqueIdentifier,req.params.matchId)
      .query('SELECT * FROM match_service.schedules WHERE match_id=@matchId ORDER BY scheduled_at');
    res.json(result.recordset);
  } catch (err) {
    logger.error(`GET /api/matches/${req.params.matchId}/schedule failed: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
