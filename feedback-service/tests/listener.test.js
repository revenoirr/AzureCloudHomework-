const mockQuery = jest.fn().mockResolvedValue({ recordset: [] });

jest.mock('../src/db', () => ({
  getPool: jest.fn().mockResolvedValue({
    request: () => ({ input: jest.fn().mockReturnThis(), query: mockQuery }),
  }),
  initSchema: jest.fn(),
  seedData: jest.fn(),
  sql: new Proxy({}, { get: () => 'MOCK_TYPE' }),
}));

const { processMessage } = require('../src/listener');

beforeEach(() => mockQuery.mockClear());

describe('processMessage', () => {
  test('throws when required fields are missing', async () => {
    await expect(processMessage({ matchId: 'm1' })).rejects.toThrow(/Invalid message/);
  });

  test('inserts a feedback row for a valid message', async () => {
    await processMessage({ matchId: 'm1', userId1: 'u1', eventType: 'session_completed' });
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });
});
