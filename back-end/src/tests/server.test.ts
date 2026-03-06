
import { describe, test, expect, beforeAll, afterAll, vi } from 'vitest';

process.env.PORT = '4000';

vi.mock('../config/logger.config', () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    http: vi.fn()
  }
}));

const listenMock = vi.fn((port: string | number, callback: () => void) => {
  callback();
});


vi.mock('../app.js', () => {
  return {
    default: {
      listen: listenMock,
    },
  };
});

describe('Server bootstrap', () => {
  beforeAll(async () => {
  
    await import('../server');
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  test('should call app.listen with the correct port', () => {
    expect(listenMock).toHaveBeenCalledWith('4000', expect.any(Function));
  });
});
