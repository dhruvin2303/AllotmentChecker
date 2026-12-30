import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAllotmentField } from '../src/utils/allotment.ts';

test('reads final registrar status and quantity fields', () => {
  assert.deepEqual(readAllotmentField('Shares allotted: 56'), { status: 'allotted', shares: 56 });
  assert.deepEqual(readAllotmentField('Allotted Qty\n1,600'), { status: 'allotted', shares: 1600 });
  assert.deepEqual(readAllotmentField('Allotment status: Not allotted'), { status: 'not_allotted' });
  assert.deepEqual(readAllotmentField('No. of shares allotted: 0'), { status: 'not_allotted' });
  assert.deepEqual(readAllotmentField('Application rejected'), { status: 'rejected' });
});

test('payment and ambiguous messages never imply an outcome', () => {
  for (const line of ['Mandate successful','₹14,840 blocked', 'Bid quantity: 56',
    'Application received', 'No record found', 'Pending', 'Unblocked', 'Debited INR 100',
    '56', 'Shares allotted', 'Shares allotted -10', 'Shares allotted: 0 pending', 'Not allotted / allotted', 'Allotted\nNot allotted']) {
    assert.equal(readAllotmentField(line).status, 'unknown', line);
  }
});

test('recognizes Angel One IPO Orders labels without assuming a share count', () => {
  assert.deepEqual(readAllotmentField('Partially-Allotted'), { status: 'allotted', partial: true });
  assert.deepEqual(readAllotmentField('Allotted'), { status: 'allotted' });
  assert.deepEqual(readAllotmentField('No Allotment'), { status: 'not_allotted' });
});
