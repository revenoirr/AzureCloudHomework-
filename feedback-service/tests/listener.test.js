const mockInput = jest.fn().mockReturnThis();
const mockQuery = jest.fn().mockResolvedValue({ recordset: [] });

jest.mock('../src/db', () => ({
  getPool: jest.fn().mockResolvedValue({
    request: () => ({ input: mockInput, query: mockQuery }),
  }),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));
jest.mock('../src/logger', () => ({
  info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn(),
}));

const { processMessage } = require('../src/listener');

beforeEach(() => {
  mockInput.mockClear();
  mockQuery.mockClear();
});

describe('processMessage — validation (business rules)', () => {
  test('throws when matchId is missing', async () => {
    await expect(processMessage({ userId1: 'u1', eventType: 'session_completed' }))
      .rejects.toThrow(/Invalid message/);
  });

  test('throws when userId1 is missing', async () => {
    await expect(processMessage({ matchId: 'm1', eventType: 'session_completed' }))
      .rejects.toThrow(/Invalid message/);
  });

  test('throws when eventType is missing', async () => {
    await expect(processMessage({ matchId: 'm1', userId1: 'u1' }))
      .rejects.toThrow(/Invalid message/);
  });

  test('does not touch the database for an invalid message', async () => {
    await expect(processMessage({ matchId: 'm1' })).rejects.toThrow();
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('processMessage — persistence', () => {
  test('inserts a feedback row carrying the message fields', async () => {
    await processMessage({ matchId: 'm1', scheduleId: 's1', userId1: 'u1', eventType: 'session_completed' });
    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(mockInput).toHaveBeenCalledWith('matchId', expect.anything(), 'm1');
    expect(mockInput).toHaveBeenCalledWith('userId1', expect.anything(), 'u1');
    expect(mockInput).toHaveBeenCalledWith('eventType', expect.anything(), 'session_completed');
    expect(mockInput).toHaveBeenCalledWith('scheduleId', expect.anything(), 's1');
  });

  test('defaults a missing scheduleId to null', async () => {
    await processMessage({ matchId: 'm1', userId1: 'u1', eventType: 'session_missed' });
    expect(mockInput).toHaveBeenCalledWith('scheduleId', expect.anything(), null);
  });
});
