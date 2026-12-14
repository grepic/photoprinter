import { BadRequestException, PipeTransform } from '@nestjs/common';
import type { ZodTypeAny, infer as ZodInfer } from 'zod';

/** Validates and normalises a request part with a zod schema; returns 400 with readable messages. */
export class ZodPipe<S extends ZodTypeAny> implements PipeTransform<unknown, ZodInfer<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): ZodInfer<S> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException(
        result.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)),
      );
    }
    return result.data;
  }
}
