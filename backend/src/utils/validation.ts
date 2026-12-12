import { BadRequestError } from '../errors/AppError';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestError(`${fieldName} is required`, 'VALIDATION_ERROR');
  }
  return value.trim();
}

export function validateEmail(value: unknown): string {
  const email = requireNonEmptyString(value, 'Email').toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new BadRequestError('Please provide a valid email address', 'INVALID_EMAIL');
  }
  return email;
}

export function validatePassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < 6) {
    throw new BadRequestError(
      'Password must be at least 6 characters long',
      'INVALID_PASSWORD'
    );
  }
  return value;
}

export function requirePositiveWholeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 1) {
    throw new BadRequestError(
      `${fieldName} must be a whole number of at least 1`,
      'INVALID_WHOLE_NUMBER'
    );
  }
  return value;
}

export function requireNonNegativeWholeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    throw new BadRequestError(
      `${fieldName} must be a whole number of at least 0`,
      'INVALID_WHOLE_NUMBER'
    );
  }
  return value;
}

export function requireNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number`, 'INVALID_NUMBER');
  }
  return Number(value.toFixed(2));
}

export function validateIsoDateTime(value: unknown, fieldName: string): string {
  const raw = requireNonEmptyString(value, fieldName);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`${fieldName} must be a valid ISO date-time`, 'INVALID_DATE');
  }
  return parsed.toISOString();
}
