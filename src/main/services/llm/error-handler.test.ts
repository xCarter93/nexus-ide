import { describe, it, expect } from 'vitest';

describe('categorizeError', () => {
  it.todo('returns AUTH_FAILED for 401/unauthorized errors');
  it.todo('returns INVALID_API_KEY for invalid key errors');
  it.todo('returns RATE_LIMIT for 429/rate limit errors');
  it.todo('returns OVERLOADED for 503/capacity errors');
  it.todo('returns NETWORK_ERROR for connection refused/timeout errors');
  it.todo('returns USAGE_POLICY_VIOLATION for policy violation errors');
  it.todo('returns SESSION_EXPIRED for session not found errors');
  it.todo('returns UNKNOWN for unrecognized errors');
});

describe('isRetryable', () => {
  it.todo('returns true for USAGE_POLICY_VIOLATION');
  it.todo('returns true for RATE_LIMIT');
  it.todo('returns true for OVERLOADED');
  it.todo('returns false for AUTH_FAILED');
  it.todo('returns false for UNKNOWN');
});

describe('getRetryDelay', () => {
  it.todo('returns 3000ms for first USAGE_POLICY_VIOLATION attempt');
  it.todo('returns 6000ms for second USAGE_POLICY_VIOLATION attempt');
  it.todo('applies exponential backoff for RATE_LIMIT');
  it.todo('caps OVERLOADED delay at 60000ms');
});
