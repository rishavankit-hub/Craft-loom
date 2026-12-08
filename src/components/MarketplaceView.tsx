import {
  ArrowRight,
  BadgeCheck,
  Check,
  Gavel,
  Heart,
  Loader2,
  Palette,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import { type FormEvent, useMemo, useState } from 'react';
import { PRODUCT_CATEGORIES, getCategoryLabel } from '../data/categories.ts';
import { calculatePackUnitPrice } from '../data/seedCatalog.ts';
import type {
  AiRecommendResponse,
  FulfillmentType,
  MarketplaceSummary,
  Product,
  ProductCategory,
} from '../types.ts';
import { formatInr } from '../utils/formatters.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface MarketplaceViewProps {
  products: Product[];
  summary: MarketplaceSummary | null;
  loading: boolean;
  savedIds: string[];
  onToggleSave: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, packGrams: number) => void;
  onNavigateTab: (tab: 'marketplace' | 'custom' | 'list' | 'bids' | 'track') => void;
  onOpenSellerProfile: (storefrontName: string) => void;
}

const HERO_CRAFT_IMAGE = '/src/assets/images/hero_art_craft_studio_1796624207906.jpg';
const WORKSHOP_STORY_IMAGE = '/src/assets/images/artisan_workshop_story_1796624207721.jpg';

const MARQUEE_ITEMS = [
  'Doodles & Ink Art',
  'Original Paintings & Sketches',
  'Handmade Clay & Pottery',
  'Paper Crafts & Embroidery',
  'Send Your Own Price Offer',
  'Direct From Makers & Sellers',
];

const CATEGORY_SWATCHES: Record<ProductCategory, string> = {
  doodles: '#7C3AED',
  paintings: '#E11D48',
  sketches: '#0284C7',
  art_craft: '#D97706',
  clay_pottery: '#EA580C',
  paper_craft: '#DB2777',
  textile_art: '#0D9488',
  digital_prints: '#4F46E5',
  flower: '#EC4899',
  food: '#F97316',
  pantry: '#059669',
};

const AI_STARTER_PROMPTS = [
  'Cute doodle art under ₹500 for a study desk',
  'Handmade housewarming gift around ₹1,000',
  'Cozy pottery or embroidery for my room',
];

export function MarketplaceView({
  products,
  summary,
  loading,
  savedIds,
  onToggleSave,
  onSelectProduct,
  onQuickAdd,
  onNavigateTab,
  onOpenSellerProfile,
}: MarketplaceViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<'all' | FulfillmentType>('all');
  const [bidsOnly, setBidsOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<
    'featured' | 'rating_desc' | 'price_asc' | 'price_desc' | 'stock_desc'
  >('featured');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [storyImgFailed, setStoryImgFailed] = useState(false);

  // AI Art & Gift Finder state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiRecommendResponse | null>(null);

  const featuredCraftProduct = useMemo(
    () =>
      products.find((p) => p.id === 'prod-craft-resin-marigold-tray') ??
      products.find((p) => p.category === 'art_craft') ??
      products[0] ??
      null,
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (fulfillmentFilter !== 'all' && p.fulfillmentType !== fulfillmentFilter) return false;
      if (bidsOnly && !p.allowBids) return false;
      if (savedOnly && !savedIds.includes(p.id)) return false;
      if (q) {
        const hay =
          `${p.title} ${p.storefrontName} ${p.sellerName} ${p.village} ${p.formFactor} ${p.subtitle} ${p.supplierHubName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'rating_desc') {
      return [...list].sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0),
      );
    }
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.pricePerKg - b.pricePerKg);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.pricePerKg - a.pricePerKg);
    if (sortBy === 'stock_desc') return [...list].sort((a, b) => b.stockKg - a.stockKg);
    return list;
  }, [products, categoryFilter, fulfillmentFilter, bidsOnly, savedOnly, savedIds, searchQuery, sortBy]);

  const runAiFinder = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (trimmed.length < 3) {
      setAiError('Type a few words about the art, gift, or budget you want.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Could not get AI matches right now.');
        return;
      }
      setAiResult(data as AiRecommendResponse);
    } catch {
      setAiError('Network error while asking the AI Art Finder. Please try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiFinderSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAiFinder(aiQuery);
  };

  const handleQuickAddClick = (product: Product) => {
    const isPiece = product.pricingUnit === 'per_piece';
    if (isPiece ? product.stockKg < 1 : product.stockKg < 0.25) return;
    onQuickAdd(product, isPiece ? 0 : 250);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  const handleShareDrop = async (productId: string) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?item=${encodeURIComponent(productId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback if clipboard API is unavailable in sandbox
    }
    setCopiedId(productId);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === productId ? null : curr));
    }, 1500);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const activeCategoryMeta =
    categoryFilter === 'all'
      ? null
      : PRODUCT_CATEGORIES.find((c) => c.id === categoryFilter) ?? null;

  return (
    <div className="space-y-14 pb-20">
      {/* Section 1: Colourful Artisan Prism Hero */}
      <section className="prism-hero-surface border-b border-[var(--hero-border)] bg-[var(--hero-bg)] text-[var(--hero-text)]">
        <div className="mx-auto max-w-6xl px-6 py-14 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-center lg:col-span-7"
            >
              <p className="text-xs font-semibold text-[var(--accent-text)]">
                CraftLoom Marketplace · Verified Creators · AI Gift Finder · Live Offers
              </p>
              <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.4rem,4.4vw,3.75rem)] leading-[1.06] font-bold tracking-[-0.03em] text-[var(--hero-text)]">
                Buy &amp; Sell Handmade{' '}
                <span className="prism-gradient-text">Art, Doodles &amp; Crafts</span>{' '}
                Directly
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--hero-subtext)]">
                A bright, colourful home for every kind of maker—browse doodles, paintings, sketches,
                pottery, paper crafts, resin decor, and dried goods from verified creators. Buy right
                away, send your own price offer, or ask our AI Art Finder for personalized picks.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#browse-categories"
                  className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] whitespace-nowrap shrink-0"
                >
                  Browse Categories
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#ai-art-finder"
                  className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--pop)] px-5 py-3 text-sm font-semibold text-[var(--pop-ink)] hover:bg-[var(--pop-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pop)] whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Try AI Art Finder
                </a>
                <button
                  type="button"
                  onClick={() => onNavigateTab('custom')}
                  className="soothing-btn inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--pop)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] whitespace-nowrap shrink-0"
                >
                  <Palette className="h-4 w-4 text-[var(--pop-text)]" aria-hidden="true" />
                  Request Custom Art
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <button
                type="button"
                onClick={() => {
                  if (featuredCraftProduct) onSelectProduct(featuredCraftProduct);
                }}
                className="soothing-hero-frame group relative block h-full min-h-[300px] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {!heroImgFailed ? (
                  <img
                    src={HERO_CRAFT_IMAGE}
                    alt="Curated handmade botanical resin tray, solid teak framed pressed-flower wall art, ceramic vases, and beeswax candles on an artisan walnut table"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <ProductVisual
                    artwork="craft_resin_tray"
                    title="Art & Craft Collection"
                    className="h-full w-full"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5">
                  <p className="font-mono text-xs font-medium text-amber-300 tabular-nums">
                    Featured · Verified Creator · 4.9 ★ (64 reviews)
                  </p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    Pressed Marigold &amp; Fern Resin Tray
                  </p>
                  <p className="mt-0.5 text-xs text-white/85">
                    Kala &amp; Petal Studio · Ask ₹1,250 · Offer from ₹980
                  </p>
                </div>
              </button>
            </motion.div>
          </div>
        </div>

        {/* Full-width 4-column colourful proof strip */}
        <div className="border-t border-[var(--hero-border)] bg-[var(--hero-strip-bg)]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-[var(--hero-border)] px-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-5 sm:pr-6">
              <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums">
                {summary ? `${summary.totalProducts} Items` : `${products.length} Items`}
              </p>
              <p className="mt-1 text-xs text-[var(--hero-muted)]">
                Doodles, art, crafts &amp; dried goods
              </p>
            </div>
            <div className="py-5 sm:px-6">
              <p className="font-mono text-2xl font-bold text-[var(--pop-text)] tabular-nums">
                {PRODUCT_CATEGORIES.length} Categories
              </p>
              <p className="mt-1 text-xs text-[var(--hero-muted)]">
                Organized simply by art &amp; craft style
              </p>
            </div>
            <div className="py-5 sm:px-6">
              <p className="font-mono text-2xl font-bold text-[var(--verified-text)] tabular-nums">
                {summary ? `${summary.openBidListings} Open` : '15 Open'}
              </p>
              <p className="mt-1 text-xs text-[var(--hero-muted)]">
                Items where you can send a price offer
              </p>
            </div>
            <div className="py-5 sm:pl-6">
              <p className="font-mono text-2xl font-bold text-[var(--star-text)] tabular-nums">
                4.9 ★ Rated
              </p>
              <p className="mt-1 text-xs text-[var(--hero-muted)]">
                From {summary ? summary.activeSellers : 16} verified local makers
              </p>
            </div>
          </div>
        </div>

        {/* Colourful Studio Marquee Strip */}
        <div
          aria-hidden="true"
          className="overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-2.5 text-[var(--text-secondary)]"
        >
          <div className="marquee-track">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span
                key={idx}
                className="mx-5 inline-flex items-center gap-5 text-xs font-medium whitespace-nowrap"
              >
                <span>{item}</span>
                <span className="text-[var(--pop-text)]">·</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Browse by Art & Craft Category */}
      <section id="browse-categories" className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[var(--accent-text)]">
              Shop by Category
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Explore Every Form of Art &amp; Craft
            </h2>
          </div>
          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className="self-start text-xs font-semibold text-[var(--accent-text)] underline underline-offset-4 hover:opacity-80 sm:self-auto"
            >
              Show all categories ({products.length})
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            aria-pressed={categoryFilter === 'all'}
            className={`soothing-card rounded-xl border p-4 text-left transition-colors ${
              categoryFilter === 'all'
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-base font-semibold">All Art &amp; Goods</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  categoryFilter === 'all' ? 'opacity-85' : 'text-[var(--text-muted)]'
                }`}
              >
                {categoryCounts.all ?? 0}
              </span>
            </div>
            <p
              className={`mt-1 text-xs leading-snug ${
                categoryFilter === 'all' ? 'opacity-90' : 'text-[var(--text-secondary)]'
              }`}
            >
              See every handmade item in one place
            </p>
          </button>

          {PRODUCT_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            const count = categoryCounts[cat.id] ?? 0;
            const swatch = CATEGORY_SWATCHES[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  const el = document.getElementById('product-catalog');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                aria-pressed={active}
                className={`soothing-card relative overflow-hidden rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{ backgroundColor: active ? 'rgba(255,255,255,0.55)' : swatch }}
                />
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-base font-semibold">{cat.label}</span>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      active ? 'opacity-90' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs leading-snug ${
                    active ? 'opacity-90' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {cat.shortDesc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2.5: AI Art & Gift Finder */}
      <section id="ai-art-finder" className="mx-auto max-w-6xl scroll-mt-20 px-6">
        <div className="prism-ai-surface rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI Art &amp; Gift Finder
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
                Tell Us What You Want &amp; Let AI Pick Handmade Matches
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Describe an occasion, room style, art vibe, or budget in plain words and get instant
                picks with fair offer tips.
              </p>
            </div>
            {aiResult && (
              <button
                type="button"
                onClick={() => {
                  setAiResult(null);
                  setAiError(null);
                }}
                className="self-start text-xs font-semibold text-[var(--text-muted)] underline underline-offset-4 hover:text-[var(--text-primary)] lg:self-auto"
              >
                Clear AI picks
              </button>
            )}
          </div>

          <form onSubmit={handleAiFinderSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="e.g., Colorful handmade birthday gift under ₹900 for an art lover..."
              className="flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="soothing-btn inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Finding Matches...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Ask AI
                </>
              )}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">Try:</span>
            {AI_STARTER_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={aiLoading}
                onClick={() => {
                  setAiQuery(sample);
                  void runAiFinder(sample);
                }}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                {sample}
              </button>
            ))}
          </div>

          {aiError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-medium text-[var(--danger-text)]"
            >
              {aiError}
            </div>
          )}

          {aiResult && (
            <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {aiResult.headline}
              </p>
              {aiResult.recommendations.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  No close catalog match found for that request — try describing another art style or
                  budget.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {aiResult.recommendations.map((rec) => {
                    const matched = products.find((p) => p.id === rec.productId);
                    if (!matched) return null;
                    const unit = matched.pricingUnit === 'per_piece' ? 'pc' : 'kg';
                    return (
                      <button
                        key={rec.productId}
                        type="button"
                        onClick={() => onSelectProduct(matched)}
                        className="soothing-card flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-left hover:border-[var(--accent)]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[var(--accent-text)]">
                              {getCategoryLabel(matched.category)}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[var(--star-text)] tabular-nums">
                              <Star
                                className="h-3.5 w-3.5 fill-[var(--star-fill)] text-[var(--star-fill)]"
                                aria-hidden="true"
                              />
                              {(matched.rating ?? 4.9).toFixed(1)}
                            </span>
                          </div>
                          <p className="mt-1.5 font-display text-base font-bold text-[var(--text-primary)]">
                            {matched.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {rec.reason}
                          </p>
                        </div>
                        <div className="mt-4 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                          <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                            {formatInr(matched.pricePerKg)}/{unit}
                          </span>
                          {rec.suggestedOfferPrice ? (
                            <span className="font-mono font-semibold text-[var(--pop-text)] tabular-nums">
                              AI Offer Tip: {formatInr(rec.suggestedOfferPrice)}
                            </span>
                          ) : (
                            <span className="font-semibold text-[var(--accent-text)]">
                              View Item →
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Product Catalog */}
      <section id="product-catalog" className="mx-auto max-w-6xl scroll-mt-20 px-6">
        <div className="flex flex-col justify-between gap-6 border-b border-[var(--border-subtle)] pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-medium text-[var(--accent-text)]">
              {activeCategoryMeta
                ? `Category · ${activeCategoryMeta.label}`
                : 'All Categories · Buy Now or Send an Offer'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {activeCategoryMeta ? activeCategoryMeta.label : 'All Handmade Art & Goods'}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              {activeCategoryMeta
                ? `${activeCategoryMeta.shortDesc}. Buy at the listed price or tap any item to send your own offer.`
                : 'Save items you like, share links with friends, buy right away, or tap any item to send a price offer to the maker.'}
            </p>
          </div>
          <p className="font-mono text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
            Showing {filteredProducts.length} of {products.length} items
          </p>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Simple Category Dropdown for Quick Switching */}
            <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-muted)]">Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | ProductCategory)}
                className="bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">All Categories ({products.length})</option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label} ({categoryCounts[cat.id] ?? 0})
                  </option>
                ))}
              </select>
            </label>

            {/* Seller Type Filter */}
            <div
              role="group"
              aria-label="Filter by seller type"
              className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
            >
              {(
                [
                  { id: 'all', label: 'All Sellers' },
                  { id: 'direct', label: 'Direct' },
                  { id: 'dropship', label: 'Dropship' },
                ] as const
              ).map((channel) => {
                const active = fulfillmentFilter === channel.id;
                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => setFulfillmentFilter(channel.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--solid)] text-[var(--solid-ink)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {channel.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setBidsOnly((prev) => !prev)}
              aria-pressed={bidsOnly}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                bidsOnly
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
              Accepts Offers
            </button>

            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              aria-pressed={savedOnly}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                savedOnly
                  ? 'border-[var(--pop)] bg-[var(--pop)] text-[var(--pop-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--pop)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span className="tabular-nums">Saved ({savedIds.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative flex-1 sm:w-56 sm:flex-none">
              <span className="sr-only">Search art, doodles, crafts, or sellers</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doodles, pottery, art..."
                className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-2 pr-4 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--border-strong)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </label>

            <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="sr-only">Sort products</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] focus:outline-none"
              >
                <option value="featured">Sort: Featured</option>
                <option value="rating_desc">Sort: Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="stock_desc">Most Available</option>
              </select>
            </label>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="aspect-4/3 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
                <div className="mt-4 h-3 w-1/2 animate-pulse rounded bg-[var(--bg-subtle)]" />
                <div className="mt-2.5 h-5 w-4/5 animate-pulse rounded bg-[var(--bg-subtle)]" />
                <div className="mt-4 h-9 w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center">
            <p className="font-display text-xl font-semibold text-[var(--text-primary)]">
              {savedOnly ? 'No saved items yet' : 'No matching listings found'}
            </p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {savedOnly
                ? 'Tap the heart icon on any art, craft, or dried product to bookmark it here.'
                : 'Try clearing your search or switching filters to browse all art, craft, and dried listings.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setFulfillmentFilter('all');
                setBidsOnly(false);
                setSavedOnly(false);
                setSearchQuery('');
              }}
              className="soothing-btn mt-5 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const isPiece = product.pricingUnit === 'per_piece';
              const displayUnitPrice = isPiece
                ? product.pricePerKg
                : calculatePackUnitPrice(product.pricePerKg, 250, 'per_kg');
              const outOfStock = isPiece ? product.stockKg < 1 : product.stockKg < 0.25;
              const isJustAdded = justAddedId === product.id;
              const isSaved = savedIds.includes(product.id);
              const isCopied = copiedId === product.id;

              const activeBids = (product.bids ?? []).filter(
                (b) => b.status === 'pending' || b.status === 'accepted',
              );
              const acceptedBidCount = (product.bids ?? []).filter(
                (b) => b.status === 'accepted',
              ).length;
              const topOffer = activeBids.reduce(
                (max, bid) => Math.max(max, bid.offeredBaseRate),
                0,
              );

              return (
                <article
                  key={product.id}
                  className="soothing-card group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                    >
                      <ProductVisual
                        artwork={product.artwork}
                        imageUrl={product.imageUrl}
                        title={product.title}
                        batchCode={product.batchCode}
                        fulfillmentLabel={
                          product.fulfillmentType === 'dropship'
                            ? 'Dropship'
                            : isPiece
                              ? 'Studio Piece'
                              : 'Direct Batch'
                        }
                        className="aspect-4/3 w-full"
                      />
                    </button>

                    {/* Functional Save & Share Controls */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={isSaved ? `Unsave ${product.title}` : `Save ${product.title}`}
                        aria-pressed={isSaved}
                        onClick={() => onToggleSave(product.id)}
                        className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xs transition-colors ${
                          isSaved
                            ? 'border-[var(--pop)] bg-[var(--pop)] text-[var(--pop-ink)]'
                            : 'border-black/10 bg-white/90 text-[#111111] hover:border-[var(--pop)] hover:text-[var(--pop)]'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Copy share link for ${product.title}`}
                        onClick={() => void handleShareDrop(product.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/90 text-[#111111] backdrop-blur-xs transition-colors hover:border-[#111111]"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-[var(--positive)]" aria-hidden="true" />
                        ) : (
                          <Share2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs text-[var(--text-muted)]">
                      <span
                        className="font-semibold"
                        style={{ color: CATEGORY_SWATCHES[product.category] }}
                      >
                        {getCategoryLabel(product.category)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{product.formFactor}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          product.fulfillmentType === 'dropship'
                            ? 'font-semibold text-[var(--pop-text)]'
                            : 'font-semibold text-[var(--positive)]'
                        }
                      >
                        {product.fulfillmentType === 'dropship' ? 'Dropship' : 'Direct'}
                      </span>
                    </p>

                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="mt-2 text-left font-display text-lg leading-snug font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-text)]"
                    >
                      {product.title}
                    </button>

                    {/* Maker Name (clickable to Seller Profile) + Verified Creator Badge */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenSellerProfile(product.storefrontName)}
                        className="text-left text-[var(--text-secondary)] underline decoration-transparent underline-offset-4 transition-colors hover:text-[var(--accent-text)] hover:decoration-[var(--accent)]"
                      >
                        {product.sellerName} · {product.storefrontName}
                      </button>
                      {product.verifiedCreator !== false && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--verified-text)]">
                          <BadgeCheck
                            className="h-3.5 w-3.5 shrink-0 text-[var(--verified)]"
                            aria-hidden="true"
                          />
                          Verified Creator
                        </span>
                      )}
                    </div>

                    {/* Review Star Ratings */}
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`Rated ${(product.rating ?? 4.9).toFixed(1)} out of 5 stars`}
                      >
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
                              aria-hidden="true"
                            />
                          );
                        })}
                      </div>
                      <span className="font-mono font-semibold text-[var(--star-text)] tabular-nums">
                        {(product.rating ?? 4.9).toFixed(1)}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        {(product.reviewCount ?? 0) > 0
                          ? `(${product.reviewCount} reviews)`
                          : '(New creator)'}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      {product.allowBids ? (
                        <>
                          <span className="font-semibold text-[var(--pop-text)]">Bids Open</span>
                          {' · '}
                          <span className="font-mono tabular-nums">
                            {topOffer > 0
                              ? `Top ${formatInr(topOffer)}/${isPiece ? 'pc' : 'kg'}`
                              : `Min ${formatInr(product.minBidPrice)}/${isPiece ? 'pc' : 'kg'}`}
                          </span>
                          {activeBids.length > 0 && (
                            <span className="font-mono tabular-nums">
                              {' · '}
                              {activeBids.length} {activeBids.length === 1 ? 'offer' : 'offers'}
                              {acceptedBidCount > 0 ? ' (Accepted)' : ''}
                            </span>
                          )}
                        </>
                      ) : (
                        <span>
                          Fixed Price ·{' '}
                          {product.fulfillmentType === 'dropship' && product.supplierHubName
                            ? `Fulfilled by ${product.supplierHubName}`
                            : product.village}
                        </span>
                      )}
                    </p>

                    <div className="mt-auto pt-5">
                      <div className="flex items-end justify-between border-t border-[var(--border-subtle)] pt-4">
                        <div>
                          <p className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                            {formatInr(displayUnitPrice)}{' '}
                            <span className="font-sans text-xs font-normal text-[var(--text-muted)]">
                              {isPiece ? '/ piece' : '/ 250g'}
                            </span>
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                            {isPiece
                              ? outOfStock
                                ? 'Sold Out'
                                : `${product.stockKg} pcs left`
                              : `${formatInr(product.pricePerKg)}/kg · ${
                                  outOfStock ? 'Sold Out' : `${product.stockKg} kg left`
                                }`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="rounded-full border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
                          >
                            {product.allowBids ? 'Bid / View' : 'Details'}
                          </button>
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => handleQuickAddClick(product)}
                            className={`soothing-btn rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              outOfStock
                                ? 'cursor-not-allowed bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                                : isJustAdded
                                  ? 'bg-[var(--positive)] text-[var(--positive-ink)]'
                                  : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
                            }`}
                          >
                            {outOfStock
                              ? 'Sold Out'
                              : isJustAdded
                                ? 'Added'
                                : isPiece
                                  ? 'Buy 1 pc'
                                  : 'Add 250g'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: How Selling Works (Simple Language) */}
      <section className="mx-auto max-w-6xl px-6">
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="grid items-stretch lg:grid-cols-12">
            <div className="flex flex-col justify-between p-8 lg:col-span-7 lg:p-12">
              <div>
                <p className="text-xs font-medium text-[var(--accent-text)]">
                  Sell on CraftLoom · Simple for Everyone
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Share Your Art. Accept Fair Offers. Get Paid Easily.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Whether you draw doodles, paint canvases, make clay mugs, fold greeting cards, or
                  pack dried goods—you can post your item with a photo or dropship ready pieces in
                  just a few simple steps.
                </p>

                <ol className="mt-8 grid gap-6 sm:grid-cols-2">
                  {[
                    {
                      num: '01',
                      title: 'Add Your Item & Photo',
                      desc: 'Pick a category like Doodles, Paintings, or Pottery, upload a clear photo, and enter how many pieces you have.',
                    },
                    {
                      num: '02',
                      title: 'Set Price & Lowest Offer',
                      desc: 'Choose a fixed price or let shoppers send their own price offers above your lowest amount.',
                    },
                    {
                      num: '03',
                      title: 'Say Yes to Good Offers',
                      desc: 'Check buyer offers in Bids & Inventory and accept any price you like with one tap.',
                    },
                    {
                      num: '04',
                      title: 'Safe Direct Payments',
                      desc: 'Buyers pay via UPI, Card, NetBanking, or Cash on Delivery, and your earnings go straight to your account.',
                    },
                  ].map((step) => (
                    <li key={step.num} className="border-t border-[var(--border-subtle)] pt-4">
                      <p className="font-mono text-xs font-semibold text-[var(--accent-text)] tabular-nums">
                        {step.num}
                      </p>
                      <h3 className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {step.desc}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-6">
                <button
                  type="button"
                  onClick={() => onNavigateTab('list')}
                  className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
                >
                  Sell Your Product
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('bids')}
                  className="text-sm font-semibold text-[var(--text-primary)] underline decoration-[var(--border-strong)] decoration-1 underline-offset-4 hover:decoration-[var(--text-primary)] whitespace-nowrap shrink-0"
                >
                  See Incoming Offers
                </button>
              </div>
            </div>

            <div className="relative min-h-[320px] lg:col-span-5">
              {!storyImgFailed ? (
                <img
                  src={WORKSHOP_STORY_IMAGE}
                  alt="Artisan craft workbench with pressed botanical flowers, handmade paper, paintbrushes, brass scissors, and kraft-wrapped craft parcels ready to ship"
                  referrerPolicy="no-referrer"
                  onError={() => setStoryImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ProductVisual
                  artwork="craft_framed_art"
                  title="Artisan Craft Studio"
                  className="h-full w-full"
                />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-6 text-white">
                <p className="text-xs font-medium text-white/80">
                  Independent Studios &amp; Local Makers
                </p>
                <p className="mt-1 text-sm font-medium text-white">
                  Packed by hand, shipped direct to buyers with transparent automatic settlement
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
