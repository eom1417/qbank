import type { ShareSecretResponse } from '../../../contracts/sharing.js';

/** A new link for people as a full address, or null for an agent's key. */
export const secretLink = (created: ShareSecretResponse, origin: string): string | null =>
  created.link === null ? null : `${origin}${created.link}`;

/** How an outside program uses its key: the batch call, or an MCP client's address. */
export const agentUsage = (origin: string, secret: string) => ({
  curl: `curl -X POST ${origin}/api/channel/v1/batches -H "Authorization: Bearer ${secret}"`,
  mcp: `${origin}/api/channel/v1/mcp`,
});
