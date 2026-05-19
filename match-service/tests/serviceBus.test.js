const mockSendMessages = jest.fn().mockResolvedValue(undefined);
const mockCreateSender = jest.fn(() => ({ sendMessages: mockSendMessages }));
const mockServiceBusClient = jest.fn(() => ({ createSender: mockCreateSender }));

jest.mock('@azure/service-bus', () => ({ ServiceBusClient: mockServiceBusClient }));

describe('publishEvent', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    process.env = { ...OLD_ENV, SB_SEND_CONN_STR: 'Endpoint=sb://test', SB_QUEUE_NAME: 'test-queue' };
  });
  afterAll(() => { process.env = OLD_ENV; });

  test('sends a message with the expected shape and subject', async () => {
    const { publishEvent } = require('../src/serviceBus');
    await publishEvent('session_completed', 'match-1', null, 'user-1', 'user-2');
    expect(mockSendMessages).toHaveBeenCalledTimes(1);
    const sent = mockSendMessages.mock.calls[0][0];
    expect(sent.subject).toBe('session_completed');
    expect(sent.contentType).toBe('application/json');
    expect(sent.body).toMatchObject({
      matchId: 'match-1', userId1: 'user-1', userId2: 'user-2', eventType: 'session_completed',
    });
    expect(sent.body.eventDateTimeUTC).toBeDefined();
  });

  test('does nothing when Service Bus is not configured', async () => {
    process.env = { ...OLD_ENV };
    delete process.env.SB_SEND_CONN_STR;
    delete process.env.SB_QUEUE_NAME;
    const { publishEvent } = require('../src/serviceBus');
    await expect(publishEvent('session_missed', 'm', null, 'u1', 'u2')).resolves.toBeUndefined();
    expect(mockSendMessages).not.toHaveBeenCalled();
  });
});
