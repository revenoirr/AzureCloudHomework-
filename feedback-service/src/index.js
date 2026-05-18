require('dotenv').config();
const express = require('express');
const { initSchema, seedData } = require('./db');
const { startListener } = require('./listener');
const feedbackRouter = require('./routes');
const app = express();
app.use(express.json());
app.use('/api/feedback', feedbackRouter);
app.get('/healthcheck', (req, res) => res.json({ status:'ok', service:'FeedbackService', timestamp: new Date().toISOString() }));
const PORT = process.env.PORT || 3003;
async function start() {
  await initSchema();
  await seedData();
  startListener();
  app.listen(PORT, () => console.log(`[FeedbackService] Running on http://localhost:${PORT}`));
}
start().catch(console.error);
