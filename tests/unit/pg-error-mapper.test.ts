import { mapPostgresError } from '../../src/errors/pg-error-mapper';

describe('mapPostgresError', () => {
  it('maps a missing owner foreign key to 422', () => {
    const error = mapPostgresError({
      code: '23503',
      constraint: 'work_orders_owner_id_fkey',
    });

    expect(error?.statusCode).toBe(422);
    expect(error?.code).toBe('REFERENCE_NOT_FOUND');
  });

  it('maps a duplicate email to 409', () => {
    const error = mapPostgresError({
      code: '23505',
      constraint: 'users_email_lower_key',
    });

    expect(error?.statusCode).toBe(409);
    expect(error?.code).toBe('CONFLICT');
  });

  it('does not map check violations or unknown constraints', () => {
    expect(
      mapPostgresError({ code: '23514', constraint: 'work_orders_title_not_blank' }),
    ).toBeUndefined();
    expect(mapPostgresError({ code: '23503', constraint: 'some_other_fkey' })).toBeUndefined();
    expect(mapPostgresError(new Error('boom'))).toBeUndefined();
  });
});
