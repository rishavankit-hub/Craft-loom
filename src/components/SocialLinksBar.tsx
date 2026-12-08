import { ExternalLink, Globe, PlaySquare, Share2 } from 'lucide-react';
import type { SellerSocialLinks } from '../types.ts';
import { SOCIAL_PLATFORM_META, sanitizeSafeHttpUrl, type SocialPlatformKey } from '../utils/safeUrl.ts';

interface SocialLinksBarProps {
  socialLinks?: SellerSocialLinks;
  compact?: boolean;
  className?: string;
}

function PlatformIcon({ platform }: { platform: SocialPlatformKey }) {
  if (platform === 'instagram') {
    return (
      <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (platform === 'facebook') {
    return (
      <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    );
  }
  if (platform === 'youtube') {
    return <PlaySquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (platform === 'pinterest') {
    return <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

export function SocialLinksBar({
  socialLinks,
  compact = false,
  className = '',
}: SocialLinksBarProps) {
  if (!socialLinks) return null;

  const activeEntries = SOCIAL_PLATFORM_META.map((meta) => {
    const safeHref = sanitizeSafeHttpUrl(socialLinks[meta.key]);
    return safeHref ? { ...meta, href: safeHref } : null;
  }).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  if (activeEntries.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {activeEntries.map((entry) => (
        <a
          key={entry.key}
          href={entry.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] whitespace-nowrap ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <span style={{ color: entry.accentColor }}>
            <PlatformIcon platform={entry.key} />
          </span>
          <span>{entry.label}</span>
          <ExternalLink className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
