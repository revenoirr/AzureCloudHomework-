require('dotenv').config();
const express = require('express');
const { initSchema, seedData } = require('./db');
const usersRouter = require('./routes');
const app = express();
app.use(express.json());
app.use('/api/users', usersRouter);
app.get('/healthcheck', (req, res) => res.json({ status:'ok', service:'UserService', timestamp: new Date().toISOString() }));
const PORT = process.env.PORT || 3001;
async function start() {
  await initSchema();
  await seedData();
  app.listen(PORT, () => console.log(`[UserService] Running on http://localhost:${PORT}`));
}
start().catch(console.error);
