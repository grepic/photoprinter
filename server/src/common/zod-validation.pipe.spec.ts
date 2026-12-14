import { BadRequestException } from '@nestjs/common';
import { addressSchema } from '@snapprint/shared';
import { ZodPipe } from './zod-validation.pipe';

describe('ZodPipe', () => {
  const pipe = new ZodPipe(addressSchema);
  const valid = {
    recipientName: ' Jana ',
    line1: 'Main 1',
    city: 'Brno',
    zip: '60200',
    country: 'cz',
    phone: '+420 777 000 000',
  };

  it('returns normalised data', () => {
    expect(pipe.transform(valid)).toMatchObject({ recipientName: 'Jana', country: 'CZ', state: '', isDefault: false });
  });

  it('turns schema errors into a 400 with field names', () => {
    try {
      pipe.transform({ ...valid, country: 'Czechia' });
      fail('expected an error');
    } catch (e) {
      expect(e).toBeInstanceOf(BadRequestException);
      expect(JSON.stringify((e as BadRequestException).getResponse())).toContain('country');
    }
  });
});
