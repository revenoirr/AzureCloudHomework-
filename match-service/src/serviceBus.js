const { ServiceBusClient } = require('@azure/service-bus');
let sender = null;
function getSender() {
  if (!sender) {
    const connStr = process.env.SB_SEND_CONN_STR;
    const queueName = process.env.SB_QUEUE_NAME;
    if (!connStr||!queueName) { console.warn('[MatchService] Service Bus not configured'); return null; }
    sender = new ServiceBusClient(connStr).createSender(queueName);
  }
  return sender;
}
async function publishEvent(eventType, matchId, scheduleId, userId1, userId2) {
  const message = { eventDateTimeUTC: new Date().toISOString(), matchId, scheduleId, userId1, userId2, eventType };
  console.log('[MatchService] Publishing event:', message);
  const s = getSender();
  if (!s) return;
  await s.sendMessages({ body: message, contentType: 'application/json', subject: eventType });
  console.log('[MatchService] Event sent to Service Bus');
}
module.exports = { publishEvent };
