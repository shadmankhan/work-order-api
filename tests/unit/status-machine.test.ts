import { WORK_ORDER_STATUSES } from '../../src/db/types';
import { allowedTransitions, canTransition } from '../../src/modules/work-orders/status-machine';

const ALLOWED: Record<(typeof WORK_ORDER_STATUSES)[number], readonly string[]> = {
  OPEN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ON_HOLD: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

describe('status machine', () => {
  it.each(WORK_ORDER_STATUSES)('allows only the defined exits from %s', (from) => {
    expect(allowedTransitions(from)).toEqual(ALLOWED[from]);

    for (const to of WORK_ORDER_STATUSES) {
      expect(canTransition(from, to)).toBe(ALLOWED[from].includes(to));
    }
  });

  it('treats terminal states as having no exits', () => {
    expect(allowedTransitions('COMPLETED')).toEqual([]);
    expect(allowedTransitions('CANCELLED')).toEqual([]);
  });
});
