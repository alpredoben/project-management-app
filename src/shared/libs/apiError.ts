export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly data: unknown;

  constructor(
    message: string,
    status = 500,
    code = 'API_ERROR',
    data?: unknown,
  ) {
    super(message);
    this.name = 'AppApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}