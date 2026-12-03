import { ApiError } from '../api/auth/auth';

/** Human-readable text for any thrown value. ApiError messages come from the server envelope. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
}
