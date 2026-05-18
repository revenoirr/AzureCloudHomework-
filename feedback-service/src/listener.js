const { ServiceBusClient } = require('@azure/service-bus');
const { getPool, sql } = require('./db');
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL_MS)||10000;

async function processMessage(body) {
  const { matchId, scheduleId, userId1, eventType } = body;
  if (!matchId||!userId1||!eventType) throw new Error('Invalid message: missing matchId, userId1 or eventType');
  const db = await getPool();
  await db.request()
    .input('matchId',   sql.UniqueIdentifier, matchId)
    .input('scheduleId',sql.UniqueIdentifier, scheduleId||null)
    .input('userId1',   sql.UniqueIdentifier, userId1)
    .input('eventType', sql.NVarChar, eventType)
    .query(`INSERT INTO feedback_service.match_feedback (match_id,schedule_id,reviewer_user_id,event_type) VALUES (@matchId,@scheduleId,@userId1,@eventType)`);
  console.log(`[FeedbackService] Saved feedback -> match: ${matchId}, event: ${eventType}`);
}

async function startListener() {
  const connStr = process.env.SB_LISTEN_CONN_STR;
  const queueName = process.env.SB_QUEUE_NAME;
  if (!connStr||!queueName) { console.warn('[FeedbackService] Service Bus not configured'); return; }
  const receiver = new ServiceBusClient(connStr).createReceiver(queueName, { receiveMode:'peekLock' });
  console.log(`[FeedbackService] Listener started, polling every ${POLL_INTERVAL}ms`);
  async function poll() {
    try {
      const messages = await receiver.receiveMessages(10, { maxWaitTimeInMs:3000 });
      for (const msg of messages) {
        try {
          await processMessage(msg.body);
          await receiver.completeMessage(msg);
        } catch (err) {
          console.error('[FeedbackService] DLQ:', err.message);
          await receiver.deadLetterMessage(msg, { deadLetterReason:'ProcessingFailed', deadLetterErrorDescription: err.message });
        }
      }
    } catch (err) { console.error('[FeedbackService] Poll error:', err.message); }
    setTimeout(poll, POLL_INTERVAL);
  }
  poll();
}
module.exports = { startListener };
