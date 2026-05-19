const winston = require('winston');

// Centralised logger. Level is configurable via LOG_LEVEL (default: info).
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  defaultMeta: { service: 'feedback-service' },
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(
      ({ timestamp, level, message, service, stack }) =>
        `${timestamp} [${service}] ${level.toUpperCase()}: ${stack || message}`
    )
  ),
  transports: [new winston.transports.Console()],
});

module.exports = logger;
