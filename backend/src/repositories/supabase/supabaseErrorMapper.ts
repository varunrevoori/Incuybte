import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/AppError';

export interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
}

const RPC_PREFIX_MAP: Array<{
  prefix: string;
  createError: (detail: string) => AppError;
}> = [
  {
    prefix: 'INVALID_TICKET_COUNT',
    createError: (msg) => new BadRequestError(msg, 'INVALID_TICKET_COUNT'),
  },
  {
    prefix: 'INVALID_SEAT_COUNT',
    createError: (msg) => new BadRequestError(msg, 'INVALID_SEAT_COUNT'),
  },
  {
    prefix: 'EVENT_NOT_FOUND',
    createError: (msg) => new NotFoundError(msg, 'EVENT_NOT_FOUND'),
  },
  {
    prefix: 'BOOKING_NOT_FOUND',
    createError: (msg) => new NotFoundError(msg, 'BOOKING_NOT_FOUND'),
  },
  {
    prefix: 'EVENT_ALREADY_STARTED',
    createError: (msg) => new BadRequestError(msg, 'EVENT_ALREADY_STARTED'),
  },
  {
    prefix: 'INSUFFICIENT_SEATS',
    createError: (msg) => new BadRequestError(msg, 'INSUFFICIENT_SEATS'),
  },
  {
    prefix: 'FORBIDDEN_CANCELLATION',
    createError: (msg) => new ForbiddenError(msg, 'FORBIDDEN_CANCELLATION'),
  },
  {
    prefix: 'ALREADY_CANCELLED',
    createError: (msg) => new ConflictError(msg, 'ALREADY_CANCELLED'),
  },
];

export function mapSupabaseRpcError(error: SupabaseErrorLike): Error {
  const rawMessage = error.message ?? 'Database RPC error';

  for (const entry of RPC_PREFIX_MAP) {
    if (rawMessage.includes(entry.prefix)) {
      const cleaned = rawMessage.replace(`${entry.prefix}:`, '').trim();
      return entry.createError(cleaned || rawMessage);
    }
  }

  return new Error(rawMessage);
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
