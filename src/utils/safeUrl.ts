import type { SellerSocialLinks } from '../types.ts';

export type SocialPlatformKey = keyof SellerSocialLinks;

export const SOCIAL_PLATFORM_META: {
  key: SocialPlatformKey;
  label: string;
  placeholder: string;
  accentColor: string;
}[] = [
  {
    key: 'instagram',
    label: 'Instagram',
    placeholder: 'https://instagram.com/yourstudio',
    accentColor: '#E11D48',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    placeholder: 'https://facebook.com/yourstudio',
    accentColor: '#2563EB',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    placeholder: 'https://youtube.com/@yourstudio',
    accentColor: '#DC2626',
  },
  {
    key: 'pinterest',
    label: 'Pinterest',
    placeholder: 'https://pinterest.com/yourstudio',
    accentColor: '#BE123C',
  },
  {
    key: 'website',
    label: 'Website',
    placeholder: 'https://yourstudio.com',
    accentColor: '#6D28D9',
  },
];

/**
 * Validates and normalizes an untrusted URL so only http: / https: links are ever stored or rendered.
 * Blocks javascript:, data:, vbscript:, file:, and malformed schemes.
 */
export function sanitizeSafeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed || trimmed.length > 250) return undefined;

  // Reject whitespace inside URLs
  if (/\s/.test(trimmed)) return undefined;

  // Auto-prepend https:// only when no scheme is present and it looks like a domain
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : trimmed.includes('.')
      ? `https://${trimmed}`
      : '';

  if (!candidate) return undefined;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function sanitizeSocialLinks(raw: unknown): SellerSocialLinks {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const cleaned: SellerSocialLinks = {};
  for (const { key } of SOCIAL_PLATFORM_META) {
    const valid = sanitizeSafeHttpUrl(obj[key]);
    if (valid) {
      cleaned[key] = valid;
    }
  }
  return cleaned;
}

export function hasAnySocialLinks(links?: SellerSocialLinks): boolean {
  if (!links) return false;
  return SOCIAL_PLATFORM_META.some(({ key }) => Boolean(sanitizeSafeHttpUrl(links[key])));
}
