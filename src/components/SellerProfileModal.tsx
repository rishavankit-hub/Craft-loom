import { BadgeCheck, MapPin, Palette, Star, X } from 'lucide-react';
import { useEffect } from 'react';
import { getCategoryLabel } from '../data/categories.ts';
import type { Product } from '../types.ts';
import { formatInr } from '../utils/formatters.ts';
import { hasAnySocialLinks } from '../utils/safeUrl.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { SocialLinksBar } from './SocialLinksBar.tsx';

interface SellerProfileModalProps {
  storefrontName: string | null;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onRequestCustomArt: (storefrontName: string, sellerName: string) => void;
}

export function SellerProfileModal({
  storefrontName,
  products,
  onClose,
  onSelectProduct,
  onRequestCustomArt,
}: SellerProfileModalProps) {
  useEffect(() => {
    if (!storefrontName) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [storefrontName, onClose]);

  if (!storefrontName) return null;

  const sellerProducts = products.filter((p) => p.storefrontName === storefrontName);
  const primary = sellerProducts[0];
  if (!primary) return null;

  const avgRating =
    sellerProducts.reduce((sum, p) => sum + (p.rating ?? 4.9), 0) / sellerProducts.length;
  const totalReviews = sellerProducts.reduce((sum, p) => sum + (p.reviewCount ?? 0), 0);
  const mergedSocials = sellerProducts.reduce(
    (acc, p) => ({ ...acc, ...(p.socialLinks ?? {}) }),
    {},
  );
  const hasLinks = hasAnySocialLinks(mergedSocials);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close seller profile"
          className="absolute top-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Seller Header */}
        <div className="prism-hero-surface border-b border-[var(--border-subtle)] p-6 sm:p-8">
          <p className="text-xs font-semibold text-[var(--accent-text)]">Creator Profile</p>
          <div className="mt-2 flex flex-wrap items-center gap-2.5 pr-10">
            <h2
              id="seller-profile-title"
              className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl"
            >
              {primary.storefrontName}
            </h2>
            {primary.verifiedCreator !== false && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--verified-text)]">
                <BadgeCheck className="h-4 w-4 text-[var(--verified)]" aria-hidden="true" />
                Verified Creator
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
            <span>
              Artist: <strong className="text-[var(--text-primary)]">{primary.sellerName}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              {primary.village}
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--star-text)] tabular-nums">
              <Star
                className="h-3.5 w-3.5 fill-[var(--star-fill)] text-[var(--star-fill)]"
                aria-hidden="true"
              />
              {avgRating.toFixed(1)} ({totalReviews} reviews)
            </span>
          </div>

          {/* Seller Social Media & Website Links */}
          <div className="mt-5">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Connect with {primary.storefrontName}
            </p>
            {hasLinks ? (
              <SocialLinksBar socialLinks={mergedSocials} className="mt-2" />
            ) : (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                No social media links added yet. Sellers can add optional links anytime in Seller
                Hub.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestCustomArt(primary.storefrontName, primary.sellerName);
              }}
              className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--pop)] px-5 py-2.5 text-xs font-semibold text-[var(--pop-ink)] hover:bg-[var(--pop-hover)]"
            >
              <Palette className="h-4 w-4" aria-hidden="true" />
              Request Custom Art from {primary.sellerName}
            </button>
          </div>
        </div>

        {/* Creator's Listings */}
        <div className="p-6 sm:p-8">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Available Handmade Works
            </h3>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {sellerProducts.length} {sellerProducts.length === 1 ? 'listing' : 'listings'}
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {sellerProducts.map((item) => {
              const isPiece = item.pricingUnit === 'per_piece';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectProduct(item);
                  }}
                  className="soothing-card flex items-center gap-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left"
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg">
                    <ProductVisual
                      artwork={item.artwork}
                      imageUrl={item.imageUrl}
                      title={item.title}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-[var(--accent-text)]">
                      {getCategoryLabel(item.category)}
                    </p>
                    <p className="mt-0.5 truncate font-display text-sm font-bold text-[var(--text-primary)]">
                      {item.title}
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatInr(item.pricePerKg)}/{isPiece ? 'pc' : 'kg'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
