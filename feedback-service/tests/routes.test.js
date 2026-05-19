jest.mock('../src/db', () => ({
  getPool: jest.fn(),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));

const request = require('supertest');
const express = require('express');
const { getPool } = require('../src/db');
const feedbackRouter = require('../src/routes');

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
  app.use('/api/feedback', feedbackRouter);
  return app;
}

beforeEach(() => jest.clearAllMocks());

describe('GET /api/feedback/byMatch/:matchId', () => {
  test('returns 200 with the feedback records for a match', async () => {
    const rows = [{ feedback_id: 'f1', match_id: 'm1', event_type: 'session_completed' }];
    getPool.mockResolvedValue(mockPool(rows));
    const res = await request(makeApp()).get('/api/feedback/byMatch/m1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });

  test('returns 500 when the database fails', async () => {
    getPool.mockRejectedValue(new Error('db down'));
    const res = await request(makeApp()).get('/api/feedback/byMatch/m1');
    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});

describe('GET /api/feedback/byUser/:userId', () => {
  test('returns 200 with the feedback records for a user', async () => {
    const rows = [{ feedback_id: 'f2', reviewer_user_id: 'u1' }];
    getPool.mockResolvedValue(mockPool(rows));
    const res = await request(makeApp()).get('/api/feedback/byUser/u1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(rows);
  });
});
