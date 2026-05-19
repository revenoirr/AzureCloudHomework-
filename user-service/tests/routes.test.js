jest.mock('../src/db', () => ({
  getPool: jest.fn(),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));
jest.mock('../src/logger', () => ({
  info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn(),
}));

const request = require('supertest');
const express = require('express');
const { getPool } = require('../src/db');
const usersRouter = require('../src/routes');

// Builds a fake mssql pool. `pool.req` exposes the request mock for assertions.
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

  test('applies the native and learning language filters', async () => {
    const pool = mockPool([]);
    getPool.mockResolvedValue(pool);
    await request(makeApp()).get('/api/users?native=en&learning=ru');
    expect(pool.req.input).toHaveBeenCalledWith('native', expect.anything(), 'en');
    expect(pool.req.input).toHaveBeenCalledWith('learning', expect.anything(), 'ru');
  });

  test('does not bind filter params when none are provided', async () => {
    const pool = mockPool([]);
    getPool.mockResolvedValue(pool);
    await request(makeApp()).get('/api/users');
    expect(pool.req.input).not.toHaveBeenCalled();
  });

  test('returns 500 when the database fails', async () => {
    getPool.mockRejectedValue(new Error('db down'));
    const res = await request(makeApp()).get('/api/users');
    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});

describe('GET /api/users/:userId', () => {
  test('returns 200 with the user when found', async () => {
    const user = { user_id: 'u1', name: 'Ivan Petrov' };
    getPool.mockResolvedValue(mockPool([user]));
    const res = await request(makeApp()).get('/api/users/u1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(user);
  });

  test('returns 404 when the user does not exist', async () => {
    getPool.mockResolvedValue(mockPool([]));
    const res = await request(makeApp()).get('/api/users/missing');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error', 'User not found');
  });
});

describe('POST /api/users', () => {
  const validUser = {
    name: 'New User', email: 'new@example.com',
    native_language: 'en', learning_language: 'ru', proficiency_level: 'B1',
  };

  test('returns 400 when required fields are missing', async () => {
    const res = await request(makeApp()).post('/api/users').send({ name: 'No Email' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'Missing required fields');
  });

  test('returns 201 with the created user', async () => {
    const created = { user_id: '9', ...validUser };
    getPool.mockResolvedValue(mockPool([created]));
    const res = await request(makeApp()).post('/api/users').send(validUser);
    expect(res.status).toBe(201);
    expect(res.body).toEqual(created);
  });

  test('returns 409 when the email already exists (SQL error 2627)', async () => {
    const pool = mockPool([]);
    const dupErr = new Error('Violation of UNIQUE KEY constraint');
    dupErr.number = 2627;
    pool.req.query.mockRejectedValue(dupErr);
    getPool.mockResolvedValue(pool);
    const res = await request(makeApp()).post('/api/users').send(validUser);
    expect(res.status).toBe(409);
    expect(res.body).toHaveProperty('error', 'Email already exists');
  });

  test('returns 500 on an unexpected database error', async () => {
    const pool = mockPool([]);
    pool.req.query.mockRejectedValue(new Error('connection lost'));
    getPool.mockResolvedValue(pool);
    const res = await request(makeApp()).post('/api/users').send(validUser);
    expect(res.status).toBe(500);
  });
});
