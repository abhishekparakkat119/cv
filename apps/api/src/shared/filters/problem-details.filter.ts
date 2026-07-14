import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { DomainError } from '@parakkat/domain';

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<{ url?: string; headers?: Record<string, string> }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = 'Internal Server Error';
    let detail = 'Unexpected error';
    let type = 'https://parakkat.os/errors/internal';

    if (exception instanceof DomainError) {
      status = this.mapDomain(exception.code);
      title = exception.code;
      detail = exception.message;
      type = `https://parakkat.os/errors/${exception.code.toLowerCase()}`;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      title = exception.name;
      detail =
        typeof body === 'string'
          ? body
          : Array.isArray((body as { message?: unknown }).message)
            ? ((body as { message: string[] }).message).join(', ')
            : String((body as { message?: string }).message ?? exception.message);
      type = `https://parakkat.os/errors/http-${status}`;
    } else if (exception instanceof Error) {
      detail = exception.message;
    }

    response.status(status).json({
      type,
      title,
      status,
      detail,
      instance: request.url,
      requestId: request.headers?.['x-request-id'],
    });
  }

  private mapDomain(code: string): number {
    switch (code) {
      case 'UNAUTHORIZED':
        return HttpStatus.UNAUTHORIZED;
      case 'FORBIDDEN':
        return HttpStatus.FORBIDDEN;
      case 'NOT_FOUND':
        return HttpStatus.NOT_FOUND;
      case 'CONFLICT':
        return HttpStatus.CONFLICT;
      case 'VALIDATION':
        return HttpStatus.UNPROCESSABLE_ENTITY;
      default:
        return HttpStatus.BAD_REQUEST;
    }
  }
}
