import {
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  MessageSquare,
  Palette,
  Send,
  Star,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { type ChangeEvent, type DragEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { CustomArtRequest, Product, SellerSocialLinks } from '../types.ts';
import { formatDateShort, formatInr } from '../utils/formatters.ts';
import { hasAnySocialLinks } from '../utils/safeUrl.ts';
import { SocialLinksBar } from './SocialLinksBar.tsx';

interface CustomArtTarget {
  storefrontName: string;
  sellerName: string;
  productId?: string;
}

interface CustomArtViewProps {
  products: Product[];
  customRequests: CustomArtRequest[];
  initialTarget: CustomArtTarget | null;
  onRequestCreated: (request: CustomArtRequest) => void;
  onOpenSellerProfile: (storefrontName: string) => void;
  onOpenSellerHub: () => void;
}

const ART_STYLES = [
  'Doodles & Ink Art',
  'Watercolor Painting',
  'Acrylic / Canvas Painting',
  'Pencil & Charcoal Portrait',
  'Resin & Pressed Flower Decor',
  'Clay & Pottery',
  'Handmade Paper Craft',
  'Embroidery & Thread Art',
  'Poster / Custom Print',
  'Other Handmade Art',
];

const QUICK_SIZES = ['A5 (Small)', 'A4 (Standard)', 'A3 (Large)', '12×16 inches', 'Custom Size'];

const INPUT_CLASS =
  'mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none';

interface SellerOption {
  storefrontName: string;
  sellerName: string;
  village: string;
  verifiedCreator: boolean;
  avgRating: number;
  totalReviews: number;
  socialLinks: SellerSocialLinks;
}

export function CustomArtView({
  products,
  customRequests,
  initialTarget,
  onRequestCreated,
  onOpenSellerProfile,
  onOpenSellerHub,
}: CustomArtViewProps) {
  const sellerOptions = useMemo<SellerOption[]>(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      const list = map.get(p.storefrontName) ?? [];
      list.push(p);
      map.set(p.storefrontName, list);
    }
    return Array.from(map.entries()).map(([storefrontName, items]) => {
      const first = items[0];
      const avgRating =
        items.reduce((sum, item) => sum + (item.rating ?? 4.9), 0) / items.length;
      const totalReviews = items.reduce((sum, item) => sum + (item.reviewCount ?? 0), 0);
      const socialLinks = items.reduce<SellerSocialLinks>(
        (acc, item) => ({ ...acc, ...(item.socialLinks ?? {}) }),
        {},
      );
      return {
        storefrontName,
        sellerName: first.sellerName,
        village: first.village,
        verifiedCreator: first.verifiedCreator !== false,
        avgRating,
        totalReviews,
        socialLinks,
      };
    });
  }, [products]);

  const [targetStorefront, setTargetStorefront] = useState<string>(
    initialTarget?.storefrontName || 'Any CraftLoom Creator',
  );
  const [artStyle, setArtStyle] = useState<string>(ART_STYLES[0]);
  const [size, setSize] = useState<string>('A4 (Standard)');
  const [colors, setColors] = useState<string>('');
  const [budgetInr, setBudgetInr] = useState<string>('1200');
  const [deadline, setDeadline] = useState<string>(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [description, setDescription] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerContact, setCustomerContact] = useState<string>('');

  // Reference image upload state
  const [referenceImageUrl, setReferenceImageUrl] = useState<string | null>(null);
  const [referenceImageMeta, setReferenceImageMeta] = useState<{
    name: string;
    sizeKb: number;
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdRequest, setCreatedRequest] = useState<CustomArtRequest | null>(null);
  const [feedFilter, setFeedFilter] = useState<'all' | 'open' | 'replied'>('all');

  useEffect(() => {
    if (initialTarget?.storefrontName) {
      setTargetStorefront(initialTarget.storefrontName);
    }
  }, [initialTarget]);

  const selectedSeller = useMemo(
    () => sellerOptions.find((s) => s.storefrontName === targetStorefront) ?? null,
    [sellerOptions, targetStorefront],
  );

  const visibleRequests = useMemo(() => {
    if (feedFilter === 'open') return customRequests.filter((r) => r.status === 'open');
    if (feedFilter === 'replied') {
      return customRequests.filter((r) => r.responses.length > 0 || r.status !== 'open');
    }
    return customRequests;
  }, [customRequests, feedFilter]);

  const processReferenceImage = async (file: File) => {
    setUploadError(null);
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type)) {
      setUploadError('Please choose a JPG, PNG, or WebP reference image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Image is larger than 4 MB. Please pick a smaller photo.');
      return;
    }

    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not read file.'));
        };
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/uploads/product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Could not upload reference image.');
        return;
      }

      setReferenceImageUrl(data.imageUrl as string);
      setReferenceImageMeta({
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    } catch {
      setUploadError('Upload failed due to a network error. Please try again.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processReferenceImage(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processReferenceImage(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreatedRequest(null);

    const parsedBudget = Number(budgetInr);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 100) {
      setFormError('Please enter a budget of at least ₹100.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/custom-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetStorefront,
          targetSellerName: selectedSeller?.sellerName || 'CraftLoom Makers',
          productId: initialTarget?.productId,
          customerName,
          customerContact,
          artStyle,
          size,
          colors,
          budgetInr: parsedBudget,
          deadline,
          description,
          referenceImageUrl: referenceImageUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not send your custom art request.');
        return;
      }

      const created = data.request as CustomArtRequest;
      onRequestCreated(created);
      setCreatedRequest(created);
      setDescription('');
      setColors('');
      setReferenceImageUrl(null);
      setReferenceImageMeta(null);
    } catch {
      setFormError('Network error while sending your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 pb-20 sm:px-6 sm:py-12">
      {/* Header Banner */}
      <section className="prism-hero-surface rounded-2xl border border-[var(--border-subtle)] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
              <Palette className="h-4 w-4" aria-hidden="true" />
              Personalized Art &amp; Handmade Commissions
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Request Custom Art from a CraftLoom Maker
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              Tell a seller what you imagine—pick the art style, size, colors, budget, and deadline,
              and attach a reference photo if you have one. The artist replies right here with any
              questions, a custom quote, and an estimated completion time.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenSellerHub}
            className="soothing-btn inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
            Are you a seller? Reply in Seller Hub
          </button>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Customer Request Form */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8 lg:col-span-7">
          <div className="border-b border-[var(--border-subtle)] pb-4">
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              Describe Your Custom Piece
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Simple form that works on phones and computers. Reference photo is optional.
            </p>
          </div>

          {createdRequest && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-[var(--positive)]/40 bg-[var(--bg-elevated)] p-4 text-xs text-[var(--text-primary)]"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--positive)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-[var(--positive)]">
                    Custom art request sent to {createdRequest.targetStorefront}!
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    Your brief is now visible in the live request board and in the seller&apos;s
                    inbox so they can respond with questions, a price quote, and completion time.
                  </p>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-medium text-[var(--danger-text)]"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            {/* Seller Picker */}
            <div>
              <label
                htmlFor="ca-seller"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Choose a Seller / Studio
              </label>
              <select
                id="ca-seller"
                value={targetStorefront}
                onChange={(e) => setTargetStorefront(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="Any CraftLoom Creator">
                  Any CraftLoom Creator (Open to all verified makers)
                </option>
                {sellerOptions.map((seller) => (
                  <option key={seller.storefrontName} value={seller.storefrontName}>
                    {seller.storefrontName} — {seller.sellerName} ({seller.village})
                  </option>
                ))}
              </select>

              {selectedSeller && (
                <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {selectedSeller.storefrontName}
                      </strong>
                      {selectedSeller.verifiedCreator && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--verified-text)]">
                          <BadgeCheck
                            className="h-3.5 w-3.5 text-[var(--verified)]"
                            aria-hidden="true"
                          />
                          Verified
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-[var(--star-text)] tabular-nums">
                        <Star
                          className="h-3.5 w-3.5 fill-[var(--star-fill)] text-[var(--star-fill)]"
                          aria-hidden="true"
                        />
                        {selectedSeller.avgRating.toFixed(1)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenSellerProfile(selectedSeller.storefrontName)}
                      className="text-xs font-semibold text-[var(--accent-text)] underline underline-offset-4 hover:opacity-80"
                    >
                      View Seller Profile
                    </button>
                  </div>
                  {hasAnySocialLinks(selectedSeller.socialLinks) && (
                    <SocialLinksBar
                      socialLinks={selectedSeller.socialLinks}
                      compact
                      className="mt-2.5"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Art Style & Size */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ca-style"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Art Style *
                </label>
                <select
                  id="ca-style"
                  value={artStyle}
                  onChange={(e) => setArtStyle(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {ART_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ca-size"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Preferred Size *
                </label>
                <input
                  id="ca-size"
                  required
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="e.g., A4 frame, 12×16 in, 8-inch tray"
                  className={INPUT_CLASS}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_SIZES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSize(preset)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                        size === preset
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Colors, Budget & Deadline */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label
                  htmlFor="ca-colors"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Colors / Vibe
                </label>
                <input
                  id="ca-colors"
                  type="text"
                  value={colors}
                  onChange={(e) => setColors(e.target.value)}
                  placeholder="e.g., Pastel teal, gold & rose"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="ca-budget"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Your Budget (₹) *
                </label>
                <input
                  id="ca-budget"
                  required
                  type="number"
                  min={100}
                  max={250000}
                  step={50}
                  value={budgetInr}
                  onChange={(e) => setBudgetInr(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="ca-deadline"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Target Deadline *
                </label>
                <input
                  id="ca-deadline"
                  required
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
            </div>

            {/* Detailed Description */}
            <div>
              <label
                htmlFor="ca-desc"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                What Would You Like Made? *
              </label>
              <textarea
                id="ca-desc"
                required
                rows={4}
                maxLength={800}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the subject, names or text to include, mood, gifting occasion, or any special details..."
                className={INPUT_CLASS}
              />
            </div>

            {/* Reference Image Upload */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Reference Image (Optional)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Attach a photo, sketch, or color inspiration (JPG, PNG, or WebP up to 4 MB).
                  </p>
                </div>
                {referenceImageUrl && (
                  <span className="font-mono text-[11px] font-medium text-[var(--positive)]">
                    Image attached
                  </span>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="ca-ref-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />

              {referenceImageUrl ? (
                <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={referenceImageUrl}
                      alt="Attached custom art reference"
                      className="h-16 w-20 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {referenceImageMeta?.name || 'Reference photo'}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {referenceImageMeta ? `${referenceImageMeta.sizeKb} KB · Ready` : 'Ready'}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Replace
                    </button>
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => {
                        setReferenceImageUrl(null);
                        setReferenceImageMeta(null);
                        setUploadError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--danger-border)] hover:text-[var(--danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingImage(true);
                  }}
                  onDragLeave={() => setIsDraggingImage(false)}
                  onDrop={handleDrop}
                  className={`mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                    isDraggingImage
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {uploadingImage ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2
                        className="h-5 w-5 animate-spin text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        Uploading reference image...
                      </p>
                    </div>
                  ) : (
                    <>
                      <ImagePlus
                        className="h-5 w-5 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <p className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        Drop a reference image or tap to upload
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="soothing-btn mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Choose Photo
                      </button>
                    </>
                  )}
                </div>
              )}

              {uploadError && (
                <p role="alert" className="mt-2 text-xs font-medium text-[var(--danger-text)]">
                  {uploadError}
                </p>
              )}
            </div>

            {/* Customer Contact */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ca-name"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Your Name *
                </label>
                <input
                  id="ca-name"
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Priya Nair"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label
                  htmlFor="ca-contact"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Phone or Email *
                </label>
                <input
                  id="ca-contact"
                  required
                  type="text"
                  value={customerContact}
                  onChange={(e) => setCustomerContact(e.target.value)}
                  placeholder="98350xxxxx or email"
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Masked automatically on the public request board.
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="soothing-btn flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Sending Request...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send Custom Art Request
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right Column: Live Requests & Seller Responses */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Recent Requests &amp; Quotes
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Track open briefs and seller quotes with completion times.
              </p>
            </div>
            <div
              role="group"
              aria-label="Filter custom art requests"
              className="inline-flex items-center rounded-lg bg-[var(--bg-subtle)] p-1 text-xs"
            >
              {(
                [
                  { id: 'all', label: `All (${customRequests.length})` },
                  {
                    id: 'open',
                    label: `Open (${customRequests.filter((r) => r.status === 'open').length})`,
                  },
                  {
                    id: 'replied',
                    label: `Quoted (${customRequests.filter((r) => r.responses.length > 0).length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                    feedFilter === tab.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleRequests.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
              No custom art requests in this filter yet. Send your first personalized idea using the
              form!
            </div>
          ) : (
            <div className="space-y-4">
              {visibleRequests.map((reqItem) => {
                const isSpecificSeller = sellerOptions.some(
                  (s) => s.storefrontName === reqItem.targetStorefront,
                );
                return (
                  <article
                    key={reqItem.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-[var(--accent-text)]">
                          {reqItem.artStyle}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                          <span>For</span>
                          {isSpecificSeller ? (
                            <button
                              type="button"
                              onClick={() => onOpenSellerProfile(reqItem.targetStorefront)}
                              className="font-semibold text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--accent-text)]"
                            >
                              {reqItem.targetStorefront}
                            </button>
                          ) : (
                            <strong className="font-semibold text-[var(--text-primary)]">
                              {reqItem.targetStorefront}
                            </strong>
                          )}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                          reqItem.status === 'quoted' || reqItem.status === 'accepted'
                            ? 'bg-[var(--bg-elevated)] text-[var(--positive)]'
                            : reqItem.status === 'replied'
                              ? 'bg-[var(--bg-subtle)] text-[var(--accent-text)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--pop-text)]'
                        }`}
                      >
                        {reqItem.status}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">
                      {reqItem.description}
                    </p>

                    {reqItem.referenceImageUrl && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                        <img
                          src={reqItem.referenceImageUrl}
                          alt={`Reference image from ${reqItem.customerName}`}
                          className="max-h-44 w-full object-cover"
                        />
                      </div>
                    )}

                    <dl className="mt-3.5 grid grid-cols-2 gap-2.5 rounded-xl bg-[var(--bg-subtle)] p-3 text-xs">
                      <div>
                        <dt className="text-[11px] text-[var(--text-muted)]">Size</dt>
                        <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                          {reqItem.size}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--text-muted)]">Budget</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatInr(reqItem.budgetInr)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--text-muted)]">Colors</dt>
                        <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                          {reqItem.colors}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--text-muted)]">Deadline</dt>
                        <dd className="mt-0.5 inline-flex items-center gap-1 font-mono font-medium text-[var(--text-primary)] tabular-nums">
                          <Calendar className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                          {reqItem.deadline}
                        </dd>
                      </div>
                    </dl>

                    <p className="mt-3 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" aria-hidden="true" />
                        {reqItem.customerName} ({reqItem.customerContactMasked})
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatDateShort(reqItem.createdAt)}
                      </span>
                    </p>

                    {/* Seller Responses */}
                    {reqItem.responses.length > 0 && (
                      <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-3.5">
                        <p className="text-[11px] font-semibold text-[var(--verified-text)]">
                          Seller Response ({reqItem.responses.length})
                        </p>
                        {reqItem.responses.map((reply) => (
                          <div
                            key={reply.id}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="font-semibold text-[var(--text-primary)]">
                                {reply.storefrontName}{' '}
                                <span className="font-normal text-[var(--text-muted)]">
                                  ({reply.sellerName})
                                </span>
                              </strong>
                              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                {formatDateShort(reply.createdAt)}
                              </span>
                            </div>
                            <p className="mt-2 leading-relaxed text-[var(--text-secondary)]">
                              {reply.questions}
                            </p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-2.5">
                              {reply.quotedPriceInr !== undefined && (
                                <span className="font-mono text-xs font-bold text-[var(--positive)] tabular-nums">
                                  Quote: {formatInr(reply.quotedPriceInr)}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                                <Clock
                                  className="h-3.5 w-3.5 text-[var(--accent-text)]"
                                  aria-hidden="true"
                                />
                                Est. {reply.estimatedCompletion}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
