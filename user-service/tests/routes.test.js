jest.mock('../src/db', () => ({
  getPool: jest.fn(),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));

const request = require('supertest');
const express = require('express');
const { getPool } = require('../src/db');
const usersRouter = require('../src/routes');

// Builds a fake mssql connection pool whose queries resolve to `recordset`.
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
  app.use('/api/users', usersRouter);
  return app;
}

beforeEach(() => jest.clearAllMocks());

describe('GET /api/users', () => {
  test('returns 200 and the list of users', async () => {
    const users = [{ user_id: '1', name: 'Alice Johnson' }];
    getPool.mockResolvedValue(mockPool(users));
    const res = await request(makeApp()).get('/api/users');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(users);
  });

  test('returns 500 when the database fails', async () => {
    getPool.mockRejectedValue(new Error('db down'));
    const res = await request(makeApp()).get('/api/users');
    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});

describe('POST /api/users', () => {
  test('returns 400 when required fields are missing', async () => {
    const res = await request(makeApp()).post('/api/users').send({ name: 'No Email' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'Missing required fields');
  });

  test('returns 201 when a user is created', async () => {
    const created = { user_id: '9', email: 'new@example.com' };
    getPool.mockResolvedValue(mockPool([created]));
    const res = await request(makeApp()).post('/api/users').send({
      name: 'New User', email: 'new@example.com',
      native_language: 'en', learning_language: 'ru', proficiency_level: 'B1',
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual(created);
  });
});
