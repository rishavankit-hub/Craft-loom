import {
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Package,
  Sparkles,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, type DragEvent, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_MAP,
  PRODUCT_CATEGORIES,
  getCategoryLabel,
  isArtCategory,
} from '../data/categories.ts';
import { calculatePayoutBreakdown, CAPACITY_TIER_LABELS } from '../data/seedCatalog.ts';
import type {
  AiListingDraftResponse,
  ArtworkPreset,
  CapacityTier,
  FulfillmentType,
  MarketplaceSummary,
  ParticipationPath,
  PricingUnit,
  Product,
  ProductCategory,
  ProductFormFactor,
  SellerSocialLinks,
} from '../types.ts';
import { formatInr, formatInrExact } from '../utils/formatters.ts';
import { SOCIAL_PLATFORM_META, sanitizeSafeHttpUrl } from '../utils/safeUrl.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface FarmerPortalViewProps {
  products: Product[];
  summary: MarketplaceSummary | null;
  onProductCreated: (product: Product) => void;
  onViewMarketplace: () => void;
  onOpenBidsDashboard: () => void;
}

const ARTWORK_OPTIONS: { id: ArtworkPreset; label: string; category: ProductCategory }[] = [
  { id: 'art_doodle', label: 'Doodle Art Sheet (Artwork)', category: 'doodles' },
  { id: 'art_painting', label: 'Watercolor Landscape Painting (Artwork)', category: 'paintings' },
  { id: 'art_sketch', label: 'Pencil & Charcoal Sketch (Artwork)', category: 'sketches' },
  { id: 'art_pottery', label: 'Handmade Clay Mug & Vase (Artwork)', category: 'clay_pottery' },
  { id: 'art_paper_craft', label: 'Origami & Handmade Cards (Artwork)', category: 'paper_craft' },
  { id: 'art_embroidery', label: 'Botanical Embroidery Hoop (Artwork)', category: 'textile_art' },
  { id: 'art_poster_print', label: 'Minimalist Wall Art Print (Artwork)', category: 'digital_prints' },
  { id: 'craft_resin_tray', label: 'Resin Botanical Tray (Photo)', category: 'art_craft' },
  { id: 'craft_framed_art', label: 'Framed Botanical Wall Art (Photo)', category: 'art_craft' },
  { id: 'craft_botanical_candle', label: 'Dried Rose Beeswax Candles (Photo)', category: 'art_craft' },
  { id: 'photo_harvest', label: 'Artisan Craft Workbench (Photo)', category: 'art_craft' },
  { id: 'botanical_marigold', label: 'Pressed Marigold Print', category: 'flower' },
  { id: 'botanical_rose_hibiscus', label: 'Hibiscus & Rose Print', category: 'flower' },
  { id: 'botanical_jasmine', label: 'Pressed Jasmine Print', category: 'flower' },
  { id: 'photo_tomatoes', label: 'Sun-Dried Tomatoes (Photo)', category: 'food' },
  { id: 'botanical_tomato_powder', label: 'Tomato Powder Print', category: 'food' },
  { id: 'botanical_onion', label: 'Red Onion Flakes Print', category: 'food' },
  { id: 'botanical_potato', label: 'Potato Slices Print', category: 'food' },
  { id: 'botanical_herbs', label: 'Mint & Curry Herbs Print', category: 'food' },
];

const QUICK_PRESETS = [
  {
    label: 'Doodle Art',
    title: 'Hand-Drawn Ink Doodle Art Sheet',
    category: 'doodles' as ProductCategory,
    formFactor: 'Doodle Art' as ProductFormFactor,
    pricingUnit: 'per_piece' as PricingUnit,
    freshBenchmarkPerKg: 90,
    dryingYieldPct: 100,
    pricePerKg: 350,
    minBidPrice: 280,
    moistureSpecPct: 0,
    stockKg: 15,
    artwork: 'art_doodle' as ArtworkPreset,
  },
  {
    label: 'Watercolor Painting',
    title: 'Misty Morning Hills Watercolor Painting',
    category: 'paintings' as ProductCategory,
    formFactor: 'Painting' as ProductFormFactor,
    pricingUnit: 'per_piece' as PricingUnit,
    freshBenchmarkPerKg: 280,
    dryingYieldPct: 100,
    pricePerKg: 1150,
    minBidPrice: 920,
    moistureSpecPct: 0,
    stockKg: 5,
    artwork: 'art_painting' as ArtworkPreset,
  },
  {
    label: 'Clay Mug & Vase',
    title: 'Handmade Speckled Clay Mug & Mini Vase',
    category: 'clay_pottery' as ProductCategory,
    formFactor: 'Clay & Pottery' as ProductFormFactor,
    pricingUnit: 'per_piece' as PricingUnit,
    freshBenchmarkPerKg: 240,
    dryingYieldPct: 100,
    pricePerKg: 890,
    minBidPrice: 720,
    moistureSpecPct: 0,
    stockKg: 10,
    artwork: 'art_pottery' as ArtworkPreset,
  },
  {
    label: 'Embroidery Hoop',
    title: 'Hand-Stitched Eucalyptus Embroidery Hoop',
    category: 'textile_art' as ProductCategory,
    formFactor: 'Embroidery & Thread' as ProductFormFactor,
    pricingUnit: 'per_piece' as PricingUnit,
    freshBenchmarkPerKg: 145,
    dryingYieldPct: 100,
    pricePerKg: 580,
    minBidPrice: 460,
    moistureSpecPct: 0,
    stockKg: 12,
    artwork: 'art_embroidery' as ArtworkPreset,
  },
  {
    label: 'Resin Tray',
    title: 'Pressed Marigold & Fern Resin Tray',
    category: 'art_craft' as ProductCategory,
    formFactor: 'Resin Craft' as ProductFormFactor,
    pricingUnit: 'per_piece' as PricingUnit,
    freshBenchmarkPerKg: 320,
    dryingYieldPct: 100,
    pricePerKg: 1250,
    minBidPrice: 980,
    moistureSpecPct: 0,
    stockKg: 12,
    artwork: 'craft_resin_tray' as ArtworkPreset,
  },
  {
    label: 'Sun-Dried Tomatoes',
    title: 'Sun-Dried Desi Tomato Slices',
    category: 'food' as ProductCategory,
    formFactor: 'Slices' as ProductFormFactor,
    pricingUnit: 'per_kg' as PricingUnit,
    freshBenchmarkPerKg: 24.28,
    dryingYieldPct: 7.5,
    pricePerKg: 450,
    minBidPrice: 380,
    moistureSpecPct: 8.0,
    stockKg: 30,
    artwork: 'photo_tomatoes' as ArtworkPreset,
  },
];

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none';

export function FarmerPortalView({
  products,
  summary,
  onProductCreated,
  onViewMarketplace,
  onOpenBidsDashboard,
}: FarmerPortalViewProps) {
  const [sellerMode, setSellerMode] = useState<FulfillmentType>('direct');
  const [pricingUnit, setPricingUnit] = useState<PricingUnit>('per_piece');

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<ProductCategory>('art_craft');
  const [formFactor, setFormFactor] = useState<ProductFormFactor>('Resin Craft');
  const [capacityTier, setCapacityTier] = useState<CapacityTier>('starter');
  const [participationPath, setParticipationPath] =
    useState<ParticipationPath>('owner_operated');
  const [pricePerKg, setPricePerKg] = useState<number>(950);
  const [allowBids, setAllowBids] = useState<boolean>(true);
  const [minBidPrice, setMinBidPrice] = useState<number>(760);
  const [freshBenchmarkPerKg, setFreshBenchmarkPerKg] = useState<number>(280);
  const [dryingYieldPct, setDryingYieldPct] = useState<number>(100);
  const [moistureSpecPct, setMoistureSpecPct] = useState<number>(4.5);
  const [stockKg, setStockKg] = useState<number>(12);
  const [sellerName, setSellerName] = useState('');
  const [storefrontName, setStorefrontName] = useState('');
  const [village, setVillage] = useState('Ranchi');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [socialLinks, setSocialLinks] = useState<SellerSocialLinks>({
    instagram: '',
    facebook: '',
    youtube: '',
    pinterest: '',
    website: '',
  });
  const [batchCode, setBatchCode] = useState(`ART-${new Date().getDate()}01`);
  const [description, setDescription] = useState('');
  const [artwork, setArtwork] = useState<ArtworkPreset>('craft_resin_tray');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadedImageMeta, setUploadedImageMeta] = useState<{
    name: string;
    sizeKb: number;
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const directSupplierPool = useMemo(
    () => products.filter((p) => p.fulfillmentType === 'direct' && p.stockKg >= 1),
    [products],
  );
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    () => directSupplierPool[0]?.id ?? '',
  );
  const [customSupplierName, setCustomSupplierName] = useState('');
  const [customWholesalePerKg, setCustomWholesalePerKg] = useState<number>(360);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdBanner, setCreatedBanner] = useState<Product | null>(null);

  // AI Listing Helper state
  const [aiIdea, setAiIdea] = useState('');
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiDraftError, setAiDraftError] = useState<string | null>(null);
  const [aiDraftApplied, setAiDraftApplied] = useState(false);

  const selectedSource = directSupplierPool.find((p) => p.id === selectedSourceId) ?? null;
  const isPiece = pricingUnit === 'per_piece';
  const unitSuffix = isPiece ? 'pc' : 'kg';

  const effectiveWholesalePerKg =
    sellerMode === 'dropship'
      ? selectedSource
        ? selectedSource.supplierWholesalePerKg ?? Math.round(selectedSource.pricePerKg * 0.8)
        : customWholesalePerKg
      : Math.round(pricePerKg * 0.8);

  const effectiveStockKg =
    sellerMode === 'dropship' && selectedSource ? selectedSource.stockKg : stockKg;

  const handlePriceChange = (nextPrice: number) => {
    setPricePerKg(nextPrice);
    if (minBidPrice >= nextPrice || minBidPrice <= 0) {
      setMinBidPrice(Math.max(20, Math.round(nextPrice * 0.8)));
    }
  };

  const handleCategoryChange = (nextCategory: ProductCategory) => {
    setCategory(nextCategory);
    const meta = CATEGORY_MAP[nextCategory];
    if (meta) {
      setPricingUnit(meta.defaultUnit);
      setFormFactor(meta.defaultFormFactor);
      setArtwork(meta.defaultArtwork);
      if (meta.isArt && nextCategory !== 'flower') {
        setDryingYieldPct(100);
        setMoistureSpecPct(0);
      }
    }
  };

  const switchMode = (mode: FulfillmentType) => {
    setSellerMode(mode);
    setErrorMsg(null);
    if (mode === 'dropship') {
      const first = directSupplierPool[0];
      if (first) {
        selectSupplierSku(first);
      } else {
        setBatchCode(`DSP-${Math.floor(100 + Math.random() * 899)}`);
      }
    } else {
      setCategory('doodles');
      setPricingUnit('per_piece');
      setFormFactor('Doodle Art');
      setArtwork('art_doodle');
      setPricePerKg(450);
      setMinBidPrice(360);
      setStockKg(12);
      setBatchCode(`ART-${Math.floor(100 + Math.random() * 899)}`);
    }
  };

  const selectSupplierSku = (supplier: Product) => {
    const wholesale = supplier.supplierWholesalePerKg ?? Math.round(supplier.pricePerKg * 0.8);
    const suggestedRetail = Math.round((wholesale * 1.32) / 10) * 10;
    const suggestedFloor = Math.max(
      Math.ceil(wholesale * 1.06),
      Math.round(suggestedRetail * 0.85),
    );
    setSelectedSourceId(supplier.id);
    setTitle(`${supplier.title} — Direct Edition`);
    setSubtitle(`Fulfilled direct from ${supplier.storefrontName}`);
    setCategory(supplier.category);
    setPricingUnit(supplier.pricingUnit);
    setFormFactor(supplier.formFactor);
    setPricePerKg(suggestedRetail);
    setMinBidPrice(suggestedFloor);
    setFreshBenchmarkPerKg(supplier.freshBenchmarkPerKg);
    setDryingYieldPct(supplier.dryingYieldPct);
    setMoistureSpecPct(supplier.moistureSpecPct);
    setArtwork(supplier.artwork);
    setUploadedImageUrl(supplier.imageUrl ?? null);
    setUploadedImageMeta(
      supplier.imageUrl ? { name: `${supplier.storefrontName} photo`, sizeKb: 0 } : null,
    );
    setCapacityTier(supplier.capacityTier);
    setBatchCode(`DSP-${supplier.batchCode.slice(-3)}`);
  };

  const applyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    setTitle(preset.title);
    setCategory(preset.category);
    setFormFactor(preset.formFactor);
    setPricingUnit(preset.pricingUnit);
    setFreshBenchmarkPerKg(preset.freshBenchmarkPerKg);
    setDryingYieldPct(preset.dryingYieldPct);
    setPricePerKg(preset.pricePerKg);
    setMinBidPrice(preset.minBidPrice);
    setMoistureSpecPct(preset.moistureSpecPct);
    setStockKg(preset.stockKg);
    setArtwork(preset.artwork);
    setUploadedImageUrl(null);
    setUploadedImageMeta(null);
    setUploadError(null);
    setAllowBids(true);
  };

  const handleAiDraftListing = async () => {
    const promptIdea = aiIdea.trim() || title.trim();
    if (promptIdea.length < 3) {
      setAiDraftError('Type a few words about what you made (for example: colorful cat doodle print).');
      return;
    }
    setAiDrafting(true);
    setAiDraftError(null);
    setAiDraftApplied(false);
    try {
      const res = await fetch('/api/ai/listing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: promptIdea,
          category,
          pricingUnit,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiDraftError(data.error || 'Could not draft listing with AI right now.');
        return;
      }
      const draft = data as AiListingDraftResponse;
      if (draft.suggestedCategory && CATEGORY_MAP[draft.suggestedCategory]) {
        handleCategoryChange(draft.suggestedCategory);
      }
      if (draft.title) setTitle(draft.title);
      if (draft.subtitle) setSubtitle(draft.subtitle);
      if (draft.description) setDescription(draft.description);
      if (draft.suggestedPrice) setPricePerKg(draft.suggestedPrice);
      if (draft.suggestedMinBid) setMinBidPrice(draft.suggestedMinBid);
      setAllowBids(true);
      setAiDraftApplied(true);
    } catch {
      setAiDraftError('Network error while drafting with AI. Please try again.');
    } finally {
      setAiDrafting(false);
    }
  };

  const processImageFile = async (file: File) => {
    setUploadError(null);
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type)) {
      setUploadError('Please choose a JPG, PNG, or WebP image file.');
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
          if (typeof reader.result === 'string') {
            resolve(reader.result);
          } else {
            reject(new Error('Could not read file.'));
          }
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
        setUploadError(data.error || 'Could not upload image.');
        return;
      }

      setUploadedImageUrl(data.imageUrl as string);
      setUploadedImageMeta({
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    } catch {
      setUploadError('Upload failed due to a network issue. Please try again.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processImageFile(file);
  };

  const handleImageDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processImageFile(file);
  };

  const handleClearUploadedImage = () => {
    setUploadedImageUrl(null);
    setUploadedImageMeta(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const payoutPerUnit = calculatePayoutBreakdown(
    {
      fulfillmentType: sellerMode,
      participationPath: sellerMode === 'dropship' ? 'dropship_partner' : participationPath,
      pricePerKg,
      supplierWholesalePerKg: effectiveWholesalePerKg,
    },
    pricePerKg,
  );
  const rawInputCostPerUnit =
    !isPiece && dryingYieldPct > 0
      ? freshBenchmarkPerKg / (dryingYieldPct / 100)
      : freshBenchmarkPerKg;

  const handleSubmitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedBanner(null);

    if (allowBids && minBidPrice >= pricePerKg) {
      setErrorMsg('Minimum bid floor must be lower than your asking price.');
      return;
    }

    const cleanedSocialLinks: SellerSocialLinks = {};
    for (const meta of SOCIAL_PLATFORM_META) {
      const raw = (socialLinks[meta.key] ?? '').trim();
      if (raw.length > 0) {
        const safe = sanitizeSafeHttpUrl(raw);
        if (!safe) {
          setErrorMsg(
            `Please enter a valid web link (starting with https://) for ${meta.label}, or leave it blank.`,
          );
          return;
        }
        cleanedSocialLinks[meta.key] = safe;
      }
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fulfillmentType: sellerMode,
          pricingUnit,
          allowBids,
          minBidPrice: allowBids ? minBidPrice : pricePerKg,
          sourceProductId: sellerMode === 'dropship' ? selectedSource?.id || undefined : undefined,
          supplierHubName:
            sellerMode === 'dropship'
              ? selectedSource?.storefrontName || customSupplierName || 'Verified Studio Supplier'
              : undefined,
          supplierWholesalePerKg:
            sellerMode === 'dropship' ? effectiveWholesalePerKg : undefined,
          title,
          subtitle,
          category,
          formFactor,
          capacityTier,
          participationPath: sellerMode === 'dropship' ? 'dropship_partner' : participationPath,
          pricePerKg,
          freshBenchmarkPerKg,
          dryingYieldPct,
          moistureSpecPct,
          stockKg: effectiveStockKg,
          sellerName,
          storefrontName,
          village,
          payoutAccount,
          batchCode,
          description,
          artwork,
          imageUrl: uploadedImageUrl || undefined,
          socialLinks:
            Object.keys(cleanedSocialLinks).length > 0 ? cleanedSocialLinks : undefined,
          buyerUses: isArtCategory(category)
            ? ['Home & room decor', 'Gifts for family & friends']
            : ['Home cooking', 'Daily kitchen pantry'],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not publish listing.');
        return;
      }

      const created = data.product as Product;
      onProductCreated(created);
      setCreatedBanner(created);
      setTitle('');
      setSubtitle('');
      setDescription('');
      setUploadedImageUrl(null);
      setUploadedImageMeta(null);
      setUploadError(null);
      setBatchCode(
        `${sellerMode === 'dropship' ? 'DSP' : isPiece ? 'ART' : 'RNC'}-${Math.floor(100 + Math.random() * 899)}`,
      );
    } catch {
      setErrorMsg('Network error while saving your listing. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-6 py-12 pb-20">
      {/* Header */}
      <section className="border-b border-[var(--border-subtle)] pb-8">
        <p className="text-xs font-medium text-[var(--accent-text)]">
          Sell on CraftLoom · Simple &amp; Direct
        </p>
        <div className="mt-2 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              List Your Art or Craft in Minutes
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Sell doodles, paintings, sketches, pottery, paper crafts, embroidery, resin decor, or
              dried goods. Upload a photo, set your price, and let buyers send fair offers.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenBidsDashboard}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            Check Buyer Offers
            {summary && summary.pendingBidsCount > 0 ? ` (${summary.pendingBidsCount} pending)` : ''}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => switchMode('direct')}
            className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-colors ${
              sellerMode === 'direct'
                ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <Package className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Sell Your Own Item (Direct)</p>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  sellerMode === 'direct' ? 'opacity-80' : 'text-[var(--text-secondary)]'
                }`}
              >
                Post your own doodles, paintings, sketches, pottery, crafts, or dried items with
                your photo and price.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => switchMode('dropship')}
            className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition-colors ${
              sellerMode === 'dropship'
                ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <Store className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Dropship Direct (Zero Inventory Needed)</p>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  sellerMode === 'dropship' ? 'opacity-80' : 'text-[var(--text-secondary)]'
                }`}
              >
                Pick a ready craft or dried SKU from an existing creator, set your retail price and
                offer floor, and earn automatic margin while the supplier ships.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Listing Form + Live Preview & Profit Calculator */}
      <section className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {createdBanner && (
            <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--positive)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Published to Storefront: {createdBanner.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {formatInr(createdBanner.pricePerKg)}/
                    {createdBanner.pricingUnit === 'per_piece' ? 'piece' : 'kg'}
                    {createdBanner.allowBids
                      ? ` · Bidding open from ${formatInr(createdBanner.minBidPrice)}`
                      : ' · Fixed price'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onViewMarketplace}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--solid)] px-4 py-2 text-xs font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] whitespace-nowrap shrink-0"
              >
                View Live Listing
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-medium text-[var(--danger-text)]"
            >
              {errorMsg}
            </div>
          )}

          {sellerMode === 'dropship' ? (
            <div className="mb-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Step 1: Pick a Verified Product to Dropship
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedSourceId('')}
                  className={`text-xs font-medium ${
                    selectedSourceId === ''
                      ? 'text-[var(--accent-text)] underline underline-offset-4'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Use Custom Supplier
                </button>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {directSupplierPool.slice(0, 6).map((supplier) => {
                  const wholesale =
                    supplier.supplierWholesalePerKg ?? Math.round(supplier.pricePerKg * 0.8);
                  const active = selectedSourceId === supplier.id;
                  const supUnit = supplier.pricingUnit === 'per_piece' ? 'pc' : 'kg';
                  return (
                    <button
                      key={supplier.id}
                      type="button"
                      onClick={() => selectSupplierSku(supplier)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{supplier.title}</p>
                      <p
                        className={`mt-1 text-[11px] ${
                          active ? 'opacity-80' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {supplier.storefrontName} · {supplier.stockKg}{' '}
                        {supplier.pricingUnit === 'per_piece' ? 'pcs' : 'kg'} ready
                      </p>
                      <p
                        className={`mt-1.5 font-mono text-xs font-semibold tabular-nums ${
                          active ? 'opacity-95' : 'text-[var(--accent-text)]'
                        }`}
                      >
                        Wholesale {formatInr(wholesale)}/{supUnit}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mb-6">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Quick-Fill Templates
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* AI Listing Helper Card */}
          <div className="prism-ai-surface mb-6 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI Listing Writer &amp; Price Helper
              </p>
              {aiDraftApplied && (
                <span className="text-xs font-semibold text-[var(--positive)]">
                  Filled form below
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Describe what you made in one quick line and let AI write your title, description,
              category, and fair price.
            </p>
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={aiIdea}
                onChange={(e) => setAiIdea(e.target.value)}
                placeholder="e.g., Hand-drawn colorful coffee & cat doodle art on thick A4 paper"
                className="flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="button"
                disabled={aiDrafting}
                onClick={() => void handleAiDraftListing()}
                className="soothing-btn inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {aiDrafting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Drafting...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Draft with AI
                  </>
                )}
              </button>
            </div>
            {aiDraftError && (
              <p className="mt-2 text-xs font-medium text-[var(--danger-text)]">{aiDraftError}</p>
            )}
          </div>

          <form
            onSubmit={handleSubmitListing}
            className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
          >
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)]">
                Choose Art or Craft Category
              </label>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Pick the category that best matches what you are selling.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PRODUCT_CATEGORIES.map((lane) => (
                  <button
                    key={lane.id}
                    type="button"
                    onClick={() => handleCategoryChange(lane.id)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                      category === lane.id
                        ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {lane.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)]">
                  How Is It Sold?
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'per_piece', label: 'Per Piece' },
                      { id: 'per_kg', label: 'Per kg' },
                    ] as const
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setPricingUnit(u.id)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        pricingUnit === u.id
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="f-form"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Art Style / Type
                </label>
                <select
                  id="f-form"
                  value={formFactor}
                  onChange={(e) => setFormFactor(e.target.value as ProductFormFactor)}
                  className={INPUT_CLASS}
                >
                  {(
                    [
                      'Doodle Art',
                      'Painting',
                      'Pencil Sketch',
                      'Clay & Pottery',
                      'Paper Craft',
                      'Embroidery & Thread',
                      'Poster / Print',
                      'Resin Craft',
                      'Framed Art',
                      'Botanical Decor',
                      'Handcrafted',
                      'Pressed Petals',
                      'Halves',
                      'Flakes',
                      'Slices',
                      'Powder',
                      'Whole Dried',
                      'Curated Pack',
                    ] as const
                  ).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="f-title"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Product Title
              </label>
              <input
                id="f-title"
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isPiece
                    ? 'e.g., Pressed Marigold & Fern Resin Serving Tray'
                    : 'e.g., Pressed Saffron Marigold Craft Petals'
                }
                className={INPUT_CLASS}
              />
            </div>

            {sellerMode === 'dropship' && !selectedSource && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="f-custom-sup"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Fulfillment Supplier / Studio Name
                  </label>
                  <input
                    id="f-custom-sup"
                    required
                    type="text"
                    value={customSupplierName}
                    onChange={(e) => setCustomSupplierName(e.target.value)}
                    placeholder="e.g., Hazaribagh Craft Cooperative"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="f-custom-ws"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Supplier Wholesale Rate (₹ / {unitSuffix})
                  </label>
                  <input
                    id="f-custom-ws"
                    required
                    type="number"
                    min={40}
                    max={15000}
                    value={customWholesalePerKg}
                    onChange={(e) => setCustomWholesalePerKg(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="f-price"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Asking Price (₹ / {unitSuffix})
                </label>
                <input
                  id="f-price"
                  required
                  type="number"
                  min={50}
                  max={25000}
                  value={pricePerKg}
                  onChange={(e) => handlePriceChange(Number(e.target.value))}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="f-stock"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {sellerMode === 'dropship' && selectedSource
                    ? 'Synced Supplier Stock'
                    : isPiece
                      ? 'Available Quantity (Pieces)'
                      : 'Available Stock (kg)'}
                </label>
                <input
                  id="f-stock"
                  required
                  disabled={sellerMode === 'dropship' && Boolean(selectedSource)}
                  type="number"
                  min={1}
                  max={5000}
                  step={isPiece ? '1' : '0.5'}
                  value={effectiveStockKg}
                  onChange={(e) => setStockKg(Number(e.target.value))}
                  className={`${INPUT_CLASS} font-mono disabled:opacity-65`}
                />
              </div>
            </div>

            {/* Bidding Settings Block */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={allowBids}
                    onChange={(e) => setAllowBids(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Allow customers to bid / make a price offer</span>
                </label>
                <span className="font-mono text-[11px] text-[var(--accent-text)]">
                  {allowBids ? 'Negotiation Enabled' : 'Fixed Price Only'}
                </span>
              </div>

              {allowBids && (
                <div className="mt-3 grid items-end gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="f-minbid"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Minimum Bid Floor (₹ / {unitSuffix})
                    </label>
                    <input
                      id="f-minbid"
                      required
                      type="number"
                      min={20}
                      max={Math.max(20, pricePerKg - 5)}
                      value={minBidPrice}
                      onChange={(e) => setMinBidPrice(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    Offers below{' '}
                    <strong className="font-mono text-[var(--text-primary)]">
                      {formatInr(minBidPrice)}/{unitSuffix}
                    </strong>{' '}
                    are declined automatically. Valid offers appear in Bids &amp; Inventory.
                  </p>
                </div>
              )}
            </div>

            {sellerMode === 'direct' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="f-cap"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Seller Scale
                  </label>
                  <select
                    id="f-cap"
                    value={capacityTier}
                    onChange={(e) => setCapacityTier(e.target.value as CapacityTier)}
                    className={INPUT_CLASS}
                  >
                    {(['starter', 'group', 'commercial'] as const).map((tier) => (
                      <option key={tier} value={tier}>
                        {CAPACITY_TIER_LABELS[tier]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="f-path"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Payout Arrangement
                  </label>
                  <select
                    id="f-path"
                    value={participationPath}
                    onChange={(e) => setParticipationPath(e.target.value as ParticipationPath)}
                    className={INPUT_CLASS}
                  >
                    <option value="owner_operated">Independent Seller (97% Direct Payout)</option>
                    <option value="managed_partnership">
                      Shared Studio / Collective (65% Creator / 35% Ops)
                    </option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="f-seller"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Your Full Name
                </label>
                <input
                  id="f-seller"
                  required
                  type="text"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  placeholder="e.g., Meera Oraon or Rohit Sharma"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label
                  htmlFor="f-store"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Studio / Brand / Shop Name
                </label>
                <input
                  id="f-store"
                  required
                  type="text"
                  value={storefrontName}
                  onChange={(e) => setStorefrontName(e.target.value)}
                  placeholder="e.g., Kala & Petal Studio"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="f-village"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  City / Location
                </label>
                <input
                  id="f-village"
                  required
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label
                  htmlFor="f-payout"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Payout UPI / Bank
                </label>
                <input
                  id="f-payout"
                  required
                  type="text"
                  value={payoutAccount}
                  onChange={(e) => setPayoutAccount(e.target.value)}
                  placeholder="yourstudio@okaxis"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
            </div>

            {/* Optional Seller Social Media & Website Links */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Social Media &amp; Website Links (Optional)
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  Shown on your seller profile and product pages. Leave any blank or update later in
                  Seller Hub.
                </p>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {SOCIAL_PLATFORM_META.map((platform) => (
                  <label key={platform.key} className="block">
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {platform.label}
                    </span>
                    <input
                      type="url"
                      value={socialLinks[platform.key] ?? ''}
                      onChange={(e) =>
                        setSocialLinks((prev) => ({
                          ...prev,
                          [platform.key]: e.target.value,
                        }))
                      }
                      placeholder={platform.placeholder}
                      className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Product Image Upload + Studio Preset Fallback */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Product Photo
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Upload your own JPG, PNG, or WebP photo (max 4 MB) or choose a studio preset
                    below.
                  </p>
                </div>
                {uploadedImageUrl && (
                  <span className="font-mono text-[11px] font-medium text-[var(--positive)]">
                    Custom photo active
                  </span>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="f-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInputChange}
                className="sr-only"
              />

              {uploadedImageUrl ? (
                <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={uploadedImageUrl}
                      alt={title || 'Uploaded product preview'}
                      className="h-16 w-20 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {uploadedImageMeta?.name || 'Uploaded product photo'}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {uploadedImageMeta && uploadedImageMeta.sizeKb > 0
                          ? `${uploadedImageMeta.sizeKb} KB · Ready to publish`
                          : 'Synced product photo'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Replace
                    </button>
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={handleClearUploadedImage}
                      aria-label="Remove uploaded product photo"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:text-[var(--danger-text)]"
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
                  onDrop={handleImageDrop}
                  className={`mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
                    isDraggingImage
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {uploadingImage ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2
                        className="h-6 w-6 animate-spin text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        Uploading &amp; verifying photo...
                      </p>
                    </div>
                  ) : (
                    <>
                      <ImagePlus
                        className="h-6 w-6 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <p className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                        Drag &amp; drop a product photo here
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        JPG, PNG, or WebP · Up to 4 MB
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="soothing-btn mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Browse Image from Device
                      </button>
                    </>
                  )}
                </div>
              )}

              {uploadError && (
                <p
                  role="alert"
                  className="mt-2.5 text-xs font-medium text-[var(--danger-text)]"
                >
                  {uploadError}
                </p>
              )}

              <div className="mt-3.5 border-t border-[var(--border-subtle)] pt-3">
                <label
                  htmlFor="f-artwork"
                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  {uploadedImageUrl
                    ? 'Backup Studio Artwork (used if photo is removed)'
                    : 'Or pick a built-in Studio Photo / Artwork Preset'}
                </label>
                <select
                  id="f-artwork"
                  value={artwork}
                  onChange={(e) => setArtwork(e.target.value as ArtworkPreset)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {ARTWORK_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="f-desc"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Product Description &amp; Dimensions
              </label>
              <textarea
                id="f-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe materials, dimensions, care notes, or packaging details..."
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="soothing-btn w-full rounded-lg bg-[var(--accent)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting
                ? 'Publishing to Marketplace...'
                : uploadingImage
                  ? 'Waiting for photo upload...'
                  : sellerMode === 'dropship'
                    ? 'Publish Dropship Listing'
                    : 'Publish Product Listing'}
            </button>
          </form>
        </div>

        {/* Right Column: Live Card Preview & Earnings Calculator */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Live Storefront Card Preview
            </p>
            <div className="soothing-card mt-4 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              <ProductVisual
                artwork={artwork}
                imageUrl={uploadedImageUrl ?? undefined}
                title={title || 'Your Product Listing'}
                batchCode={batchCode}
                fulfillmentLabel={
                  sellerMode === 'dropship'
                    ? 'Dropship Direct'
                    : isPiece
                      ? 'Handmade Craft'
                      : 'Direct Batch'
                }
                className="aspect-4/3 w-full"
              />
              <div className="p-4">
                <p className="text-xs text-[var(--text-muted)]">
                  {getCategoryLabel(category)} · {formFactor} ·{' '}
                  {sellerMode === 'dropship' ? 'Dropship' : 'Direct'}
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-[var(--text-primary)]">
                  {title || 'Your Listed Product'}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {sellerName || 'Your Name'} · {storefrontName || 'Your Studio'} ({village})
                </p>
                <p className="mt-1 text-xs text-[var(--accent-text)]">
                  {allowBids
                    ? `Bids Open · Floor ${formatInr(minBidPrice)}/${unitSuffix}`
                    : 'Fixed Price Listing'}
                </p>
                <p className="mt-3 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatInr(pricePerKg)} / {isPiece ? 'piece' : 'kg'} · {effectiveStockKg}{' '}
                  {isPiece ? 'pcs' : 'kg'} ready
                </p>
              </div>
            </div>
          </div>

          <div className="soothing-hero-mist rounded-2xl border border-[var(--hero-border)] bg-[var(--hero-bg)] p-6 text-[var(--hero-text)]">
            <p className="text-xs font-medium text-[var(--hero-accent)]">
              {sellerMode === 'dropship'
                ? 'Live Dropship Margin Estimator'
                : 'Seller Payout Estimator'}
            </p>
            <h3 className="mt-1 font-display text-xl font-semibold text-[var(--hero-text)]">
              Per-{isPiece ? 'Piece' : 'Kilogram'} Automatic Settlement
            </h3>

            <dl className="mt-5 space-y-3 border-t border-white/12 pt-4 text-xs tabular-nums">
              {sellerMode === 'dropship' ? (
                <>
                  <div className="flex justify-between">
                    <dt className="text-[var(--hero-subtext)]">Supplier wholesale rate</dt>
                    <dd className="font-mono font-semibold text-white">
                      {formatInr(effectiveWholesalePerKg)}/{unitSuffix}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--hero-subtext)]">Your asking price</dt>
                    <dd className="font-mono font-semibold text-white">
                      {formatInr(pricePerKg)}/{unitSuffix}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--hero-subtext)]">Maker / supplier share</dt>
                    <dd className="font-mono font-semibold text-[var(--hero-subtext)]">
                      {formatInr(payoutPerUnit.farmerShareAmount)}/{unitSuffix}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-white/12 pt-3 text-sm">
                    <dt className="font-semibold text-white">Your Net Dropship Margin</dt>
                    <dd className="font-mono font-semibold text-[var(--hero-accent)]">
                      {formatInr(payoutPerUnit.dropshipMarginAmount)}/{unitSuffix}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between">
                    <dt className="text-[var(--hero-subtext)]">
                      {isPiece ? 'Estimated craft material base' : 'Raw input benchmark'}
                    </dt>
                    <dd className="font-mono font-semibold text-white">
                      {formatInrExact(rawInputCostPerUnit)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--hero-subtext)]">
                      Direct payout per {isPiece ? 'piece' : 'kg'} sold
                    </dt>
                    <dd className="font-mono font-semibold text-[var(--hero-accent)]">
                      {formatInr(payoutPerUnit.farmerShareAmount)}/{unitSuffix}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-white/12 pt-3 text-sm">
                    <dt className="font-semibold text-white">
                      Est. Total Payout ({effectiveStockKg} {isPiece ? 'pcs' : 'kg'})
                    </dt>
                    <dd className="font-mono font-semibold text-[var(--hero-accent)]">
                      {formatInr(payoutPerUnit.farmerShareAmount * effectiveStockKg)}
                    </dd>
                  </div>
                </>
              )}
            </dl>
            <p className="mt-4 text-[11px] leading-relaxed text-[var(--hero-muted)]">
              Accepted customer offers settle through the exact same secure UPI, Card, NetBanking,
              or COD checkout flow.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
