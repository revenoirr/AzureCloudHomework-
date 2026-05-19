const { ServiceBusClient } = require('@azure/service-bus');
const logger = require('./logger');

let sender = null;
function getSender() {
  if (!sender) {
    const connStr = process.env.SB_SEND_CONN_STR;
    const queueName = process.env.SB_QUEUE_NAME;
    if (!connStr||!queueName) { logger.warn('Service Bus not configured'); return null; }
    sender = new ServiceBusClient(connStr).createSender(queueName);
  }
  return sender;
}
async function publishEvent(eventType, matchId, scheduleId, userId1, userId2) {
  const message = { eventDateTimeUTC: new Date().toISOString(), matchId, scheduleId, userId1, userId2, eventType };
  logger.info(`Publishing event '${eventType}' for match ${matchId}`);
  const s = getSender();
  if (!s) return;
  await s.sendMessages({ body: message, contentType: 'application/json', subject: eventType });
  logger.info('Event sent to Service Bus');
}
module.exports = { publishEvent };
