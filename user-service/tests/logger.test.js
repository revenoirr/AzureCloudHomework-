const logger = require('../src/logger');

describe('logger', () => {
  test('exposes the standard log levels', () => {
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.debug).toBe('function');
  });

  test('logging does not throw', () => {
    logger.silent = true;
    expect(() => logger.info('test message')).not.toThrow();
    logger.silent = false;
  });
});
