import { encode } from 'uqr';
import './qr.css';

/** Light modules around the code, so a camera finds its edges on any background. */
const QUIET_ZONE = 4;

/** A QR code for `value` as one SVG path of its dark modules, and the square's full side. */
function qrPath(value: string): { path: string; total: number } {
  const { data, size } = encode(value, { ecc: 'M', border: 0 });
  const path = data
    .flatMap((row, y) =>
      row.flatMap((dark, x) => (dark ? [`M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`] : [])),
    )
    .join('');
  return { path, total: size + QUIET_ZONE * 2 };
}

/**
 * A QR code for `value`: dark modules on a light square in every theme, which is how phone
 * cameras read it. `label` names it for screen readers; the same text is always shown beside it.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { path, total } = qrPath(value);
  return (
    <svg className="x-qr" viewBox={`0 0 ${total} ${total}`} role="img" aria-label={label}>
      <rect className="x-qr-light" width={total} height={total} />
      <path className="x-qr-dark" d={path} />
    </svg>
  );
}
