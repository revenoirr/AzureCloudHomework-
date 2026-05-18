require('dotenv').config();
const express = require('express');
const { initSchema, seedData } = require('./db');
const matchesRouter = require('./routes');
const app = express();
app.use(express.json());
app.use('/api/matches', matchesRouter);
app.get('/healthcheck', (req, res) => res.json({ status:'ok', service:'MatchService', timestamp: new Date().toISOString() }));
const PORT = process.env.PORT || 3002;
async function start() {
  await initSchema();
  await seedData();
  app.listen(PORT, () => console.log(`[MatchService] Running on http://localhost:${PORT}`));
}
start().catch(console.error);
