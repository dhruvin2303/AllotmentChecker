export type PersonalOutcome =
  | { status: 'allotted'; shares?: number; partial?: boolean }
  | { status: 'not_allotted' | 'rejected' | 'unknown' };

// Accept a single final result field. Payment, bid and mandate messages do
// not establish allotment. Avoid interpreting numbers from an entire statement.
export function readAllotmentField(input: string): PersonalOutcome {
  const line = input.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!]$/, '');
  const result = line.replace(/^(?:allotment status|status)\s*[:=-]?\s*/, '');
  if (/^(?:not allotted|no allotment|no shares allotted|shares not allotted|non[- ]allotment)$/.test(result)) {
    return { status: 'not_allotted' };
  }
  if (/^(?:application )?rejected$/.test(result)) return { status: 'rejected' };
  if (/^partially[- ]allotted$/.test(result)) return { status: 'allotted', partial: true };
  if (result === 'allotted') return { status: 'allotted' };
  const match = /^(?:(?:no\.? of |number of )?(?:equity )?shares allotted|allotted (?:shares|qty|quantity)|(?:qty|quantity) allotted|allotment quantity)\s*[:=]?\s*(\d+(?:,\d{3})*)$/.exec(line)
    ?? /^(\d+(?:,\d{3})*) (?:equity )?shares? (?:have been |were )?allotted(?: to you)?$/.exec(result)
    ?? /^(?:you (?:have been|were) )?allotted (\d+(?:,\d{3})*) (?:equity )?shares?$/.exec(result);
  if (!match) return { status: 'unknown' };
  const shares = Number(match[1].replace(/,/g, ''));
  if (!Number.isSafeInteger(shares)) return { status: 'unknown' };
  return shares === 0 ? { status: 'not_allotted' } : { status: 'allotted', shares };
}
