// M44 (DEC-52): a reminder is posted to the address the browser's push service gave it. Only the
// browsers' own push services are accepted, so a subscription can never make this server call
// anything else (no request forgery to inner addresses).

const SERVICES = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
  'notify.windows.com',
];

/** Whether an endpoint is https on a known push service (or one of its subdomains). */
export function isPushService(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return SERVICES.some((service) => host === service || host.endsWith(`.${service}`));
}
