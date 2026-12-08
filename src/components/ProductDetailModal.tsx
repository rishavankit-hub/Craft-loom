import {
  BadgeCheck,
  Check,
  Gavel,
  Heart,
  Loader2,
  Minus,
  Palette,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { getCategoryLabel } from '../data/categories.ts';
import {
  calculatePackUnitPrice,
  calculatePayoutBreakdown,
  CAPACITY_TIER_LABELS,
  PACK_OPTIONS,
} from '../data/seedCatalog.ts';
import type { AiBidCoachResponse, BidOffer, Product } from '../types.ts';
import {
  formatDateShort,
  formatInr,
  formatInrExact,
  formatPackWeight,
} from '../utils/formatters.ts';
import { hasAnySocialLinks } from '../utils/safeUrl.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { SocialLinksBar } from './SocialLinksBar.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  isSaved: boolean;
  onToggleSave: (productId: string) => void;
  onClose: () => void;
  onAddToBag: (product: Product, packGrams: number, quantity: number) => void;
  onProductUpdated: (product: Product) => void;
  onCheckoutAcceptedBid: (product: Product, bid: BidOffer) => void;
  onOpenSellerProfile?: (storefrontName: string) => void;
  onRequestCustomArt?: (storefrontName: string, sellerName: string, productId: string) => void;
}

export function ProductDetailModal({
  product,
  isSaved,
  onToggleSave,
  onClose,
  onAddToBag,
  onProductUpdated,
  onCheckoutAcceptedBid,
  onOpenSellerProfile,
  onRequestCustomArt,
}: ProductDetailModalProps) {
  const [selectedGrams, setSelectedGrams] = useState<number>(250);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState<'buy' | 'bid'>('buy');

  // Bid form state
  const [bidderName, setBidderName] = useState('');
  const [bidderContact, setBidderContact] = useState('');
  const [offeredUnitPrice, setOfferedUnitPrice] = useState('');
  const [bidNote, setBidNote] = useState('');
  const [bidSubmitting, setBidSubmitting] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);
  const [bidSuccessMsg, setBidSuccessMsg] = useState<string | null>(null);
  const [aiCoaching, setAiCoaching] = useState(false);
  const [aiCoachTip, setAiCoachTip] = useState<string | null>(null);

  const isPiece = product?.pricingUnit === 'per_piece';

  useEffect(() => {
    if (!product) return;
    const defaultGrams = product.pricingUnit === 'per_piece' ? 0 : 250;
    setSelectedGrams(defaultGrams);
    setQuantity(1);
    setAddedFeedback(false);
    setActiveTab('buy');
    setBidError(null);
    setBidSuccessMsg(null);
    setAiCoachTip(null);
    const defaultMinUnit = calculatePackUnitPrice(
      product.minBidPrice || Math.round(product.pricePerKg * 0.8),
      defaultGrams,
      product.pricingUnit,
    );
    const defaultAskUnit = calculatePackUnitPrice(
      product.pricePerKg,
      defaultGrams,
      product.pricingUnit,
    );
    const suggested = Math.max(
      defaultMinUnit,
      Math.round((defaultMinUnit + defaultAskUnit) / 2),
    );
    setOfferedUnitPrice(String(suggested));
  }, [product?.id]);

  // Keep suggested bid aligned when pack size changes
  useEffect(() => {
    if (!product) return;
    const grams = product.pricingUnit === 'per_piece' ? 0 : selectedGrams;
    const minUnit = calculatePackUnitPrice(
      product.minBidPrice || Math.round(product.pricePerKg * 0.8),
      grams,
      product.pricingUnit,
    );
    const askUnit = calculatePackUnitPrice(product.pricePerKg, grams, product.pricingUnit);
    const suggested = Math.max(minUnit, Math.round((minUnit + askUnit) / 2));
    setOfferedUnitPrice(String(suggested));
  }, [selectedGrams, product?.id]);

  if (!product) return null;

  const effectiveGrams = isPiece ? 0 : selectedGrams;
  const unitPrice = calculatePackUnitPrice(
    product.pricePerKg,
    effectiveGrams,
    product.pricingUnit,
  );
  const minBidUnitPrice = calculatePackUnitPrice(
    product.minBidPrice || Math.round(product.pricePerKg * 0.8),
    effectiveGrams,
    product.pricingUnit,
  );
  const lineTotal = unitPrice * quantity;
  const totalRequestedUnits = isPiece ? quantity : (effectiveGrams * quantity) / 1000;
  const exceedsStock = totalRequestedUnits > product.stockKg + 0.001;

  const { farmerShareAmount, dropshipMarginAmount, hubOpsAmount } = calculatePayoutBreakdown(
    product,
    lineTotal,
  );
  const farmerPct = Math.round((farmerShareAmount / Math.max(1, lineTotal)) * 100);
  const dropshipPct = Math.round((dropshipMarginAmount / Math.max(1, lineTotal)) * 100);
  const opsPct = Math.max(0, 100 - farmerPct - dropshipPct);

  const bids = product.bids ?? [];
  const activeBidCount = bids.filter(
    (b) => b.status === 'pending' || b.status === 'accepted',
  ).length;

  const handleAdd = () => {
    if (exceedsStock) return;
    onAddToBag(product, effectiveGrams, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => {
      setAddedFeedback(false);
      onClose();
    }, 550);
  };

  const handleSubmitBid = async (e: FormEvent) => {
    e.preventDefault();
    setBidError(null);
    setBidSuccessMsg(null);

    const parsedOffer = Number(offeredUnitPrice);
    if (!Number.isFinite(parsedOffer) || parsedOffer < minBidUnitPrice) {
      setBidError(
        `Offer must be at least ${formatInr(minBidUnitPrice)} per ${
          isPiece ? 'piece' : formatPackWeight(effectiveGrams)
        }.`,
      );
      return;
    }

    setBidSubmitting(true);
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}/bids`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bidderName,
          bidderContact,
          packGrams: effectiveGrams,
          quantity,
          offeredUnitPrice: parsedOffer,
          note: bidNote,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit your offer.');
      }

      onProductUpdated(data.product as Product);
      setBidNote('');
      setBidSuccessMsg(
        `Offer of ${formatInr(parsedOffer)} sent to ${product.storefrontName}. Review or accept it anytime in the Bids & Inventory tab.`,
      );
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Unable to submit bid right now.');
    } finally {
      setBidSubmitting(false);
    }
  };

  const categoryText = getCategoryLabel(product.category);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-2xl">
        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSave(product.id)}
            aria-label={isSaved ? 'Remove from saved drops' : 'Save this drop'}
            aria-pressed={isSaved}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
              isSaved
                ? 'border-[var(--pop)] bg-[var(--pop)] text-[var(--pop-ink)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--pop)]'
            }`}
          >
            <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={async () => {
              const url = `${window.location.origin}${window.location.pathname}?item=${encodeURIComponent(product.id)}`;
              try {
                await navigator.clipboard.writeText(url);
              } catch {
                // Ignore clipboard denial
              }
              setCopiedLink(true);
              window.setTimeout(() => setCopiedLink(false), 1500);
            }}
            aria-label="Copy shareable link"
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4 text-[var(--positive)]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span className="hidden sm:inline">Share</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid lg:grid-cols-12">
          {/* Left Column: Visual, Details & Live Offers Ledger */}
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-6 lg:border-r lg:border-b-0">
            <ProductVisual
              artwork={product.artwork}
              imageUrl={product.imageUrl}
              title={product.title}
              batchCode={product.batchCode}
              fulfillmentLabel={
                product.fulfillmentType === 'dropship'
                  ? 'Dropship Direct'
                  : isPiece
                    ? 'Handmade Craft'
                    : 'Direct Harvest'
              }
              className="aspect-4/3 w-full rounded-xl"
            />

            <div className="mt-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {isPiece ? 'About This Handmade Item' : 'About This Dried Pack'}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {product.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-4 text-xs">
                <div>
                  <p className="text-[var(--text-muted)]">
                    {isPiece ? 'Sold As' : 'Dry Weight Yield'}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                    {isPiece ? 'Single Piece' : `${product.dryingYieldPct}% dry weight`}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">
                    {isPiece ? 'Art Style' : 'Moisture Level'}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                    {isPiece ? product.formFactor : `${product.moistureSpecPct}% max`}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Seller Type</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                    {CAPACITY_TIER_LABELS[product.capacityTier]}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Listed On</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                    {formatDateShort(product.harvestDate)}
                  </p>
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-4 text-xs">
                <p className="text-[var(--text-muted)]">
                  {isPiece
                    ? `Craft material benchmark: ${formatInrExact(product.freshBenchmarkPerKg)} · Ideal for ${product.buyerUses.join(', ')}`
                    : `Fresh benchmark: ${formatInrExact(product.freshBenchmarkPerKg)}/kg · Recommended for ${product.buyerUses.join(', ')}`}
                </p>
              </div>

              {/* Live Bid History */}
              {bids.length > 0 && (
                <div className="border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                      Live Customer Bids ({bids.length})
                    </h4>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      Min {formatInr(product.minBidPrice)}/{isPiece ? 'pc' : 'kg'}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {bids.slice(0, 5).map((bid) => (
                      <div
                        key={bid.id}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-[var(--text-primary)]">
                              {bid.bidderName}{' '}
                              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                ({bid.bidderContactMasked})
                              </span>
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                              {formatPackWeight(bid.packGrams)} × {bid.quantity} ·{' '}
                              <strong className="text-[var(--text-primary)]">
                                {formatInr(bid.offeredUnitPrice)}
                              </strong>{' '}
                              each (Total {formatInr(bid.offeredUnitPrice * bid.quantity)})
                            </p>
                          </div>
                          <span
                            className={`font-mono text-[11px] font-semibold uppercase ${
                              bid.status === 'accepted'
                                ? 'text-[var(--positive)]'
                                : bid.status === 'pending'
                                  ? 'text-[var(--accent-text)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {bid.status}
                          </span>
                        </div>
                        {bid.note && (
                          <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                            &ldquo;{bid.note}&rdquo;
                          </p>
                        )}
                        {bid.status === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => onCheckoutAcceptedBid(product, bid)}
                            className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--positive)] px-3 py-2 text-xs font-semibold text-[var(--positive-ink)] transition-opacity hover:opacity-90"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                            Checkout Accepted Bid ·{' '}
                            {formatInr(bid.offeredUnitPrice * bid.quantity)}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Contiguous Buy / Bid Module */}
          <div className="flex flex-col justify-between p-6 lg:col-span-6 lg:p-8">
            <div>
              <p className="text-xs text-[var(--text-muted)]">
                {categoryText} · {product.formFactor} ·{' '}
                {product.fulfillmentType === 'dropship' ? 'Dropship Direct' : 'Direct Seller'}
              </p>
              <h2
                id="pdp-title"
                className="mt-2 pr-8 font-display text-2xl font-bold text-[var(--text-primary)]"
              >
                {product.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text-secondary)]">
                <span>
                  Listed by{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">
                    {product.sellerName}
                  </strong>{' '}
                  (
                  {onOpenSellerProfile ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSellerProfile(product.storefrontName);
                      }}
                      className="font-semibold text-[var(--accent-text)] underline decoration-[var(--border-strong)] underline-offset-4 hover:decoration-[var(--accent)]"
                    >
                      {product.storefrontName}
                    </button>
                  ) : (
                    product.storefrontName
                  )}
                  )
                </span>
                {product.verifiedCreator !== false && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--verified-text)]">
                    <BadgeCheck
                      className="h-4 w-4 shrink-0 text-[var(--verified)]"
                      aria-hidden="true"
                    />
                    Verified Creator
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((starIndex) => {
                    const filled = starIndex <= Math.round(product.rating ?? 4.9);
                    return (
                      <Star
                        key={starIndex}
                        className={`h-3.5 w-3.5 ${
                          filled
                            ? 'fill-[var(--star-fill)] text-[var(--star-fill)]'
                            : 'text-[var(--border-strong)]'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono font-semibold text-[var(--star-text)] tabular-nums">
                  {(product.rating ?? 4.9).toFixed(1)}
                </span>
                <span className="text-[var(--text-muted)] tabular-nums">
                  {(product.reviewCount ?? 0) > 0
                    ? `(${product.reviewCount} verified buyer reviews)`
                    : '(New creator listing)'}
                </span>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--positive)]">
                <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {product.dispatchWindow}
                  {product.fulfillmentType === 'dropship' && product.supplierHubName
                    ? ` · Source Hub: ${product.supplierHubName}`
                    : ''}
                </span>
              </p>

              {/* Seller Social Media & Website Links */}
              {hasAnySocialLinks(product.socialLinks) && (
                <div className="mt-3">
                  <SocialLinksBar socialLinks={product.socialLinks} compact />
                </div>
              )}

              {onRequestCustomArt && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestCustomArt(product.storefrontName, product.sellerName, product.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--pop)] hover:text-[var(--pop-text)]"
                  >
                    <Palette className="h-3.5 w-3.5 text-[var(--pop-text)]" aria-hidden="true" />
                    Request Custom Art from {product.sellerName}
                  </button>
                </div>
              )}

              <div className="mt-5 flex items-baseline justify-between border-y border-[var(--border-subtle)] py-4">
                <div>
                  <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                    {formatInr(unitPrice)}
                    <span className="ml-1.5 font-sans text-xs font-normal text-[var(--text-muted)]">
                      {isPiece ? '/ piece' : `/ ${formatPackWeight(effectiveGrams)}`}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                    {isPiece
                      ? `Asking price ${formatInr(product.pricePerKg)}/pc · ${product.stockKg} pcs ready`
                      : `Base rate ${formatInr(product.pricePerKg)}/kg · ${product.stockKg} kg available`}
                  </p>
                </div>
                <p className="font-mono text-xs font-medium text-[var(--positive)]">
                  {(isPiece ? product.stockKg >= 1 : product.stockKg >= 0.25)
                    ? 'In Stock · Ready'
                    : 'Sold Out'}
                </p>
              </div>

              {/* Mode Switch: Buy Now vs Make a Bid */}
              {product.allowBids && (
                <div
                  role="tablist"
                  aria-label="Purchase or bid mode"
                  className="mt-5 grid grid-cols-2 rounded-lg bg-[var(--bg-subtle)] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'buy'}
                    onClick={() => setActiveTab('buy')}
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      activeTab === 'buy'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Buy Now ({formatInr(unitPrice)})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'bid'}
                    onClick={() => setActiveTab('bid')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      activeTab === 'bid'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
                    Make an Offer{activeBidCount > 0 ? ` (${activeBidCount})` : ''}
                  </button>
                </div>
              )}

              {/* Pack Size Selector (only for per_kg items) */}
              {!isPiece && (
                <div className="mt-5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Select Pack Size
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    {PACK_OPTIONS.map((option) => {
                      const price = calculatePackUnitPrice(
                        product.pricePerKg,
                        option.grams,
                        'per_kg',
                      );
                      const disabled = option.grams / 1000 > product.stockKg + 0.001;
                      const active = selectedGrams === option.grams;

                      return (
                        <button
                          key={option.grams}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setSelectedGrams(option.grams);
                            setQuantity(1);
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            disabled
                              ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] opacity-50'
                              : active
                                ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{option.label}</span>
                            {option.discountPct > 0 && (
                              <span
                                className={`font-mono text-[11px] ${
                                  active ? 'opacity-80' : 'text-[var(--accent-text)]'
                                }`}
                              >
                                -{option.discountPct}%
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                            {formatInr(price)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity Stepper */}
              <div className="mt-5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {isPiece ? 'Quantity (Pieces)' : 'Quantity (Packs)'}
                </span>
                <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-10 w-10 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                    className="flex h-10 w-10 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {activeTab === 'buy' ? (
                /* Transparent Multi-Party Payout Split */
                <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                    <span>Automatic Split Settlement</span>
                    <span className="font-mono text-[var(--positive)]">
                      {product.payoutAccountMasked}
                    </span>
                  </div>
                  <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div className="bg-[var(--positive)]" style={{ width: `${farmerPct}%` }} />
                    {dropshipPct > 0 && (
                      <div className="bg-[var(--accent)]" style={{ width: `${dropshipPct}%` }} />
                    )}
                    <div className="bg-[var(--border-strong)]" style={{ width: `${opsPct}%` }} />
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs text-[var(--text-secondary)] tabular-nums">
                    <div className="flex justify-between">
                      <span>{isPiece ? 'Artisan / Creator payout' : 'Farmer / Supplier payout'}</span>
                      <strong className="font-mono text-[var(--text-primary)]">
                        {formatInr(farmerShareAmount)}
                      </strong>
                    </div>
                    {dropshipMarginAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Dropship seller margin ({product.storefrontName})</span>
                        <strong className="font-mono text-[var(--accent-text)]">
                          {formatInr(dropshipMarginAmount)}
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Packing, dispatch &amp; payment settlement</span>
                      <strong className="font-mono text-[var(--text-primary)]">
                        {formatInr(hubOpsAmount)}
                      </strong>
                    </div>
                  </div>
                </div>
              ) : (
                /* Make a Bid / Offer Form */
                <form
                  onSubmit={handleSubmitBid}
                  className="mt-5 space-y-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Submit Your Price Offer
                      </p>
                      <span className="font-mono text-[11px] text-[var(--accent-text)] tabular-nums">
                        Floor {formatInr(minBidUnitPrice)} /{' '}
                        {isPiece ? 'pc' : formatPackWeight(effectiveGrams)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={aiCoaching}
                      onClick={async () => {
                        setAiCoaching(true);
                        setBidError(null);
                        try {
                          const res = await fetch('/api/ai/bid-coach', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              productId: product.id,
                              quantity,
                              packGrams: effectiveGrams,
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            setBidError(data.error || 'Could not fetch AI offer suggestion.');
                            return;
                          }
                          const coach = data as AiBidCoachResponse;
                          setOfferedUnitPrice(String(coach.suggestedOfferPrice));
                          if (coach.politeNote) setBidNote(coach.politeNote);
                          setAiCoachTip(coach.tip);
                        } catch {
                          setBidError('Network error while asking AI Offer Coach.');
                        } finally {
                          setAiCoaching(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
                    >
                      {aiCoaching ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {aiCoaching ? 'Thinking...' : 'Suggest Offer with AI'}
                    </button>
                  </div>

                  {aiCoachTip && (
                    <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                      <strong className="font-semibold text-[var(--accent-text)]">AI Tip:</strong>{' '}
                      {aiCoachTip}
                    </p>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Your Name *
                      </span>
                      <input
                        type="text"
                        required
                        value={bidderName}
                        onChange={(e) => setBidderName(e.target.value)}
                        placeholder="e.g. Ananya Verma"
                        className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Phone or Email *
                      </span>
                      <input
                        type="text"
                        required
                        value={bidderContact}
                        onChange={(e) => setBidderContact(e.target.value)}
                        placeholder="98350xxxxx or email"
                        className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Your Bid Price per {isPiece ? 'Piece' : formatPackWeight(effectiveGrams)} (₹) *
                    </span>
                    <div className="mt-1 flex items-center gap-3">
                      <input
                        type="number"
                        required
                        min={minBidUnitPrice}
                        max={Math.round(unitPrice * 2)}
                        step={5}
                        value={offeredUnitPrice}
                        onChange={(e) => setOfferedUnitPrice(e.target.value)}
                        className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none tabular-nums"
                      />
                      <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                        Offer Total:{' '}
                        <strong className="text-[var(--text-primary)]">
                          {formatInr(Math.max(0, Number(offeredUnitPrice) || 0) * quantity)}
                        </strong>
                      </span>
                    </div>
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Optional Note to Seller
                    </span>
                    <input
                      type="text"
                      maxLength={180}
                      value={bidNote}
                      onChange={(e) => setBidNote(e.target.value)}
                      placeholder="e.g. Bulk gift order or local pickup in Ranchi"
                      className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>

                  {bidError && (
                    <div className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-text)]">
                      {bidError}
                    </div>
                  )}

                  {bidSuccessMsg && (
                    <div className="rounded-lg border border-[var(--positive)]/35 bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--positive)]">
                      {bidSuccessMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={bidSubmitting || exceedsStock}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {bidSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting Offer...
                      </>
                    ) : (
                      <>
                        <Gavel className="h-4 w-4" aria-hidden="true" />
                        Submit Offer ·{' '}
                        {formatInr(Math.max(0, Number(offeredUnitPrice) || 0) * quantity)}
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 space-y-3">
              {exceedsStock && (
                <p className="text-xs font-medium text-[var(--danger-text)]">
                  Requested {isPiece ? `${totalRequestedUnits} pcs` : `${totalRequestedUnits.toFixed(2)} kg`} exceeds available stock (
                  {isPiece ? `${product.stockKg} pcs` : `${product.stockKg} kg`}). Reduce quantity
                  {!isPiece ? ' or choose a smaller pack' : ''}.
                </p>
              )}

              {activeTab === 'buy' && (
                <button
                  type="button"
                  disabled={exceedsStock}
                  onClick={handleAdd}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3.5 text-sm font-semibold transition-colors ${
                    exceedsStock
                      ? 'cursor-not-allowed bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      : addedFeedback
                        ? 'bg-[var(--positive)] text-[var(--positive-ink)]'
                        : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
                  }`}
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Added to Shopping Bag
                    </>
                  ) : (
                    <>Add to Bag · {formatInr(lineTotal)}</>
                  )}
                </button>
              )}

              <p className="flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)]">
                <ShieldCheck className="h-4 w-4 text-[var(--positive)]" aria-hidden="true" />
                Verified UPI, Card, NetBanking &amp; COD checkout · Accepted bids locked server-side
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
