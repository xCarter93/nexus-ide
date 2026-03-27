import type { AgentErrorCategory } from '@nexus-ide/shared';

/**
 * Categorize an error into an AgentErrorCategory.
 * Single source of truth for all error detection patterns.
 */
export function categorizeError(error: unknown): AgentErrorCategory {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();

  if (lower.includes('authentication') || lower.includes('401') || lower.includes('unauthorized'))
    return 'AUTH_FAILED';
  if (lower.includes('invalid_api_key') || lower.includes('invalid api key') || lower.includes('incorrect api key'))
    return 'INVALID_API_KEY';
  if (lower.includes('rate_limit') || lower.includes('rate limit') || lower.includes('429') || lower.includes('too many requests'))
    return 'RATE_LIMIT';
  if (lower.includes('overload') || lower.includes('capacity') || lower.includes('503'))
    return 'OVERLOADED';
  if (lower.includes('no conversation found') || lower.includes('session expired') || lower.includes('session not found'))
    return 'SESSION_EXPIRED';
  if (lower.includes('econnrefused') || lower.includes('fetch failed') || lower.includes('network') || lower.includes('enotfound') || lower.includes('etimedout'))
    return 'NETWORK_ERROR';
  if (lower.includes('usage policy') || lower.includes('violat') || lower.includes('content_policy'))
    return 'USAGE_POLICY_VIOLATION';

  return 'UNKNOWN';
}

/** Whether the error category should trigger an auto-retry */
export function isRetryable(category: AgentErrorCategory): boolean {
  return category === 'USAGE_POLICY_VIOLATION' || category === 'RATE_LIMIT' || category === 'OVERLOADED';
}

/** Get the delay in ms for a retry attempt */
export function getRetryDelay(category: AgentErrorCategory, attempt: number): number {
  if (category === 'USAGE_POLICY_VIOLATION') {
    return attempt <= 1 ? 3000 : 6000;
  }
  if (category === 'RATE_LIMIT') {
    return Math.min(3000 * Math.pow(2, attempt), 30000);
  }
  if (category === 'OVERLOADED') {
    return Math.min(5000 * Math.pow(2, attempt), 60000);
  }
  return 0;
}

/** Maximum retry attempts per error category */
export function getMaxRetries(category: AgentErrorCategory): number {
  if (category === 'USAGE_POLICY_VIOLATION') return 2;
  if (category === 'RATE_LIMIT') return 3;
  if (category === 'OVERLOADED') return 2;
  return 0;
}

/** User-facing error message for each category */
export function getErrorMessage(category: AgentErrorCategory, originalMessage?: string): string {
  switch (category) {
    case 'AUTH_FAILED': return 'Authentication failed. Check your API key in Settings.';
    case 'INVALID_API_KEY': return 'Invalid API key. Update your key in Settings.';
    case 'RATE_LIMIT': return 'Rate limit reached. Wait a moment before sending.';
    case 'OVERLOADED': return 'Model is busy. Your message will retry automatically.';
    case 'SESSION_EXPIRED': return 'Session expired. Your next message will start a new session.';
    case 'NETWORK_ERROR': return 'Network error. Check your connection and try again.';
    case 'USAGE_POLICY_VIOLATION': return 'Request flagged. Retrying automatically...';
    case 'UNKNOWN': return originalMessage
      ? `Something went wrong: ${originalMessage}. Try sending your message again.`
      : 'Something went wrong. Try sending your message again.';
  }
}
