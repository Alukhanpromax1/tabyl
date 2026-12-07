export type BackendErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'wrong_credentials'
  | 'exists'
  | 'invalid_state'
  | 'storage_full'
  | 'network';

export class BackendError extends Error {
  constructor(public code: BackendErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'BackendError';
  }
}

export const isBackendError = (e: unknown, code?: BackendErrorCode): e is BackendError =>
  e instanceof BackendError && (!code || e.code === code);
