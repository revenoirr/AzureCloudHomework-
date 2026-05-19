require('dotenv').config();
const express = require('express');
const { initSchema, seedData } = require('./db');
const matchesRouter = require('./routes');
const logger = require('./logger');

const app = express();
app.use(express.json());

// Request logging middleware — eases debugging by tracing every HTTP call.
app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on('finish', () => {
    logger.info(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - startedAt}ms)`);
  });
  next();
});

app.use('/api/matches', matchesRouter);
app.get('/healthcheck', (req, res) => res.json({ status:'ok', service:'MatchService', timestamp: new Date().toISOString() }));

const PORT = process.env.PORT || 3002;
async function start() {
  await initSchema();
  await seedData();
  app.listen(PORT, () => logger.info(`Running on http://localhost:${PORT}`));
}
start().catch((err) => logger.error(`Startup failed: ${err.message}`));
