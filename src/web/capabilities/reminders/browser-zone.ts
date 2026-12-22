/** The browser's own zone, offered when the goal has none of its own yet (M51). */
export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
