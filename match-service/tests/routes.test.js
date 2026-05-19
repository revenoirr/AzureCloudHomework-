jest.mock('../src/db', () => ({
  getPool: jest.fn(),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));
jest.mock('../src/serviceBus', () => ({ publishEvent: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/logger', () => ({
  info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn(),
}));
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
  const pool = { request: jest.fn(() => req) };
  pool.req = req;
  return pool;
}

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/matches', matchesRouter);
  return app;
}

beforeEach(() => jest.clearAllMocks());

describe('POST /api/matches', () => {
  const body = { user_id_1: 'u1', user_id_2: 'u2', language_pair: 'en-ru' };

  test('returns 400 when required fields are missing', async () => {
    const res = await request(makeApp()).post('/api/matches').send({ user_id_1: 'u1' });
    expect(res.status).toBe(400);
  });

  test('returns 404 when a referenced user does not exist', async () => {
    axios.get.mockRejectedValue(new Error('404'));
    const res = await request(makeApp()).post('/api/matches').send(body);
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error', 'One or both users not found');
  });

  test('creates the match (201) when both users exist', async () => {
    axios.get.mockResolvedValue({ data: {} });
    const created = { match_id: 'm1', status: 'pending' };
    getPool.mockResolvedValue(mockPool([created]));
    const res = await request(makeApp()).post('/api/matches').send(body);
    expect(res.status).toBe(201);
    expect(res.body).toEqual(created);
    expect(axios.get).toHaveBeenCalledTimes(2);
  });
});

describe('GET /api/matches/:matchId', () => {
  test('returns 200 when the match is found', async () => {
    const match = { match_id: 'm1', status: 'active' };
    getPool.mockResolvedValue(mockPool([match]));
    const res = await request(makeApp()).get('/api/matches/m1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(match);
  });

  test('returns 404 when the match is not found', async () => {
    getPool.mockResolvedValue(mockPool([]));
    const res = await request(makeApp()).get('/api/matches/missing');
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/matches/:matchId/status', () => {
  test('returns 400 for an invalid status value', async () => {
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'banana' });
    expect(res.status).toBe(400);
    expect(publishEvent).not.toHaveBeenCalled();
  });

  test('returns 404 (and publishes nothing) when the match does not exist', async () => {
    getPool.mockResolvedValue(mockPool([]));
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'completed' });
    expect(res.status).toBe(404);
    expect(publishEvent).not.toHaveBeenCalled();
  });

  test('publishes session_completed when status becomes completed', async () => {
    getPool.mockResolvedValue(mockPool([{ match_id: 'm1', user_id_1: 'u1', user_id_2: 'u2', status: 'completed' }]));
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(publishEvent).toHaveBeenCalledWith('session_completed', 'm1', null, 'u1', 'u2');
  });

  test('publishes session_missed when status becomes cancelled', async () => {
    getPool.mockResolvedValue(mockPool([{ match_id: 'm1', user_id_1: 'u1', user_id_2: 'u2', status: 'cancelled' }]));
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(publishEvent).toHaveBeenCalledWith('session_missed', 'm1', null, 'u1', 'u2');
  });

  test('does NOT publish an event for non-terminal statuses (active)', async () => {
    getPool.mockResolvedValue(mockPool([{ match_id: 'm1', user_id_1: 'u1', user_id_2: 'u2', status: 'active' }]));
    const res = await request(makeApp()).patch('/api/matches/m1/status').send({ status: 'active' });
    expect(res.status).toBe(200);
    expect(publishEvent).not.toHaveBeenCalled();
  });
});
