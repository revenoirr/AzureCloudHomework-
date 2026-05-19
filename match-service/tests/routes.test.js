jest.mock('../src/db', () => ({
  getPool: jest.fn(),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));
jest.mock('../src/serviceBus', () => ({ publishEvent: jest.fn().mockResolvedValue(undefined) }));
jest.mock('axios');

const request = require('supertest');
const express = require('express');
const axios = require('axios');
const { getPool } = require('../src/db');
const { publishEvent } = require('../src/serviceBus');
const matchesRouter = require('../src/routes');

function mockPool(recordset) {
  const req = {
    input: jest.fn().mockReturnThis(),
    query: jest.fn().mockResolvedValue({ recordset }),
  };
  return { request: () => req };
}

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/matches', matchesRouter);
  return app;
}

beforeEach(() => jest.clearAllMocks());

describe('POST /api/matches', () => {
  test('returns 400 when required fields are missing', async () => {
    const res = await request(makeApp()).post('/api/matches').send({ user_id_1: 'a' });
    expect(res.status).toBe(400);
  });

  test('creates a match (201) when both users exist', async () => {
    axios.get.mockResolvedValue({ data: {} });
    const created = { match_id: 'm1', status: 'pending' };
    getPool.mockResolvedValue(mockPool([created]));
    const res = await request(makeApp()).post('/api/matches').send({
      user_id_1: 'u1', user_id_2: 'u2', language_pair: 'en-ru',
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual(created);
  });
});

describe('PATCH /api/matches/:matchId/status', () => {
  test('returns 400 for an invalid status', async () => {
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'banana' });
    expect(res.status).toBe(400);
  });

  test('publishes a Service Bus event when status becomes completed', async () => {
    getPool.mockResolvedValue(mockPool([{ match_id: 'm1', user_id_1: 'u1', user_id_2: 'u2', status: 'completed' }]));
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(publishEvent).toHaveBeenCalledTimes(1);
    expect(publishEvent).toHaveBeenCalledWith('session_completed', 'm1', null, 'u1', 'u2');
  });
});
