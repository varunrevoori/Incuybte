import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err) {
    res.status(400).json({
      error: 'Invalid JSON request body',
      code: 'INVALID_JSON',
    });
    return;
  }

  const message =
    process.env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred'
      : err instanceof Error
        ? err.message
        : 'Unknown internal error';

  res.status(500).json({
    error: message,
    code: 'INTERNAL_SERVER_ERROR',
  });
}
