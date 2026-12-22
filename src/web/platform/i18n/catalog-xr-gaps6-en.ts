/**
 * Approved features restored into the new experience (parity): account name and study defaults,
 * a local install's devices, backups and health, the support report, ended imports on Home,
 * today's due questions, insights extras and a Smart Mix's real composition.
 */
export const xrGaps6En = {
  'xr.gaps6.google': 'You sign in with Google, so there is no password to change here.',
  'local.devices.lanOff.link':
    'Your phone cannot open this computer’s own address. Start QBank with npm run qbank -- --lan, then open the link shown here on your phone (same Wi-Fi only).',
  'xr.gaps6.backup.meta': '{reason} · {questions} questions · {size} MB',
  'xr.gaps6.backup.counts':
    '{label}: {banks} banks · {questions} questions · {sessions} sessions · {pictures} pictures',
  'xr.gaps6.backup.copied': 'Last copied: {when}',
  'xr.gaps6.import.failed': 'Could not be imported',
  'xr.gaps6.import.partial': 'Imported only in part',
  'xr.gaps6.due.title': 'Due today',
  'xr.gaps6.due.start': 'Review {n} due',
  'xr.gaps6.due.why': '{streak} right in a row · next look after {days} days',
  'xr.gaps6.due.none': 'Nothing is due today. Instead: {new} never answered, {weak} weak.',
  'xr.gaps6.fault':
    '{n} wrong answers were reported as a problem with the question. These may be the question, not you.',
  'xr.gaps6.quality.file': 'Book',
  'xr.gaps6.trend.small': '{n} of these weeks have few answers: read them lightly.',
  'xr.gaps6.mix': 'This Smart Mix held {new} new, {weak} weak or wrong and {due} due questions.',
} as const;
