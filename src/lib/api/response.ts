import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE';

const ERROR_STATUS_MAP: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  UNAUTHORIZED: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  CONFLICT: 409,
  RATE_LIMIT_EXCEEDED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
};

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = ERROR_STATUS_MAP[code];
    this.details = details;
  }
}

export function apiSuccess<T>(
  data: T,
  options?: { message?: string; status?: number }
) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...(options?.message ? { message: options.message } : {}),
    },
    { status: options?.status ?? 200 }
  );
}

export function apiError(
  code: ErrorCode,
  message: string,
  details?: unknown,
  status?: number
) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status: status ?? ERROR_STATUS_MAP[code] }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return apiError(error.code, error.message, error.details, error.statusCode);
  }

  if (error instanceof ZodError) {
    return apiError(
      'VALIDATION_ERROR',
      'Invalid request payload',
      error.flatten().fieldErrors,
      400
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') {
      return apiError('NOT_FOUND', 'Requested resource was not found', undefined, 404);
    }
    if (error.code === 'P2002') {
      return apiError(
        'CONFLICT',
        'A record with the same unique value already exists',
        undefined,
        409
      );
    }
  }

  console.error('Unhandled API error:', error);
  return apiError(
    'INTERNAL_ERROR',
    'An unexpected error occurred while processing the request',
    undefined,
    500
  );
}
