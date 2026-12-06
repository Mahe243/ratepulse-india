export async function computeContentHash(
  title: string,
  canonicalUrl: string,
  institutionId: string | null,
): Promise<string> {
  const normalized = `${title.trim().toLowerCase()}::${canonicalUrl.trim().toLowerCase()}::${institutionId ?? 'none'}`;
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function slugifyAnnouncement(title: string, hashPrefix: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${base || 'rate-update'}-${hashPrefix.slice(0, 8)}`;
}
