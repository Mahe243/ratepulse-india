export interface RawFeedItem {
  title: string;
  link: string;
  pubDate: string;
  description: string;
}

function stripCdataAndTags(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = regex.exec(block);
  return match?.[1] ? stripCdataAndTags(match[1]) : '';
}

function extractAtomLink(block: string): string {
  const hrefMatch = /<link[^>]+href=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  if (hrefMatch?.[1]) return hrefMatch[1].trim();
  return extractTag(block, 'link');
}

/**
 * Lightweight RSS 2.0 and Atom parser safe for Cloudflare Workers (no DOM/Node dependencies).
 */
export function parseRssOrAtom(xml: string): RawFeedItem[] {
  const items: RawFeedItem[] = [];
  const rssMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (const block of rssMatches) {
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const pubDate = extractTag(block, 'pubDate') || extractTag(block, 'dc:date');
    const description = extractTag(block, 'description') || extractTag(block, 'content:encoded');
    if (title && link) {
      items.push({ title, link, pubDate, description });
    }
  }

  if (items.length > 0) return items;

  const atomMatches = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  for (const block of atomMatches) {
    const title = extractTag(block, 'title');
    const link = extractAtomLink(block);
    const pubDate = extractTag(block, 'updated') || extractTag(block, 'published');
    const description = extractTag(block, 'summary') || extractTag(block, 'content');
    if (title && link) {
      items.push({ title, link, pubDate, description });
    }
  }

  return items;
}

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'ref',
]);

export function canonicalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    for (const key of [...parsed.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return rawUrl.trim();
  }
}

export function normalizeDateToISO(rawDate: string): string {
  if (!rawDate) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}
