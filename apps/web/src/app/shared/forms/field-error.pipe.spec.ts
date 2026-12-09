import { describe, it, expect } from 'vitest';
import { FormControl, Validators } from '@angular/forms';
import { MAX_BOOKING } from '../../features/admin/customers/balance-dialog.component';
import { firstFieldError } from './field-error.pipe';

describe('firstFieldError', () => {
  it('names the upper limit of a number instead of calling the input invalid', () => {
    const amount = new FormControl(MAX_BOOKING + 1, [Validators.min(0.01), Validators.max(MAX_BOOKING)]);
    expect(firstFieldError(amount)).toEqual({ key: 'validation.max', params: { max: MAX_BOOKING } });
  });

  it('accepts a booking of exactly the limit', () => {
    const amount = new FormControl(MAX_BOOKING, [Validators.min(0.01), Validators.max(MAX_BOOKING)]);
    expect(firstFieldError(amount)).toBeNull();
  });

  it('keeps the existing messages for length and a missing value', () => {
    expect(firstFieldError(new FormControl('', Validators.required))).toEqual({ key: 'validation.required' });
    expect(firstFieldError(new FormControl('abcdef', Validators.maxLength(3)))).toEqual({
      key: 'validation.maxLength',
      params: { count: 3 },
    });
  });
});
