import { Button } from '../../../design-system/components/xr/core/Button.js';
import { RotateCcw } from '../../../design-system/components/xr/core/icons.js';
import { TextField } from '../../../design-system/components/xr/core/Inputs.js';
import { useL } from '../../l10n.js';
import { DEFAULT_SHARES, type Shares } from '../../sim/pool.js';

export const sharesTotal = (s: Shares) => s.fresh + s.incorrect + s.review;

/** Smart Mix: how much of the session is new, incorrect and review (DEC-10). */
export function MixShares({ shares, onShares }: { shares: Shares; onShares(next: Shares): void }) {
  const l = useL();
  const total = sharesTotal(shares);
  const parts: [keyof Shares, string][] = [
    ['fresh', l('New, %', 'جديدة، %')],
    ['incorrect', l('Incorrect, %', 'خاطئة، %')],
    ['review', l('Review, %', 'مراجعة، %')],
  ];
  const problem = l(
    `The shares add up to ${total}%. Make them 100%.`,
    `مجموع النسب ${total}%. اجعله 100%.`,
  );
  return (
    <>
      <div className="proto-filter-row">
        {parts.map(([key, label]) => (
          <TextField
            key={key}
            type="number"
            label={label}
            value={String(shares[key])}
            onChange={(v) =>
              onShares({ ...shares, [key]: Math.max(0, Math.round(Number(v) || 0)) })
            }
          />
        ))}
      </div>
      {total !== 100 && (
        <p className="x-field-error" role="alert">
          {problem}
        </p>
      )}
      <p className="proto-hint">
        {l(
          'When a part has too few questions, the others fill its places.',
          'إذا قلّت أسئلة جزء، تملأ الأجزاء الأخرى مكانه.',
        )}
      </p>
      <Button
        size="compact"
        variant="quiet"
        icon={RotateCcw}
        onClick={() => onShares(DEFAULT_SHARES)}
      >
        {l('Reset to 50 / 30 / 20', 'أعد إلى 50 / 30 / 20')}
      </Button>
    </>
  );
}
