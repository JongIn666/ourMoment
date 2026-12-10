export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

const invalidTokens = new Set<string>();
const listeners = new Set<(token: string) => void>();

export function isUnauthorizedError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 401;
}

export function isSessionInvalidated(token: string) {
  return invalidTokens.has(token);
}

export function invalidateSession(token: string) {
  if (invalidTokens.has(token)) return;
  invalidTokens.add(token);
  for (const listener of listeners) listener(token);
}

export function subscribeToInvalidSession(listener: (token: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
