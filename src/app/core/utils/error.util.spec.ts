import { describe, it, expect } from 'vitest';
import { extractApiErrorMessage } from './error.util';

describe('extractApiErrorMessage', () => {
  it('extracts proper message from 403 array response (e.g. CASHOUT_NEW_MEMBER_HOLD)', () => {
    const errorResponse = {
      status: 403,
      error: {
        statusCode: 403,
        message: [
          'Withdrawals unlock on 2026-12-06T05:54:27.038Z. Wallet transfers remain available.'
        ],
        error: 'Withdrawals unlock on 2026-12-06T05:54:27.038Z. Wallet transfers remain available.',
        code: 'CASHOUT_NEW_MEMBER_HOLD',
        cashoutUnlocksAt: '2026-12-06T05:54:27.038Z',
        timestamp: '2026-11-30T09:19:50.246Z',
        path: '/admin/withdrawals/6154e543-e412-42db-a9ea-7518f757d4d8/approve'
      }
    };

    const result = extractApiErrorMessage(errorResponse);
    expect(result).toBe('Withdrawals unlock on 2026-12-06T05:54:27.038Z. Wallet transfers remain available.');
  });

  it('extracts string message from error object', () => {
    const errorResponse = {
      status: 400,
      error: {
        message: 'Invalid withdrawal ID'
      }
    };

    expect(extractApiErrorMessage(errorResponse)).toBe('Invalid withdrawal ID');
  });

  it('extracts non-generic error field when message is absent', () => {
    const errorResponse = {
      status: 400,
      error: {
        error: 'Custom failure reason'
      }
    };

    expect(extractApiErrorMessage(errorResponse)).toBe('Custom failure reason');
  });

  it('falls back to 403 default when message is generic Forbidden', () => {
    const errorResponse = {
      status: 403,
      error: {
        statusCode: 403,
        message: 'Forbidden',
        error: 'Forbidden'
      }
    };

    expect(extractApiErrorMessage(errorResponse)).toBe('You do not have permission to perform this action.');
  });

  it('falls back to 404 default when no message is present', () => {
    const errorResponse = {
      status: 404
    };

    expect(extractApiErrorMessage(errorResponse)).toBe('Resource not found.');
  });

  it('falls back to 500 default on server error without body message', () => {
    const errorResponse = {
      status: 500
    };

    expect(extractApiErrorMessage(errorResponse)).toBe('Server error. Please try again later.');
  });

  it('handles string error JSON body', () => {
    const errorResponse = {
      status: 400,
      error: JSON.stringify({
        message: ['Field is required']
      })
    };

    expect(extractApiErrorMessage(errorResponse)).toBe('Field is required');
  });
});
