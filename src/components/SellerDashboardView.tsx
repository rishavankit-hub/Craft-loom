import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gavel,
  Globe,
  Loader2,
  MessageSquare,
  Minus,
  Palette,
  Plus,
  Save,
  Send,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import type {
  BidOffer,
  CustomArtRequest,
  MarketplaceSummary,
  Product,
  SellerSocialLinks,
} from '../types.ts';
import { formatDateShort, formatInr, formatPackWeight } from '../utils/formatters.ts';
import {
  SOCIAL_PLATFORM_META,
  hasAnySocialLinks,
  sanitizeSafeHttpUrl,
} from '../utils/safeUrl.ts';
import { SocialLinksBar } from './SocialLinksBar.tsx';

interface SellerDashboardViewProps {
  products: Product[];
  customRequests: CustomArtRequest[];
  summary: MarketplaceSummary | null;
  onProductUpdated: (product: Product) => void;
  onProductsBatchUpdated: (updatedProducts: Product[]) => void;
  onCustomRequestUpdated: (updated: CustomArtRequest) => void;
  onOpenSellerProfile: (storefrontName: string) => void;
  onListNewProduct: () => void;
}

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none';

export function SellerDashboardView({
  products,
  customRequests,
  summary,
  onProductUpdated,
  onProductsBatchUpdated,
  onCustomRequestUpdated,
  onOpenSellerProfile,
  onListNewProduct,
}: SellerDashboardViewProps) {
  const [bidFilter, setBidFilter] = useState<'pending' | 'accepted' | 'all'>('pending');
  const [busyBidId, setBusyBidId] = useState<string | null>(null);
  const [busyStockId, setBusyStockId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Unique storefronts list for social links editor & custom art replies
  const storefronts = useMemo(() => {
    const map = new Map<
      string,
      { storefrontName: string; sellerName: string; socialLinks: SellerSocialLinks }
    >();
    for (const p of products) {
      const existing = map.get(p.storefrontName);
      if (!existing) {
        map.set(p.storefrontName, {
          storefrontName: p.storefrontName,
          sellerName: p.sellerName,
          socialLinks: { ...(p.socialLinks ?? {}) },
        });
      } else if (p.socialLinks) {
        existing.socialLinks = { ...existing.socialLinks, ...p.socialLinks };
      }
    }
    return Array.from(map.values());
  }, [products]);

  // Seller Social Media Links editor state
  const [selectedStorefront, setSelectedStorefront] = useState<string>(
    () => storefronts[0]?.storefrontName ?? '',
  );
  const [socialForm, setSocialForm] = useState<SellerSocialLinks>({
    instagram: '',
    facebook: '',
    youtube: '',
    pinterest: '',
    website: '',
  });
  const [savingSocials, setSavingSocials] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [socialSavedMsg, setSocialSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStorefront && storefronts[0]) {
      setSelectedStorefront(storefronts[0].storefrontName);
    }
  }, [storefronts, selectedStorefront]);

  useEffect(() => {
    const match = storefronts.find((s) => s.storefrontName === selectedStorefront);
    setSocialForm({
      instagram: match?.socialLinks.instagram ?? '',
      facebook: match?.socialLinks.facebook ?? '',
      youtube: match?.socialLinks.youtube ?? '',
      pinterest: match?.socialLinks.pinterest ?? '',
      website: match?.socialLinks.website ?? '',
    });
    setSocialError(null);
    setSocialSavedMsg(null);
  }, [selectedStorefront, storefronts]);

  // Custom Art Request response state
  const [customFilter, setCustomFilter] = useState<'all' | 'open' | 'replied'>('all');
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);
  const [replyStorefront, setReplyStorefront] = useState<string>('');
  const [replyQuestions, setReplyQuestions] = useState<string>('');
  const [replyQuotePrice, setReplyQuotePrice] = useState<string>('');
  const [replyCompletion, setReplyCompletion] = useState<string>('5–7 days');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replySuccessId, setReplySuccessId] = useState<string | null>(null);

  const openCustomCount = customRequests.filter((r) => r.status === 'open').length;

  const visibleCustomRequests = useMemo(() => {
    if (customFilter === 'open') return customRequests.filter((r) => r.status === 'open');
    if (customFilter === 'replied') {
      return customRequests.filter((r) => r.responses.length > 0 || r.status !== 'open');
    }
    return customRequests;
  }, [customRequests, customFilter]);

  const openReplyForm = (reqItem: CustomArtRequest) => {
    const matchedStudio = storefronts.find((s) => s.storefrontName === reqItem.targetStorefront);
    setOpenReplyId(reqItem.id);
    setReplyStorefront(matchedStudio?.storefrontName ?? storefronts[0]?.storefrontName ?? '');
    setReplyQuestions('');
    setReplyQuotePrice(String(reqItem.budgetInr));
    setReplyCompletion('5–7 days');
    setReplyError(null);
  };

  const handleSubmitCustomReply = async (e: FormEvent, reqId: string) => {
    e.preventDefault();
    setReplyError(null);
    setReplySubmitting(true);
    try {
      const studio = storefronts.find((s) => s.storefrontName === replyStorefront);
      const res = await fetch(`/api/custom-requests/${encodeURIComponent(reqId)}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storefrontName: studio?.storefrontName || replyStorefront,
          sellerName: studio?.sellerName,
          questions: replyQuestions,
          quotedPriceInr: replyQuotePrice.trim() ? Number(replyQuotePrice) : undefined,
          estimatedCompletion: replyCompletion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReplyError(data.error || 'Could not send response.');
        return;
      }

      onCustomRequestUpdated(data.request as CustomArtRequest);
      setOpenReplyId(null);
      setReplySuccessId(reqId);
      setReplyQuestions('');
    } catch {
      setReplyError('Network error while sending your response.');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleSaveSocialLinks = async (e: FormEvent) => {
    e.preventDefault();
    setSocialError(null);
    setSocialSavedMsg(null);

    if (!selectedStorefront) {
      setSocialError('Please choose a seller studio first.');
      return;
    }

    const payloadLinks: SellerSocialLinks = {};
    for (const meta of SOCIAL_PLATFORM_META) {
      const raw = (socialForm[meta.key] ?? '').trim();
      if (raw.length > 0) {
        const safe = sanitizeSafeHttpUrl(raw);
        if (!safe) {
          setSocialError(
            `Please enter a valid web link (http:// or https://) for ${meta.label}, or leave it empty.`,
          );
          return;
        }
        payloadLinks[meta.key] = safe;
      }
    }

    setSavingSocials(true);
    try {
      const res = await fetch('/api/sellers/social-links', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storefrontName: selectedStorefront,
          socialLinks: payloadLinks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSocialError(data.error || 'Could not save social links.');
        return;
      }
      if (Array.isArray(data.updatedProducts)) {
        onProductsBatchUpdated(data.updatedProducts as Product[]);
      }
      setSocialSavedMsg(
        `Updated links for ${selectedStorefront}. Changes are live on your profile and product pages.`,
      );
    } catch {
      setSocialError('Network error while saving social links.');
    } finally {
      setSavingSocials(false);
    }
  };

  const allBids = useMemo(() => {
    const entries: { product: Product; bid: BidOffer }[] = [];
    for (const product of products) {
      for (const bid of product.bids ?? []) {
        entries.push({ product, bid });
      }
    }
    return entries.sort(
      (a, b) => new Date(b.bid.createdAt).getTime() - new Date(a.bid.createdAt).getTime(),
    );
  }, [products]);

  const pendingCount = allBids.filter((e) => e.bid.status === 'pending').length;
  const acceptedCount = allBids.filter((e) => e.bid.status === 'accepted').length;

  const visibleBids = useMemo(() => {
    if (bidFilter === 'pending') return allBids.filter((e) => e.bid.status === 'pending');
    if (bidFilter === 'accepted') return allBids.filter((e) => e.bid.status === 'accepted');
    return allBids;
  }, [allBids, bidFilter]);

  const handleRespondToBid = async (
    productId: string,
    bidId: string,
    action: 'accept' | 'decline',
  ) => {
    setBusyBidId(bidId);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/products/${encodeURIComponent(productId)}/bids/${encodeURIComponent(bidId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Could not update offer status.');
        return;
      }
      onProductUpdated(data.product as Product);
    } catch {
      setActionError('Network error while updating offer status.');
    } finally {
      setBusyBidId(null);
    }
  };

  const handleAdjustStock = async (productId: string, deltaKg: number) => {
    setBusyStockId(productId);
    setActionError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deltaKg }),
      });
      if (res.ok) {
        const data = await res.json();
        onProductUpdated(data.product as Product);
      }
    } finally {
      setBusyStockId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 pb-20 sm:px-6 sm:py-12">
      {/* Header & Seller Metrics */}
      <section className="border-b border-[var(--border-subtle)] pb-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-medium text-[var(--accent-text)]">
              Seller Hub · Custom Art, Social Links, Offers &amp; Stock
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Manage Your CraftLoom Studio
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Reply to custom art requests with questions, pricing, and completion times, keep your
              social media links up to date, and manage live offers and inventory.
            </p>
          </div>

          <button
            type="button"
            onClick={onListNewProduct}
            className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-ink)] whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            List New Product
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-6 border-t border-[var(--border-subtle)] pt-6 sm:grid-cols-4">
          <div>
            <p className="font-mono text-2xl font-bold text-[var(--pop-text)] tabular-nums">
              {openCustomCount}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Open Custom Art Requests</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums">
              {pendingCount}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Pending Offers</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
              {summary ? summary.totalProducts : products.length}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Active Listings</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-[var(--positive)] tabular-nums">
              {summary
                ? formatInr(summary.farmerPayoutsInr + summary.dropshipPayoutsInr)
                : '₹0'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Settled Seller Payouts</p>
          </div>
        </div>
      </section>

      {/* Section 1: Incoming Custom Art Requests */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pop-text)]">
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              Custom Art Requests Inbox
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
              Respond to Custom Art Requests
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Review customer briefs and reference photos, then reply with questions, your custom
              price, and estimated completion time.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter custom art requests"
            className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'all', label: `All (${customRequests.length})` },
                { id: 'open', label: `Open (${openCustomCount})` },
                {
                  id: 'replied',
                  label: `Replied (${customRequests.filter((r) => r.responses.length > 0).length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCustomFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  customFilter === tab.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleCustomRequests.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--text-secondary)]">
            No custom art requests match this filter right now.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {visibleCustomRequests.map((reqItem) => {
              const isReplying = openReplyId === reqItem.id;
              return (
                <article
                  key={reqItem.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-4 md:flex-row">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--accent-text)]">
                          {reqItem.artStyle}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-secondary)]">
                          Requested for{' '}
                          <strong className="text-[var(--text-primary)]">
                            {reqItem.targetStorefront}
                          </strong>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            reqItem.status === 'quoted' || reqItem.status === 'accepted'
                              ? 'bg-[var(--bg-elevated)] text-[var(--positive)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--pop-text)]'
                          }`}
                        >
                          {reqItem.status}
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                        {reqItem.description}
                      </p>

                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                        <span>
                          Size: <strong className="text-[var(--text-primary)]">{reqItem.size}</strong>
                        </span>
                        <span>
                          Colors:{' '}
                          <strong className="text-[var(--text-primary)]">{reqItem.colors}</strong>
                        </span>
                        <span className="font-mono tabular-nums">
                          Budget:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {formatInr(reqItem.budgetInr)}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Calendar className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                          Deadline: {reqItem.deadline}
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--text-muted)]">
                        From <strong className="text-[var(--text-secondary)]">{reqItem.customerName}</strong>{' '}
                        ({reqItem.customerContactMasked}) · {formatDateShort(reqItem.createdAt)}
                      </p>
                    </div>

                    {reqItem.referenceImageUrl && (
                      <div className="shrink-0">
                        <img
                          src={reqItem.referenceImageUrl}
                          alt={`Reference attached by ${reqItem.customerName}`}
                          className="h-28 w-full rounded-xl border border-[var(--border-subtle)] object-cover md:w-36"
                        />
                      </div>
                    )}
                  </div>

                  {/* Existing Seller Replies */}
                  {reqItem.responses.length > 0 && (
                    <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                      {reqItem.responses.map((reply) => (
                        <div
                          key={reply.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {reply.storefrontName} ({reply.sellerName})
                            </span>
                            <div className="flex flex-wrap items-center gap-3">
                              {reply.quotedPriceInr !== undefined && (
                                <span className="font-mono font-bold text-[var(--positive)] tabular-nums">
                                  Quote: {formatInr(reply.quotedPriceInr)}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {reply.estimatedCompletion}
                              </span>
                            </div>
                          </div>
                          <p className="mt-1.5 text-[var(--text-secondary)]">{reply.questions}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {replySuccessId === reqItem.id && !isReplying && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--positive)]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Your response, price quote, and completion estimate have been posted.
                    </p>
                  )}

                  {/* Respond Toggle / Inline Form */}
                  <div className="mt-4">
                    {!isReplying ? (
                      <button
                        type="button"
                        onClick={() => openReplyForm(reqItem)}
                        className="soothing-btn inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        {reqItem.responses.length > 0
                          ? 'Send Follow-Up Quote / Question'
                          : 'Respond with Questions, Price & Timeline'}
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => void handleSubmitCustomReply(e, reqItem.id)}
                        className="mt-2 space-y-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            Send Seller Response to {reqItem.customerName}
                          </p>
                          <button
                            type="button"
                            onClick={() => setOpenReplyId(null)}
                            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            Cancel
                          </button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <label className="block">
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Replying As Studio
                            </span>
                            <select
                              value={replyStorefront}
                              onChange={(e) => setReplyStorefront(e.target.value)}
                              className={INPUT_CLASS}
                            >
                              {storefronts.map((s) => (
                                <option key={s.storefrontName} value={s.storefrontName}>
                                  {s.storefrontName} ({s.sellerName})
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Quoted Price (₹)
                            </span>
                            <input
                              type="number"
                              min={50}
                              max={250000}
                              step={10}
                              value={replyQuotePrice}
                              onChange={(e) => setReplyQuotePrice(e.target.value)}
                              placeholder="e.g., 1350"
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Est. Completion Time *
                            </span>
                            <input
                              type="text"
                              required
                              value={replyCompletion}
                              onChange={(e) => setReplyCompletion(e.target.value)}
                              placeholder="e.g., 5–7 days or 2 weeks"
                              className={INPUT_CLASS}
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                            Questions or Details for the Customer *
                          </span>
                          <textarea
                            required
                            rows={2}
                            maxLength={600}
                            value={replyQuestions}
                            onChange={(e) => setReplyQuestions(e.target.value)}
                            placeholder="Ask about framing, text spelling, preferred finish, or share how you will craft the piece..."
                            className={INPUT_CLASS}
                          />
                        </label>

                        {replyError && (
                          <p role="alert" className="text-xs font-medium text-[var(--danger-text)]">
                            {replyError}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            disabled={replySubmitting}
                            className="soothing-btn inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
                          >
                            {replySubmitting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Send Response
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Seller Social Media & Website Links Editor */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Seller Profile &amp; Social Media Links
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
              Update Your Social Links Anytime
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Add optional links to your Instagram, Facebook, YouTube, Pinterest, or website. They
              appear automatically on your Seller Profile and every one of your product pages.
            </p>
          </div>

          {selectedStorefront && (
            <button
              type="button"
              onClick={() => onOpenSellerProfile(selectedStorefront)}
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] whitespace-nowrap sm:self-auto"
            >
              Preview Live Profile
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSocialLinks} className="mt-5 space-y-5">
          <div className="max-w-md">
            <label
              htmlFor="sh-storefront-select"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Select Your Studio / Storefront
            </label>
            <select
              id="sh-storefront-select"
              value={selectedStorefront}
              onChange={(e) => setSelectedStorefront(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none"
            >
              {storefronts.map((s) => (
                <option key={s.storefrontName} value={s.storefrontName}>
                  {s.storefrontName} — {s.sellerName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SOCIAL_PLATFORM_META.map((platform) => (
              <label key={platform.key} className="block">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {platform.label}{' '}
                  <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                </span>
                <input
                  type="url"
                  value={socialForm[platform.key] ?? ''}
                  onChange={(e) =>
                    setSocialForm((prev) => ({
                      ...prev,
                      [platform.key]: e.target.value,
                    }))
                  }
                  placeholder={platform.placeholder}
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none"
                />
              </label>
            ))}
          </div>

          {hasAnySocialLinks(socialForm) && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Live preview on profile &amp; product pages:
              </p>
              <SocialLinksBar socialLinks={socialForm} className="mt-2" />
            </div>
          )}

          {socialError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-xs font-medium text-[var(--danger-text)]"
            >
              {socialError}
            </div>
          )}

          {socialSavedMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--positive)]/40 bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--positive)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {socialSavedMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingSocials}
              className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {savingSocials ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Save Social Links
            </button>
            <button
              type="button"
              onClick={() =>
                setSocialForm({
                  instagram: '',
                  facebook: '',
                  youtube: '',
                  pinterest: '',
                  website: '',
                })
              }
              className="text-xs font-medium text-[var(--text-muted)] underline underline-offset-4 hover:text-[var(--text-primary)]"
            >
              Clear fields
            </button>
          </div>
        </form>
      </section>

      {/* Section 3: Live Customer Bids Inbox */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)]">
              <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
              Offer Negotiation Desk
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
              Incoming Customer Bids
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Once you accept an offer, the buyer sees an instant Checkout button on that listing
              at their locked bid price.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter incoming bids"
            className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'pending', label: `Pending (${pendingCount})` },
                { id: 'accepted', label: `Accepted (${acceptedCount})` },
                { id: 'all', label: `All (${allBids.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBidFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  bidFilter === tab.id
                    ? tab.id === 'pending'
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5 text-xs text-[var(--danger-text)]"
          >
            {actionError}
          </div>
        )}

        {visibleBids.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--text-secondary)]">
            No offers match this filter right now. Switch tabs to inspect other bids or submit a
            new offer from the Marketplace.
          </p>
        ) : (
          <div className="mt-5 divide-y divide-[var(--border-subtle)]">
            {visibleBids.map(({ product, bid }) => {
              const askUnit =
                product.pricingUnit === 'per_piece'
                  ? product.pricePerKg
                  : Math.round((product.pricePerKg * (bid.packGrams || 1000)) / 1000);
              const totalOffer = bid.offeredUnitPrice * bid.quantity;
              const isBusy = busyBidId === bid.id;

              return (
                <div
                  key={bid.id}
                  className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[var(--text-muted)]">
                      <span>{product.storefrontName}</span>
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {formatDateShort(bid.createdAt)}
                      </span>
                      {' · '}
                      <span
                        className={`font-mono font-semibold uppercase ${
                          bid.status === 'accepted'
                            ? 'text-[var(--positive)]'
                            : bid.status === 'pending'
                              ? 'text-[var(--accent-text)]'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {bid.status}
                      </span>
                    </p>
                    <p className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                      {product.title}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Buyer:{' '}
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {bid.bidderName}
                      </strong>{' '}
                      <span className="font-mono text-[var(--text-muted)]">
                        ({bid.bidderContactMasked})
                      </span>
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {formatPackWeight(bid.packGrams)} × {bid.quantity}
                      </span>
                    </p>
                    {bid.note && (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        &ldquo;{bid.note}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 md:justify-end">
                    <div className="text-left md:text-right">
                      <p className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                        {formatInr(bid.offeredUnitPrice)}{' '}
                        <span className="font-sans text-xs font-normal text-[var(--text-muted)]">
                          / {bid.packGrams <= 0 ? 'pc' : formatPackWeight(bid.packGrams)}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        Total {formatInr(totalOffer)} · Ask {formatInr(askUnit)}
                      </p>
                    </div>

                    {bid.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespondToBid(product.id, bid.id, 'accept')}
                          className="soothing-btn inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Accept Offer
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespondToBid(product.id, bid.id, 'decline')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50 whitespace-nowrap"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Decline
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {bid.status === 'accepted'
                          ? 'Unlocked for Checkout'
                          : bid.status === 'completed'
                            ? 'Paid & Completed'
                            : 'Declined'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: Active Listings Inventory Table */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-2 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[var(--accent-text)]">
              Live Storefront Inventory
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
              All Listed Products
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Direct stock changes automatically sync across linked dropship listings
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                <th className="py-3 pr-4">Product &amp; SKU</th>
                <th className="px-4 py-3">Seller / Studio</th>
                <th className="px-4 py-3">Bidding</th>
                <th className="px-4 py-3 text-right">Ask Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="py-3 pl-4 text-right">Adjust Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
              {products.map((p) => {
                const pieceItem = p.pricingUnit === 'per_piece';
                const stepAmount = pieceItem ? 1 : 5;
                const bidCount = (p.bids ?? []).filter(
                  (b) => b.status === 'pending' || b.status === 'accepted',
                ).length;

                return (
                  <tr key={p.id}>
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-[var(--text-primary)]">{p.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {p.batchCode} · {p.formFactor} ·{' '}
                        {p.fulfillmentType === 'dropship' ? 'Dropship' : 'Direct'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[var(--text-primary)]">{p.sellerName}</p>
                      <button
                        type="button"
                        onClick={() => onOpenSellerProfile(p.storefrontName)}
                        className="text-left text-[var(--accent-text)] hover:underline"
                      >
                        {p.storefrontName}
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      {p.allowBids ? (
                        <>
                          <p className="font-medium text-[var(--accent-text)]">
                            Open ({bidCount} active)
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            Min {formatInr(p.minBidPrice)}/{pieceItem ? 'pc' : 'kg'}
                          </p>
                        </>
                      ) : (
                        <p className="text-[var(--text-muted)]">Fixed Price</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatInr(p.pricePerKg)}/{pieceItem ? 'pc' : 'kg'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {p.stockKg} {pieceItem ? 'pcs' : 'kg'}
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      {p.fulfillmentType === 'dropship' && p.sourceProductId ? (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          Supplier-Synced
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyStockId === p.id || p.stockKg <= 0}
                            onClick={() => handleAdjustStock(p.id, -stepAmount)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border-strong)] px-2.5 font-mono text-xs text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                            {stepAmount}
                          </button>
                          <button
                            type="button"
                            disabled={busyStockId === p.id}
                            onClick={() => handleAdjustStock(p.id, stepAmount)}
                            className="inline-flex h-8 items-center gap-1 rounded-md bg-[var(--solid)] px-2.5 font-mono text-xs text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            {stepAmount}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
