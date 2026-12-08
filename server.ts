import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import { CATEGORY_MAP, PRODUCT_CATEGORIES, isArtCategory } from './src/data/categories.ts';
import {
  calculatePackUnitPrice,
  calculatePayoutBreakdown,
  FREE_DELIVERY_THRESHOLD_INR,
  GST_RATE,
  LOCAL_DELIVERY_FEE_INR,
  PACK_OPTIONS,
  SEED_PRODUCTS,
} from './src/data/seedCatalog.ts';
import type {
  ArtworkPreset,
  BidOffer,
  BuyerSegment,
  CapacityTier,
  CustomArtRequest,
  CustomArtSellerReply,
  CustomRequestStatus,
  CustomerDetails,
  FulfillmentType,
  OrderLineItem,
  OrderRecord,
  ParticipationPath,
  PaymentIntentResponse,
  PaymentMethod,
  PricingUnit,
  Product,
  ProductCategory,
  ProductFormFactor,
  SellerSocialLinks,
} from './src/types.ts';
import { sanitizeSocialLinks } from './src/utils/safeUrl.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const PAYMENT_SIGNING_SECRET =
  process.env.PAYMENT_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const HAS_LIVE_GATEWAY = Boolean(
  process.env.STRIPE_SECRET_KEY?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim(),
);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'marketplace-store-v4.json');
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const UPLOAD_URL_PATTERN = /^\/api\/uploads\/(img-[a-f0-9-]{36}\.(jpg|png|webp))$/;
const UPLOAD_FILENAME_PATTERN = /^img-[a-f0-9-]{36}\.(jpg|png|webp)$/;

const MIME_TO_EXT: Record<string, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function detectImageTypeFromBytes(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function resolveUploadPath(filename: string): string | null {
  if (!UPLOAD_FILENAME_PATTERN.test(filename)) return null;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

function validateUploadedImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  const match = UPLOAD_URL_PATTERN.exec(trimmed);
  if (!match) return undefined;
  const resolved = resolveUploadPath(match[1]);
  if (!resolved || !fs.existsSync(resolved)) return undefined;
  return trimmed;
}

interface PersistedStore {
  products: Product[];
  orders: OrderRecord[];
  sellerSocials: Record<string, SellerSocialLinks>;
  customRequests: CustomArtRequest[];
}

interface PendingIntentRecord {
  intent: PaymentIntentResponse;
  customer: CustomerDetails;
  rawItems: {
    productId: string;
    packGrams: number;
    quantity: number;
    acceptedBidId?: string;
  }[];
  confirmedOrderCode?: string;
}

const VALID_CATEGORIES: readonly ProductCategory[] = [
  'doodles',
  'paintings',
  'sketches',
  'art_craft',
  'clay_pottery',
  'paper_craft',
  'textile_art',
  'digital_prints',
  'flower',
  'food',
  'pantry',
];
const VALID_FULFILLMENTS: readonly FulfillmentType[] = ['direct', 'dropship'];
const VALID_PRICING_UNITS: readonly PricingUnit[] = ['per_kg', 'per_piece'];
const VALID_CAPACITIES: readonly CapacityTier[] = ['starter', 'group', 'commercial'];
const VALID_PATHS: readonly ParticipationPath[] = [
  'managed_partnership',
  'owner_operated',
  'dropship_partner',
];
const VALID_FORMS: readonly ProductFormFactor[] = [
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
];
const VALID_ARTWORKS: readonly ArtworkPreset[] = [
  'art_doodle',
  'art_painting',
  'art_sketch',
  'art_pottery',
  'art_paper_craft',
  'art_embroidery',
  'art_poster_print',
  'craft_resin_tray',
  'craft_framed_art',
  'craft_botanical_candle',
  'photo_tomatoes',
  'photo_harvest',
  'botanical_tomato_powder',
  'botanical_onion',
  'botanical_potato',
  'botanical_herbs',
  'botanical_marigold',
  'botanical_rose_hibiscus',
  'botanical_jasmine',
];
const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = ['upi', 'card', 'netbanking', 'cod'];
const VALID_SEGMENTS: readonly BuyerSegment[] = ['household', 'kitchen_b2b', 'craft_artisan'];
const VALID_PACK_GRAMS = new Set(PACK_OPTIONS.map((p) => p.grams));

const SEED_ORDERS: OrderRecord[] = [
  {
    orderCode: 'DE-2026-1001',
    intentId: 'pi_seed_1001',
    status: 'dispatched',
    paymentStatus: 'paid',
    paymentMethod: 'upi',
    paymentReference: 'UPI-8492017452',
    paymentInstrumentSummary: 'UPI · ranchikitchen@okaxis',
    signatureDigest: '9f84b2c1e0a741d2',
    customer: {
      fullName: 'Ananya Verma',
      phone: '+91 98351 24810',
      email: 'ananya.kitchen@example.in',
      address: '14 Circular Road, Lalpur',
      city: 'Ranchi',
      pincode: '834001',
      buyerSegment: 'kitchen_b2b',
    },
    items: [
      {
        productId: 'prod-ranchi-tomato-halves',
        title: 'Solar-Dried Ranchi Tomato Halves',
        fulfillmentType: 'direct',
        pricingUnit: 'per_kg',
        sellerName: 'Sunita Devi',
        storefrontName: 'Kanke Mahila Krishi SHG',
        participationPath: 'managed_partnership',
        packGrams: 5000,
        quantity: 1,
        unitPrice: 1980,
        lineTotal: 1980,
        farmerShareAmount: 1287,
        dropshipMarginAmount: 0,
        hubOpsAmount: 693,
      },
    ],
    subtotal: 1980,
    deliveryFee: 0,
    gstAmount: 99,
    totalAmount: 2079,
    farmerDirectPayoutTotal: 1287,
    dropshipSellerPayoutTotal: 0,
    hubOpsTotal: 693,
    createdAt: '2026-12-04T10:15:00.000Z',
  },
  {
    orderCode: 'DE-2026-1002',
    intentId: 'pi_seed_1002',
    status: 'packing',
    paymentStatus: 'paid',
    paymentMethod: 'card',
    paymentReference: 'CRD-5521904412',
    paymentInstrumentSummary: 'Card · •••• 4242',
    signatureDigest: '4e19c8a2d5b710f3',
    customer: {
      fullName: 'Rohan Chatterjee',
      phone: '+91 94311 76209',
      email: 'rohan.resin@example.in',
      address: '28 Morabadi Main Road',
      city: 'Ranchi',
      pincode: '834008',
      buyerSegment: 'craft_artisan',
    },
    items: [
      {
        productId: 'prod-craft-botanical-candles',
        title: 'Dried Rose & Beeswax Botanical Candle Trio',
        fulfillmentType: 'dropship',
        pricingUnit: 'per_piece',
        sellerName: 'Neha Prasad',
        storefrontName: 'FloraCraft Direct Studio',
        supplierHubName: 'Tamar Women Craft Collective',
        participationPath: 'dropship_partner',
        packGrams: 0,
        quantity: 2,
        unitPrice: 680,
        lineTotal: 1360,
        farmerShareAmount: 663,
        dropshipMarginAmount: 299,
        hubOpsAmount: 398,
      },
    ],
    subtotal: 1360,
    deliveryFee: 0,
    gstAmount: 68,
    totalAmount: 1428,
    farmerDirectPayoutTotal: 663,
    dropshipSellerPayoutTotal: 299,
    hubOpsTotal: 398,
    createdAt: '2026-12-05T14:40:00.000Z',
  },
];

const SEED_CUSTOM_REQUESTS: CustomArtRequest[] = [
  {
    id: 'creq-seed-101',
    targetStorefront: 'Ink & Smiles Doodle Studio',
    targetSellerName: 'Tanya Raj',
    productId: 'prod-art-doodle-cafe-print',
    customerName: 'Priya Sharma',
    customerContactMasked: '•••••• 4820',
    artStyle: 'Doodle Art',
    size: 'A3 (12 × 16 inches)',
    colors: 'Warm coral, lavender, and black ink linework',
    budgetInr: 1500,
    deadline: '2026-12-20',
    description:
      'Looking for a custom birthday doodle poster featuring my sister’s favorite things: iced coffee, two golden retrievers, guitar, and travel stamps with her name in the center.',
    status: 'quoted',
    responses: [
      {
        id: 'crep-seed-1',
        sellerName: 'Tanya Raj',
        storefrontName: 'Ink & Smiles Doodle Studio',
        questions:
          'I would love to draw this! Could you share her name spelling and whether you want a light background or pastel border? I can send a pencil layout preview before inking.',
        quotedPriceInr: 1380,
        estimatedCompletion: '5–6 days (ships flat-packed)',
        createdAt: '2026-12-06T14:30:00.000Z',
      },
    ],
    createdAt: '2026-12-06T11:15:00.000Z',
  },
  {
    id: 'creq-seed-102',
    targetStorefront: 'Kala & Petal Studio',
    targetSellerName: 'Ritu Sinha',
    productId: 'prod-craft-resin-marigold-tray',
    customerName: 'Kabir Malhotra',
    customerContactMasked: '•••••• 9104',
    artStyle: 'Resin & Decor',
    size: '14-inch round tray + 4 matching coasters',
    colors: 'Gold leaf, pressed white jasmine, and soft sage green',
    budgetInr: 2200,
    deadline: '2026-12-24',
    description:
      'Custom wedding anniversary gift set with our parents’ initials subtly inlaid near the rim in gold foil.',
    status: 'open',
    responses: [],
    createdAt: '2026-12-07T06:45:00.000Z',
  },
];

function buildSeedSocialMap(): Record<string, SellerSocialLinks> {
  const map: Record<string, SellerSocialLinks> = {};
  for (const seed of SEED_PRODUCTS) {
    if (seed.socialLinks && Object.keys(seed.socialLinks).length > 0) {
      map[seed.storefrontName] = sanitizeSocialLinks(seed.socialLinks);
    }
  }
  return map;
}

function loadStore(): PersistedStore {
  const seedSocials = buildSeedSocialMap();
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as Partial<PersistedStore>;
      if (Array.isArray(parsed.products) && parsed.products.length > 0) {
        const storedSocials: Record<string, SellerSocialLinks> = {
          ...seedSocials,
          ...(parsed.sellerSocials && typeof parsed.sellerSocials === 'object'
            ? parsed.sellerSocials
            : {}),
        };
        const seedById = new Map(SEED_PRODUCTS.map((s) => [s.id, s]));
        const hydratedExisting = parsed.products.map((p) => {
          const seed = seedById.get(p.id);
          const mergedLinks = sanitizeSocialLinks({
            ...(seed?.socialLinks ?? {}),
            ...(p.socialLinks ?? {}),
            ...(storedSocials[p.storefrontName] ?? {}),
          });
          return {
            ...p,
            verifiedCreator:
              typeof p.verifiedCreator === 'boolean'
                ? p.verifiedCreator
                : seed?.verifiedCreator ?? true,
            rating:
              typeof p.rating === 'number' && p.rating > 0
                ? p.rating
                : seed?.rating ?? 4.9,
            reviewCount:
              typeof p.reviewCount === 'number' && p.reviewCount >= 0
                ? p.reviewCount
                : seed?.reviewCount ?? 12,
            socialLinks: Object.keys(mergedLinks).length > 0 ? mergedLinks : undefined,
          };
        });
        const existingIds = new Set(hydratedExisting.map((p) => p.id));
        const missingSeeds = SEED_PRODUCTS.filter((seed) => !existingIds.has(seed.id)).map((s) => ({
          ...s,
          socialLinks: storedSocials[s.storefrontName] ?? s.socialLinks,
        }));
        const mergedProducts =
          missingSeeds.length > 0 ? [...hydratedExisting, ...missingSeeds] : hydratedExisting;
        return {
          products: mergedProducts,
          orders: Array.isArray(parsed.orders) ? parsed.orders : [...SEED_ORDERS],
          sellerSocials: storedSocials,
          customRequests:
            Array.isArray(parsed.customRequests) && parsed.customRequests.length > 0
              ? parsed.customRequests
              : [...SEED_CUSTOM_REQUESTS],
        };
      }
    }
  } catch {
    // Fall back to fresh seed store if unreadable
  }
  return {
    products: [...SEED_PRODUCTS],
    orders: [...SEED_ORDERS],
    sellerSocials: seedSocials,
    customRequests: [...SEED_CUSTOM_REQUESTS],
  };
}

function persistStore(data: PersistedStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Continue serving from memory if filesystem is read-only
  }
}

const store: PersistedStore = loadStore();
const pendingIntents = new Map<string, PendingIntentRecord>();

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function maskContact(raw: string): string {
  const cleaned = sanitizeText(raw, 60);
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length >= 4) return `•••••• ${digits.slice(-4)}`;
  if (cleaned.includes('@')) {
    const [u, d] = cleaned.split('@');
    return `${u.slice(0, 2)}••@${d.slice(0, 14)}`;
  }
  return 'Verified Buyer';
}

function maskPayoutAccount(raw: string): string {
  const cleaned = sanitizeText(raw, 60);
  if (!cleaned) return 'Direct Payout · Verified';
  if (cleaned.includes('@')) {
    const [handle, bank] = cleaned.split('@');
    const visible = handle.slice(0, Math.min(5, handle.length));
    return `UPI · ${visible}••@${bank.slice(0, 12)}`;
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `A/C · •••• ${digits.slice(-4)}`;
  }
  return `Direct Payout · ${cleaned.slice(0, 16)}`;
}

function signPaymentPayload(payload: string): string {
  return crypto
    .createHmac('sha256', PAYMENT_SIGNING_SECRET)
    .update(payload)
    .digest('hex')
    .slice(0, 16);
}

function validateCustomer(
  raw: unknown,
): { ok: true; value: CustomerDetails } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Delivery details are required.' };
  }
  const obj = raw as Record<string, unknown>;
  const fullName = sanitizeText(obj.fullName, 80);
  const phone = sanitizeText(obj.phone, 24);
  const email = sanitizeText(obj.email, 100);
  const address = sanitizeText(obj.address, 220);
  const city = sanitizeText(obj.city, 60) || 'Ranchi';
  const pincode = sanitizeText(obj.pincode, 12);
  const buyerSegment = VALID_SEGMENTS.includes(obj.buyerSegment as BuyerSegment)
    ? (obj.buyerSegment as BuyerSegment)
    : 'household';

  if (fullName.length < 2) return { ok: false, error: 'Please enter a valid recipient name.' };
  if (phone.replace(/\D/g, '').length < 10) {
    return { ok: false, error: 'Please enter a valid 10-digit phone number.' };
  }
  if (address.length < 6) return { ok: false, error: 'Please enter a complete local delivery address.' };
  if (!/^\d{6}$/.test(pincode)) return { ok: false, error: 'Please enter a valid 6-digit PIN code.' };

  return {
    ok: true,
    value: { fullName, phone, email, address, city, pincode, buyerSegment },
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');

  // Upload a validated raster product image (JPEG, PNG, or WebP, max 4 MB)
  // Registered before the strict 100kb global JSON parser.
  app.post('/api/uploads/product-image', express.json({ limit: '6mb' }), (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body.dataUrl !== 'string') {
      return res.status(400).json({ error: 'Please select a valid image file to upload.' });
    }

    const dataUrlMatch = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      body.dataUrl.trim(),
    );
    if (!dataUrlMatch) {
      return res.status(400).json({
        error: 'Only JPG, PNG, and WebP images are supported.',
      });
    }

    const declaredMime = dataUrlMatch[1];
    const base64Payload = dataUrlMatch[2];
    const expectedExt = MIME_TO_EXT[declaredMime];

    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64Payload, 'base64');
    } catch {
      return res.status(400).json({ error: 'Could not decode uploaded image.' });
    }

    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      return res.status(413).json({ error: 'Image must be 4 MB or smaller.' });
    }

    const detectedExt = detectImageTypeFromBytes(buffer);
    if (!detectedExt || detectedExt !== expectedExt) {
      return res.status(400).json({
        error: 'The uploaded file content does not match a valid JPG, PNG, or WebP image.',
      });
    }

    try {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const filename = `img-${crypto.randomUUID()}.${detectedExt}`;
      const targetPath = resolveUploadPath(filename);
      if (!targetPath) {
        return res.status(500).json({ error: 'Unable to store image safely.' });
      }
      fs.writeFileSync(targetPath, buffer);
      return res.status(201).json({
        imageUrl: `/api/uploads/${filename}`,
        bytes: buffer.length,
        mimeType: declaredMime,
      });
    } catch {
      return res.status(500).json({ error: 'Could not save uploaded image. Please try again.' });
    }
  });

  // Serve validated uploaded product images with nosniff headers
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
    const resolved = resolveUploadPath(filename);
    if (!resolved || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    const ext = filename.split('.').pop() ?? '';
    const mimeType = EXT_TO_MIME[ext];
    if (!mimeType) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(resolved);
  });

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, gatewayMode: HAS_LIVE_GATEWAY ? 'live_gateway' : 'verified_direct' });
  });

  app.get('/api/summary', (_req, res) => {
    const activeSellers = new Set(store.products.map((p) => p.storefrontName)).size;
    const directListings = store.products.filter((p) => p.fulfillmentType === 'direct').length;
    const dropshipListings = store.products.filter((p) => p.fulfillmentType === 'dropship').length;
    const openBidListings = store.products.filter((p) => p.allowBids).length;
    const pendingBidsCount = store.products.reduce(
      (sum, p) => sum + (p.bids || []).filter((b) => b.status === 'pending').length,
      0,
    );
    const totalStockKg = Number(
      store.products
        .filter((p) => p.pricingUnit === 'per_kg')
        .reduce((acc, p) => acc + Math.max(0, p.stockKg), 0)
        .toFixed(1),
    );
    const grossSalesInr = store.orders.reduce((acc, o) => acc + o.totalAmount, 0);
    const farmerPayoutsInr = store.orders.reduce((acc, o) => acc + o.farmerDirectPayoutTotal, 0);
    const dropshipPayoutsInr = store.orders.reduce(
      (acc, o) => acc + (o.dropshipSellerPayoutTotal || 0),
      0,
    );

    res.json({
      totalProducts: store.products.length,
      directListings,
      dropshipListings,
      openBidListings,
      pendingBidsCount,
      totalStockKg,
      totalOrders: store.orders.length,
      grossSalesInr,
      farmerPayoutsInr,
      dropshipPayoutsInr,
      activeSellers,
    });
  });

  app.get('/api/products', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const fulfillment = typeof req.query.fulfillment === 'string' ? req.query.fulfillment : '';
    const bidsOnly = req.query.bids === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let items = [...store.products];
    if (VALID_CATEGORIES.includes(category as ProductCategory)) {
      items = items.filter((p) => p.category === category);
    }
    if (VALID_FULFILLMENTS.includes(fulfillment as FulfillmentType)) {
      items = items.filter((p) => p.fulfillmentType === fulfillment);
    }
    if (bidsOnly) {
      items = items.filter((p) => p.allowBids);
    }
    if (q) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.storefrontName.toLowerCase().includes(q) ||
          p.sellerName.toLowerCase().includes(q) ||
          p.village.toLowerCase().includes(q) ||
          p.formFactor.toLowerCase().includes(q),
      );
    }
    res.json({ products: items });
  });

  app.post('/api/products', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid product listing payload.' });
    }

    const fulfillmentType: FulfillmentType = VALID_FULFILLMENTS.includes(
      body.fulfillmentType as FulfillmentType,
    )
      ? (body.fulfillmentType as FulfillmentType)
      : 'direct';

    const title = sanitizeText(body.title, 90);
    const subtitle = sanitizeText(body.subtitle, 150);
    const description = sanitizeText(body.description, 600);
    const sellerName = sanitizeText(body.sellerName, 70);
    const storefrontName = sanitizeText(body.storefrontName, 90);
    const village = sanitizeText(body.village, 80) || 'Ranchi';
    const sourceProductId = sanitizeText(body.sourceProductId, 60);

    const linkedSource =
      fulfillmentType === 'dropship' && sourceProductId
        ? store.products.find((p) => p.id === sourceProductId && p.fulfillmentType === 'direct')
        : undefined;

    const category = VALID_CATEGORIES.includes(body.category as ProductCategory)
      ? (body.category as ProductCategory)
      : linkedSource?.category ?? 'doodles';

    const catMeta = CATEGORY_MAP[category];
    const artCategory = isArtCategory(category);

    const pricingUnit: PricingUnit = VALID_PRICING_UNITS.includes(body.pricingUnit as PricingUnit)
      ? (body.pricingUnit as PricingUnit)
      : linkedSource?.pricingUnit ?? catMeta.defaultUnit;

    const batchCode =
      sanitizeText(body.batchCode, 30) ||
      `${artCategory ? 'ART' : fulfillmentType === 'dropship' ? 'DSP' : 'RNC'}-${Date.now().toString().slice(-5)}`;

    const formFactor = VALID_FORMS.includes(body.formFactor as ProductFormFactor)
      ? (body.formFactor as ProductFormFactor)
      : linkedSource?.formFactor ?? catMeta.defaultFormFactor;

    const capacityTier: CapacityTier = VALID_CAPACITIES.includes(body.capacityTier as CapacityTier)
      ? (body.capacityTier as CapacityTier)
      : linkedSource?.capacityTier ?? 'starter';

    const participationPath: ParticipationPath =
      fulfillmentType === 'dropship'
        ? 'dropship_partner'
        : VALID_PATHS.includes(body.participationPath as ParticipationPath)
          ? (body.participationPath as ParticipationPath)
          : 'owner_operated';

    const artwork = VALID_ARTWORKS.includes(body.artwork as ArtworkPreset)
      ? (body.artwork as ArtworkPreset)
      : linkedSource?.artwork ?? catMeta.defaultArtwork;

    const customImageUrl = validateUploadedImageUrl(body.imageUrl) ?? linkedSource?.imageUrl;

    const pricePerKg = Number(body.pricePerKg);
    const allowBids = body.allowBids !== false;
    const rawMinBid = Number(body.minBidPrice);
    const freshBenchmarkPerKg =
      Number(body.freshBenchmarkPerKg) || linkedSource?.freshBenchmarkPerKg || 0;
    const dryingYieldPct = Number(body.dryingYieldPct) || linkedSource?.dryingYieldPct || 100;
    const moistureSpecPct =
      artCategory && category !== 'flower'
        ? 0
        : Number(body.moistureSpecPct) || linkedSource?.moistureSpecPct || 7.0;

    const supplierWholesalePerKg =
      fulfillmentType === 'dropship'
        ? linkedSource
          ? linkedSource.supplierWholesalePerKg ?? Math.round(linkedSource.pricePerKg * 0.8)
          : Math.max(40, Number(body.supplierWholesalePerKg) || Math.round(pricePerKg * 0.78))
        : Math.round(pricePerKg * 0.8);

    const stockKg =
      fulfillmentType === 'dropship' && linkedSource
        ? linkedSource.stockKg
        : Number(body.stockKg);

    const supplierHubName =
      fulfillmentType === 'dropship'
        ? linkedSource?.storefrontName ||
          sanitizeText(body.supplierHubName, 90) ||
          'Verified Craft & Farm Supplier'
        : undefined;

    if (title.length < 3) {
      return res.status(400).json({ error: 'Product name must be at least 3 characters.' });
    }
    if (sellerName.length < 2) {
      return res.status(400).json({ error: 'Seller name is required.' });
    }
    if (storefrontName.length < 2) {
      return res.status(400).json({ error: 'Storefront, studio, or SHG name is required.' });
    }
    if (!Number.isFinite(pricePerKg) || pricePerKg < 50 || pricePerKg > 50000) {
      return res.status(400).json({ error: 'Asking price must be between ₹50 and ₹50,000.' });
    }
    if (fulfillmentType === 'dropship' && pricePerKg < Math.ceil(supplierWholesalePerKg * 1.05)) {
      return res.status(400).json({
        error: `Dropship retail price must be at least ₹${Math.ceil(supplierWholesalePerKg * 1.05)} to cover supplier wholesale cost and settlement.`,
      });
    }
    if (!Number.isFinite(stockKg) || stockKg < 1 || stockKg > 5000) {
      return res.status(400).json({ error: 'Available stock must be between 1 and 5,000.' });
    }

    const minAllowedBidFloor =
      fulfillmentType === 'dropship'
        ? Math.ceil(supplierWholesalePerKg * 1.05)
        : Math.max(40, Math.round(pricePerKg * 0.5));

    const minBidPrice = allowBids
      ? Math.max(
          minAllowedBidFloor,
          Math.min(
            Math.round(pricePerKg),
            Number.isFinite(rawMinBid) && rawMinBid > 0
              ? Math.round(rawMinBid)
              : Math.round(pricePerKg * 0.8),
          ),
        )
      : Math.round(pricePerKg);

    const buyerUses = Array.isArray(body.buyerUses)
      ? body.buyerUses
          .map((u) => sanitizeText(u, 45))
          .filter(Boolean)
          .slice(0, 4)
      : artCategory
        ? ['Home & room decor', 'Gifts for family & friends', 'Art lovers']
        : ['Home cooking', 'Daily pantry', 'Cafes & kitchens'];

    const dispatchWindow =
      sanitizeText(body.dispatchWindow, 80) ||
      (fulfillmentType === 'dropship'
        ? `Ships direct from ${supplierHubName} in 24–48 hrs`
        : `Ships in 24–48 hrs from ${village}`);

    const submittedSocials = sanitizeSocialLinks(body.socialLinks);
    const mergedSocials = sanitizeSocialLinks({
      ...(store.sellerSocials[storefrontName] ?? {}),
      ...submittedSocials,
    });
    if (Object.keys(mergedSocials).length > 0) {
      store.sellerSocials[storefrontName] = mergedSocials;
      for (const existing of store.products) {
        if (existing.storefrontName === storefrontName) {
          existing.socialLinks = mergedSocials;
        }
      }
    }

    const newProduct: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      title,
      subtitle:
        subtitle ||
        (artCategory
          ? `Handmade ${formFactor.toLowerCase()} by ${storefrontName}`
          : fulfillmentType === 'dropship'
            ? `Dropship listing by ${storefrontName} · shipped from ${supplierHubName}`
            : `Sun-dried ${formFactor.toLowerCase()} sold directly by ${storefrontName}`),
      category,
      formFactor,
      fulfillmentType,
      pricingUnit,
      pricePerKg: Math.round(pricePerKg),
      allowBids,
      minBidPrice,
      bids: [],
      supplierWholesalePerKg: Math.round(supplierWholesalePerKg),
      sourceProductId: linkedSource?.id,
      supplierHubName,
      dispatchWindow,
      freshBenchmarkPerKg: Number(Math.max(0, Math.min(500, freshBenchmarkPerKg)).toFixed(2)),
      dryingYieldPct: Number(Math.max(2, Math.min(100, dryingYieldPct)).toFixed(1)),
      moistureSpecPct: Number(Math.max(0, Math.min(20, moistureSpecPct)).toFixed(1)),
      stockKg: Number(stockKg.toFixed(1)),
      sellerName,
      storefrontName,
      village,
      capacityTier,
      participationPath,
      payoutAccountMasked: maskPayoutAccount(String(body.payoutAccount ?? '')),
      batchCode,
      harvestDate: new Date().toISOString().slice(0, 10),
      description:
        description ||
        (artCategory
          ? `Handmade ${catMeta.label.toLowerCase()} piece made in ${village} by ${storefrontName}. Buy directly${allowBids ? ' or send your own price offer' : ''}.`
          : `Listed directly by ${storefrontName} in ${village}. Packed fresh and shipped straight to buyers.`),
      buyerUses,
      artwork,
      imageUrl: customImageUrl,
      verifiedCreator: true,
      rating: 5.0,
      reviewCount: 0,
      socialLinks: Object.keys(mergedSocials).length > 0 ? mergedSocials : undefined,
      featured: false,
      createdAt: new Date().toISOString(),
    };

    store.products.unshift(newProduct);
    persistStore(store);

    return res.status(201).json({ product: newProduct });
  });

  // Customer places a bid / price offer on a listing
  app.post('/api/products/:id/bids', (req, res) => {
    const id = sanitizeText(req.params.id, 60);
    const product = store.products.find((p) => p.id === id);
    if (!product) {
      return res.status(404).json({ error: 'Product listing not found.' });
    }
    if (!product.allowBids) {
      return res.status(400).json({ error: 'This listing is fixed-price and does not accept bids.' });
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid bid offer payload.' });
    }

    const bidderName = sanitizeText(body.bidderName, 70);
    const bidderContact = sanitizeText(body.bidderContact, 60);
    const note = sanitizeText(body.note, 220);
    const quantity = Number(body.quantity);
    const packGrams = product.pricingUnit === 'per_piece' ? 0 : Number(body.packGrams);
    const offeredUnitPrice = Math.round(Number(body.offeredUnitPrice));

    if (bidderName.length < 2) {
      return res.status(400).json({ error: 'Enter your name to place a bid.' });
    }
    if (bidderContact.length < 5) {
      return res.status(400).json({ error: 'Enter a phone number or email so the seller can confirm.' });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return res.status(400).json({ error: 'Bid quantity must be between 1 and 50.' });
    }
    if (product.pricingUnit === 'per_kg' && !VALID_PACK_GRAMS.has(packGrams)) {
      return res.status(400).json({ error: 'Select a valid pack size for your bid.' });
    }

    const neededStock =
      product.pricingUnit === 'per_piece' ? quantity : (packGrams * quantity) / 1000;
    if (neededStock > product.stockKg + 0.001) {
      return res.status(409).json({
        error: `Requested amount exceeds available stock (${product.stockKg} ${product.pricingUnit === 'per_piece' ? 'pieces' : 'kg'}).`,
      });
    }

    const minUnitBid = calculatePackUnitPrice(product.minBidPrice, packGrams, product.pricingUnit);
    const maxUnitBid = Math.round(
      calculatePackUnitPrice(product.pricePerKg, packGrams, product.pricingUnit) * 2,
    );

    if (!Number.isFinite(offeredUnitPrice) || offeredUnitPrice < minUnitBid) {
      return res.status(400).json({
        error: `Minimum acceptable offer for this selection is ₹${minUnitBid.toLocaleString('en-IN')}.`,
      });
    }
    if (offeredUnitPrice > maxUnitBid) {
      return res.status(400).json({
        error: `Offer cannot exceed ₹${maxUnitBid.toLocaleString('en-IN')}.`,
      });
    }

    const offeredBaseRate =
      product.pricingUnit === 'per_piece' || packGrams <= 0
        ? offeredUnitPrice
        : Math.round((offeredUnitPrice * 1000) / packGrams);

    const newBid: BidOffer = {
      id: `bid-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      bidderName,
      bidderContactMasked: maskContact(bidderContact),
      packGrams,
      quantity,
      offeredUnitPrice,
      offeredBaseRate,
      note,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(product.bids)) {
      product.bids = [];
    }
    product.bids.unshift(newBid);
    persistStore(store);

    return res.status(201).json({ bid: newBid, product });
  });

  // Seller accepts or declines a customer bid
  app.patch('/api/products/:id/bids/:bidId', (req, res) => {
    const id = sanitizeText(req.params.id, 60);
    const bidId = sanitizeText(req.params.bidId, 60);
    const action = sanitizeText((req.body as Record<string, unknown> | null)?.action, 20);

    if (action !== 'accept' && action !== 'decline') {
      return res.status(400).json({ error: 'Action must be accept or decline.' });
    }

    const product = store.products.find((p) => p.id === id);
    if (!product) {
      return res.status(404).json({ error: 'Product listing not found.' });
    }
    const bid = (product.bids || []).find((b) => b.id === bidId);
    if (!bid) {
      return res.status(404).json({ error: 'Bid offer not found.' });
    }
    if (bid.status === 'completed') {
      return res.status(409).json({ error: 'This bid has already been checked out.' });
    }

    bid.status = action === 'accept' ? 'accepted' : 'declined';
    bid.respondedAt = new Date().toISOString();
    persistStore(store);

    return res.json({ bid, product });
  });

  app.patch('/api/products/:id/stock', (req, res) => {
    const id = sanitizeText(req.params.id, 60);
    const deltaKg = Number((req.body as Record<string, unknown> | null)?.deltaKg);
    if (!Number.isFinite(deltaKg) || Math.abs(deltaKg) > 1000) {
      return res.status(400).json({ error: 'Invalid stock adjustment amount.' });
    }
    const product = store.products.find((p) => p.id === id);
    if (!product) {
      return res.status(404).json({ error: 'Product listing not found.' });
    }
    product.stockKg = Number(Math.max(0, Math.min(5000, product.stockKg + deltaKg)).toFixed(1));
    if (product.fulfillmentType === 'direct') {
      for (const candidate of store.products) {
        if (candidate.sourceProductId === product.id) {
          candidate.stockKg = product.stockKg;
        }
      }
    }
    persistStore(store);
    return res.json({ product });
  });

  app.post('/api/payments/create-intent', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid checkout payload.' });
    }

    const customerCheck = validateCustomer(body.customer);
    if (!customerCheck.ok) {
      return res.status(400).json({ error: customerCheck.error });
    }

    const rawItemsInput = body.items;
    if (!Array.isArray(rawItemsInput) || rawItemsInput.length === 0 || rawItemsInput.length > 25) {
      return res.status(400).json({ error: 'Your shopping bag is empty or exceeds the item limit.' });
    }

    const lineItems: OrderLineItem[] = [];
    const validatedRawItems: {
      productId: string;
      packGrams: number;
      quantity: number;
      acceptedBidId?: string;
    }[] = [];
    const requestedUnitsByStockPool = new Map<string, number>();

    for (const raw of rawItemsInput) {
      if (!raw || typeof raw !== 'object') {
        return res.status(400).json({ error: 'Invalid cart item.' });
      }
      const itemObj = raw as Record<string, unknown>;
      const productId = sanitizeText(itemObj.productId, 60);
      const acceptedBidId = sanitizeText(itemObj.acceptedBidId, 60) || undefined;
      const quantity = Number(itemObj.quantity);

      const product = store.products.find((p) => p.id === productId);
      if (!product) {
        return res.status(404).json({ error: 'One of the items in your bag is no longer available.' });
      }

      const packGrams = product.pricingUnit === 'per_piece' ? 0 : Number(itemObj.packGrams);
      if (product.pricingUnit === 'per_kg' && !VALID_PACK_GRAMS.has(packGrams)) {
        return res.status(400).json({ error: 'Selected pack size is invalid.' });
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return res.status(400).json({ error: 'Item quantity must be between 1 and 50.' });
      }

      // Authoritative price: either standard catalog rate OR server-verified accepted bid
      let unitPrice = calculatePackUnitPrice(product.pricePerKg, packGrams, product.pricingUnit);
      let verifiedBidId: string | undefined;

      if (acceptedBidId) {
        const bid = (product.bids || []).find((b) => b.id === acceptedBidId);
        if (!bid || bid.status !== 'accepted') {
          return res.status(409).json({
            error: `Accepted offer for ${product.title} is no longer valid or already redeemed.`,
          });
        }
        if (bid.packGrams !== packGrams || bid.quantity !== quantity) {
          return res.status(400).json({
            error: `Accepted bid quantities cannot be altered at checkout for ${product.title}.`,
          });
        }
        unitPrice = bid.offeredUnitPrice;
        verifiedBidId = bid.id;
      }

      const stockOwner =
        product.sourceProductId
          ? store.products.find((p) => p.id === product.sourceProductId) ?? product
          : product;

      const requestedUnits =
        product.pricingUnit === 'per_piece' ? quantity : (packGrams * quantity) / 1000;
      const accumulatedUnits = (requestedUnitsByStockPool.get(stockOwner.id) ?? 0) + requestedUnits;
      if (accumulatedUnits > stockOwner.stockKg + 0.001) {
        return res.status(409).json({
          error: `Only ${stockOwner.stockKg} ${product.pricingUnit === 'per_piece' ? 'pieces' : 'kg'} of ${product.title} currently available.`,
        });
      }
      requestedUnitsByStockPool.set(stockOwner.id, accumulatedUnits);

      const lineTotal = unitPrice * quantity;
      const { farmerShareAmount, dropshipMarginAmount, hubOpsAmount } = calculatePayoutBreakdown(
        product,
        lineTotal,
      );

      lineItems.push({
        productId: product.id,
        title: product.title,
        fulfillmentType: product.fulfillmentType,
        pricingUnit: product.pricingUnit,
        sellerName: product.sellerName,
        storefrontName: product.storefrontName,
        supplierHubName: product.supplierHubName,
        participationPath: product.participationPath,
        packGrams,
        quantity,
        unitPrice,
        lineTotal,
        acceptedBidId: verifiedBidId,
        farmerShareAmount,
        dropshipMarginAmount,
        hubOpsAmount,
      });
      validatedRawItems.push({
        productId: product.id,
        packGrams,
        quantity,
        acceptedBidId: verifiedBidId,
      });
    }

    const subtotal = lineItems.reduce((sum, l) => sum + l.lineTotal, 0);
    const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : LOCAL_DELIVERY_FEE_INR;
    const gstAmount = Math.round(subtotal * GST_RATE);
    const totalAmount = subtotal + deliveryFee + gstAmount;
    const farmerDirectPayoutTotal = lineItems.reduce((sum, l) => sum + l.farmerShareAmount, 0);
    const dropshipSellerPayoutTotal = lineItems.reduce((sum, l) => sum + l.dropshipMarginAmount, 0);
    const hubOpsTotal = lineItems.reduce((sum, l) => sum + l.hubOpsAmount, 0);

    const intentId = `pi_${crypto.randomBytes(10).toString('hex')}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const intent: PaymentIntentResponse = {
      intentId,
      currency: 'INR',
      subtotal,
      deliveryFee,
      gstAmount,
      totalAmount,
      farmerDirectPayoutTotal,
      dropshipSellerPayoutTotal,
      hubOpsTotal,
      freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR,
      items: lineItems,
      expiresAt,
      gatewayMode: HAS_LIVE_GATEWAY ? 'live_gateway' : 'verified_direct',
    };

    pendingIntents.set(intentId, {
      intent,
      customer: customerCheck.value,
      rawItems: validatedRawItems,
    });

    return res.status(201).json(intent);
  });

  app.post('/api/payments/confirm', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid payment confirmation request.' });
    }

    const intentId = sanitizeText(body.intentId, 60);
    const method = body.method as PaymentMethod;
    if (!VALID_PAYMENT_METHODS.includes(method)) {
      return res.status(400).json({ error: 'Please select a supported payment method.' });
    }

    const record = pendingIntents.get(intentId);
    if (!record) {
      return res.status(404).json({ error: 'Payment session expired or not found. Please retry checkout.' });
    }

    if (record.confirmedOrderCode) {
      const existing = store.orders.find((o) => o.orderCode === record.confirmedOrderCode);
      if (existing) {
        return res.json({ order: existing });
      }
    }

    if (Date.now() > new Date(record.intent.expiresAt).getTime()) {
      pendingIntents.delete(intentId);
      return res.status(410).json({ error: 'Payment session timed out. Please start checkout again.' });
    }

    let paymentInstrumentSummary = '';
    if (method === 'upi') {
      const upiId = sanitizeText(body.upiId, 64);
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(upiId)) {
        return res.status(400).json({ error: 'Enter a valid UPI ID (for example, name@okaxis).' });
      }
      paymentInstrumentSummary = `UPI · ${upiId}`;
    } else if (method === 'card') {
      const cardLast4 = sanitizeText(body.cardLast4, 4);
      const cardBrand = sanitizeText(body.cardBrand, 20) || 'Card';
      if (!/^\d{4}$/.test(cardLast4)) {
        return res.status(400).json({ error: 'Card tokenization failed. Please check card details.' });
      }
      paymentInstrumentSummary = `${cardBrand} · •••• ${cardLast4}`;
    } else if (method === 'netbanking') {
      const bankName = sanitizeText(body.bankName, 40);
      if (bankName.length < 2) {
        return res.status(400).json({ error: 'Select your bank to authorize NetBanking.' });
      }
      paymentInstrumentSummary = `NetBanking · ${bankName}`;
    } else {
      paymentInstrumentSummary = 'Cash on Delivery · Verified Local Drop';
    }

    // Re-verify stock & accepted bids atomically
    const deductionsByOwner = new Map<string, number>();
    for (const raw of record.rawItems) {
      const product = store.products.find((p) => p.id === raw.productId);
      if (!product) {
        return res.status(409).json({ error: 'Selected item is no longer available.' });
      }
      if (raw.acceptedBidId) {
        const bid = (product.bids || []).find((b) => b.id === raw.acceptedBidId);
        if (!bid || bid.status !== 'accepted') {
          return res.status(409).json({
            error: `Accepted offer for ${product.title} was already redeemed or changed.`,
          });
        }
      }
      const stockOwner =
        product.sourceProductId
          ? store.products.find((p) => p.id === product.sourceProductId) ?? product
          : product;
      const neededUnits =
        product.pricingUnit === 'per_piece' ? raw.quantity : (raw.packGrams * raw.quantity) / 1000;
      const nextTotal = (deductionsByOwner.get(stockOwner.id) ?? 0) + neededUnits;
      if (stockOwner.stockKg + 0.001 < nextTotal) {
        return res.status(409).json({
          error: `Insufficient stock for ${product.title}. Please refresh your bag.`,
        });
      }
      deductionsByOwner.set(stockOwner.id, nextTotal);
    }

    for (const [ownerId, deductUnits] of deductionsByOwner.entries()) {
      const owner = store.products.find((p) => p.id === ownerId);
      if (owner) {
        owner.stockKg = Number(Math.max(0, owner.stockKg - deductUnits).toFixed(1));
        for (const linked of store.products) {
          if (linked.sourceProductId === owner.id) {
            linked.stockKg = owner.stockKg;
          }
        }
      }
    }

    // Mark redeemed bids as completed so they cannot be reused
    for (const raw of record.rawItems) {
      if (raw.acceptedBidId) {
        const product = store.products.find((p) => p.id === raw.productId);
        const bid = (product?.bids || []).find((b) => b.id === raw.acceptedBidId);
        if (bid) {
          bid.status = 'completed';
        }
      }
    }

    const orderNum = 1001 + store.orders.length;
    const orderCode = `DE-2026-${orderNum}`;
    const prefix =
      method === 'upi' ? 'UPI' : method === 'card' ? 'CRD' : method === 'netbanking' ? 'NBK' : 'COD';
    const paymentReference = `${prefix}-${crypto.randomInt(1000000000, 9999999999)}`;
    const signatureDigest = signPaymentPayload(
      `${orderCode}|${intentId}|${record.intent.totalAmount}|${paymentReference}`,
    );

    const newOrder: OrderRecord = {
      orderCode,
      intentId,
      status: 'confirmed',
      paymentStatus: method === 'cod' ? 'cod_confirmed' : 'paid',
      paymentMethod: method,
      paymentReference,
      paymentInstrumentSummary,
      signatureDigest,
      customer: record.customer,
      items: record.intent.items,
      subtotal: record.intent.subtotal,
      deliveryFee: record.intent.deliveryFee,
      gstAmount: record.intent.gstAmount,
      totalAmount: record.intent.totalAmount,
      farmerDirectPayoutTotal: record.intent.farmerDirectPayoutTotal,
      dropshipSellerPayoutTotal: record.intent.dropshipSellerPayoutTotal,
      hubOpsTotal: record.intent.hubOpsTotal,
      createdAt: new Date().toISOString(),
    };

    record.confirmedOrderCode = orderCode;
    store.orders.unshift(newOrder);
    persistStore(store);

    return res.status(201).json({ order: newOrder });
  });

  app.get('/api/orders', (_req, res) => {
    const recent = store.orders.slice(0, 20).map((o) => ({
      orderCode: o.orderCode,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      totalAmount: o.totalAmount,
      farmerDirectPayoutTotal: o.farmerDirectPayoutTotal,
      dropshipSellerPayoutTotal: o.dropshipSellerPayoutTotal,
      itemCount: o.items.reduce((acc, i) => acc + i.quantity, 0),
      buyerSegment: o.customer.buyerSegment,
      city: o.customer.city,
      createdAt: o.createdAt,
      items: o.items,
    }));
    res.json({ orders: recent });
  });

  app.get('/api/orders/:orderCode', (req, res) => {
    const code = sanitizeText(req.params.orderCode, 32).toUpperCase();
    const order = store.orders.find((o) => o.orderCode.toUpperCase() === code);
    if (!order) {
      return res.status(404).json({
        error: 'Order not found. Double-check your Order ID (e.g., DE-2026-1001).',
      });
    }
    const phoneDigits = order.customer.phone.replace(/\D/g, '');
    const maskedPhone =
      phoneDigits.length >= 4 ? `•••••• ${phoneDigits.slice(-4)}` : 'Verified Phone';
    return res.json({
      order: {
        ...order,
        customer: {
          ...order.customer,
          phone: maskedPhone,
          email: '',
        },
      },
    });
  });

  // Update optional seller social media & website links across seller profile and all their products
  app.patch('/api/sellers/social-links', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid social links payload.' });
    }
    const storefrontName = sanitizeText(body.storefrontName, 90);
    if (storefrontName.length < 2) {
      return res.status(400).json({ error: 'Please select a valid seller studio or storefront.' });
    }

    const hasStorefront = store.products.some((p) => p.storefrontName === storefrontName);
    if (!hasStorefront) {
      return res.status(404).json({ error: 'Seller storefront not found.' });
    }

    // Validate each provided link strictly (optional fields may be blank to clear)
    const rawLinks = (body.socialLinks && typeof body.socialLinks === 'object'
      ? body.socialLinks
      : {}) as Record<string, unknown>;
    const sanitized = sanitizeSocialLinks(rawLinks);

    for (const key of ['instagram', 'facebook', 'youtube', 'pinterest', 'website'] as const) {
      const rawVal = typeof rawLinks[key] === 'string' ? rawLinks[key].trim() : '';
      if (rawVal.length > 0 && !sanitized[key]) {
        return res.status(400).json({
          error: `Please enter a valid web link (http:// or https://) for ${key.charAt(0).toUpperCase() + key.slice(1)}.`,
        });
      }
    }

    store.sellerSocials[storefrontName] = sanitized;
    const updatedProducts: Product[] = [];
    for (const product of store.products) {
      if (product.storefrontName === storefrontName) {
        product.socialLinks = Object.keys(sanitized).length > 0 ? sanitized : undefined;
        updatedProducts.push(product);
      }
    }
    persistStore(store);

    return res.json({
      storefrontName,
      socialLinks: sanitized,
      updatedProducts,
    });
  });

  // Custom Art Requests — List all requests
  app.get('/api/custom-requests', (_req, res) => {
    res.json({ requests: store.customRequests });
  });

  // Custom Art Requests — Customer submits a personalized art request
  app.post('/api/custom-requests', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid custom art request.' });
    }

    const customerName = sanitizeText(body.customerName, 70);
    const customerContact = sanitizeText(body.customerContact, 60);
    const targetStorefront = sanitizeText(body.targetStorefront, 90) || 'Any CraftLoom Creator';
    const matchedSeller = store.products.find((p) => p.storefrontName === targetStorefront);
    const targetSellerName =
      matchedSeller?.sellerName ||
      sanitizeText(body.targetSellerName, 70) ||
      'CraftLoom Makers';
    const productId = sanitizeText(body.productId, 60) || undefined;

    const artStyle = sanitizeText(body.artStyle, 60);
    const size = sanitizeText(body.size, 80);
    const colors = sanitizeText(body.colors, 120);
    const budgetInr = Math.round(Number(body.budgetInr));
    const deadline = sanitizeText(body.deadline, 40);
    const description = sanitizeText(body.description, 800);
    const referenceImageUrl = validateUploadedImageUrl(body.referenceImageUrl);

    if (customerName.length < 2) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }
    if (customerContact.length < 5) {
      return res.status(400).json({ error: 'Please enter a phone number or email so the artist can reply.' });
    }
    if (artStyle.length < 2) {
      return res.status(400).json({ error: 'Please choose an art style.' });
    }
    if (size.length < 2) {
      return res.status(400).json({ error: 'Please enter the size you want (for example, A4 or 12×16 in).' });
    }
    if (!Number.isFinite(budgetInr) || budgetInr < 100 || budgetInr > 250000) {
      return res.status(400).json({ error: 'Please enter a budget between ₹100 and ₹2,50,000.' });
    }
    if (deadline.length < 3) {
      return res.status(400).json({ error: 'Please pick a target deadline or timeframe.' });
    }
    if (description.length < 10) {
      return res.status(400).json({ error: 'Please describe your custom art idea in at least a sentence.' });
    }

    const newRequest: CustomArtRequest = {
      id: `creq-${crypto.randomUUID().slice(0, 8)}`,
      targetStorefront,
      targetSellerName,
      productId,
      customerName,
      customerContactMasked: maskContact(customerContact),
      artStyle,
      size,
      colors: colors || 'Artist’s choice',
      budgetInr,
      deadline,
      description,
      referenceImageUrl,
      status: 'open',
      responses: [],
      createdAt: new Date().toISOString(),
    };

    store.customRequests.unshift(newRequest);
    persistStore(store);

    return res.status(201).json({ request: newRequest });
  });

  // Custom Art Requests — Seller responds with questions, quoted price, and completion time
  app.post('/api/custom-requests/:id/respond', (req, res) => {
    const id = sanitizeText(req.params.id, 60);
    const request = store.customRequests.find((r) => r.id === id);
    if (!request) {
      return res.status(404).json({ error: 'Custom art request not found.' });
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid response payload.' });
    }

    const storefrontName = sanitizeText(body.storefrontName, 90) || request.targetStorefront;
    const matchedSeller = store.products.find((p) => p.storefrontName === storefrontName);
    const sellerName =
      sanitizeText(body.sellerName, 70) || matchedSeller?.sellerName || request.targetSellerName;
    const questions = sanitizeText(body.questions, 600);
    const estimatedCompletion = sanitizeText(body.estimatedCompletion, 80);
    const rawQuote = body.quotedPriceInr;
    const hasQuote = rawQuote !== undefined && rawQuote !== null && String(rawQuote).trim() !== '';
    const quotedPriceInr = hasQuote ? Math.round(Number(rawQuote)) : undefined;

    if (questions.length < 4) {
      return res.status(400).json({ error: 'Please write a message or question for the buyer.' });
    }
    if (estimatedCompletion.length < 2) {
      return res.status(400).json({ error: 'Please share an estimated completion time (e.g., 5–7 days).' });
    }
    if (
      quotedPriceInr !== undefined &&
      (!Number.isFinite(quotedPriceInr) || quotedPriceInr < 50 || quotedPriceInr > 250000)
    ) {
      return res.status(400).json({ error: 'Quoted price must be between ₹50 and ₹2,50,000.' });
    }

    const VALID_CUSTOM_STATUSES: readonly CustomRequestStatus[] = [
      'replied',
      'quoted',
      'accepted',
      'declined',
    ];
    const requestedStatus = body.status as CustomRequestStatus | undefined;
    const nextStatus: CustomRequestStatus =
      requestedStatus && VALID_CUSTOM_STATUSES.includes(requestedStatus)
        ? requestedStatus
        : quotedPriceInr
          ? 'quoted'
          : 'replied';

    const reply: CustomArtSellerReply = {
      id: `crep-${crypto.randomUUID().slice(0, 8)}`,
      sellerName,
      storefrontName,
      questions,
      quotedPriceInr,
      estimatedCompletion,
      createdAt: new Date().toISOString(),
    };

    request.responses.push(reply);
    request.status = nextStatus;
    persistStore(store);

    return res.status(201).json({ request, reply });
  });

  // Server-side Gemini AI Helper
  const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  };

  // AI Feature 1: Smart Art & Gift Finder across live marketplace catalog
  app.post('/api/ai/recommend', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'AI assistant is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const body = req.body as Record<string, unknown> | null;
    const query = sanitizeText(body?.query, 280);
    if (query.length < 3) {
      return res.status(400).json({ error: 'Describe what you are looking for (at least 3 characters).' });
    }

    const catalogSummary = store.products.map((p) => ({
      id: p.id,
      title: p.title,
      category: CATEGORY_MAP[p.category]?.label ?? p.category,
      price: p.pricePerKg,
      unit: p.pricingUnit === 'per_piece' ? 'piece' : 'kg',
      allowBids: p.allowBids,
      minBidPrice: p.minBidPrice,
      rating: p.rating ?? 4.8,
      seller: p.storefrontName,
      uses: p.buyerUses.slice(0, 3),
    }));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Shopper request: "${query}"\n\nAvailable CraftLoom catalog:\n${JSON.stringify(catalogSummary)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are the friendly CraftLoom Art & Gift Shopper AI. Pick up to 3 best-matching products strictly from the provided catalog IDs. Write in warm, simple everyday English. Keep headline under 18 words and each reason under 22 words. If allowBids is true, suggest a fair offer price between minBidPrice and price.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    suggestedOfferPrice: { type: Type.INTEGER },
                  },
                  required: ['productId', 'reason'],
                },
              },
            },
            required: ['headline', 'recommendations'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        recommendations?: { productId: string; reason: string; suggestedOfferPrice?: number }[];
      };

      const validIds = new Set(store.products.map((p) => p.id));
      const cleanRecs = (parsed.recommendations ?? [])
        .filter((r) => validIds.has(r.productId))
        .slice(0, 3)
        .map((r) => {
          const prod = store.products.find((p) => p.id === r.productId);
          const boundedOffer =
            prod && prod.allowBids && typeof r.suggestedOfferPrice === 'number'
              ? Math.max(prod.minBidPrice, Math.min(prod.pricePerKg, Math.round(r.suggestedOfferPrice)))
              : undefined;
          return {
            productId: r.productId,
            reason: sanitizeText(r.reason, 180),
            suggestedOfferPrice: boundedOffer,
          };
        });

      return res.json({
        headline: sanitizeText(parsed.headline, 140) || 'Here are the best handmade matches for you:',
        recommendations: cleanRecs,
      });
    } catch (err) {
      console.error('Gemini /api/ai/recommend error:', err);
      return res.status(502).json({
        error: 'Could not reach the AI Art Finder right now. Please try again in a moment.',
      });
    }
  });

  // AI Feature 2: Smart Listing Writer & Price Advisor for Sellers
  app.post('/api/ai/listing-assistant', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'AI assistant is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const body = req.body as Record<string, unknown> | null;
    const idea = sanitizeText(body?.idea, 300);
    const categoryHint = VALID_CATEGORIES.includes(body?.category as ProductCategory)
      ? (body?.category as ProductCategory)
      : undefined;
    const unitHint: PricingUnit = body?.pricingUnit === 'per_kg' ? 'per_kg' : 'per_piece';

    if (idea.length < 3) {
      return res.status(400).json({ error: 'Tell the AI a few words about the art or item you want to sell.' });
    }

    const categoryList = PRODUCT_CATEGORIES.map((c) => `${c.id} (${c.label})`).join(', ');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Seller idea: "${idea}"\nCurrent category hint: ${categoryHint ?? 'auto'}\nSold as: ${unitHint === 'per_piece' ? 'per piece' : 'per kg'}\nValid categories: ${categoryList}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You help independent artists and makers write simple, appealing marketplace listings in Indian Rupees (INR). Return clear everyday English: a catchy title (under 65 chars), 1-line subtitle (under 110 chars), friendly 2-sentence description (under 320 chars), realistic INR suggestedPrice (between 150 and 4500), suggestedMinBid (about 78-85% of suggestedPrice), one exact suggestedCategory ID from the valid list, and 3 short buyerUses.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              description: { type: Type.STRING },
              suggestedPrice: { type: Type.INTEGER },
              suggestedMinBid: { type: Type.INTEGER },
              suggestedCategory: { type: Type.STRING },
              buyerUses: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'title',
              'subtitle',
              'description',
              'suggestedPrice',
              'suggestedMinBid',
              'suggestedCategory',
              'buyerUses',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const suggestedCategory = VALID_CATEGORIES.includes(parsed.suggestedCategory as ProductCategory)
        ? (parsed.suggestedCategory as ProductCategory)
        : categoryHint ?? 'doodles';

      const suggestedPrice = Math.max(
        80,
        Math.min(25000, Math.round(Number(parsed.suggestedPrice) || 450)),
      );
      const rawMinBid = Math.round(Number(parsed.suggestedMinBid) || suggestedPrice * 0.8);
      const suggestedMinBid = Math.max(
        50,
        Math.min(suggestedPrice - 10, rawMinBid),
      );

      return res.json({
        title: sanitizeText(parsed.title, 85),
        subtitle: sanitizeText(parsed.subtitle, 140),
        description: sanitizeText(parsed.description, 450),
        suggestedPrice,
        suggestedMinBid,
        suggestedCategory,
        buyerUses: Array.isArray(parsed.buyerUses)
          ? parsed.buyerUses.map((u) => sanitizeText(u, 40)).filter(Boolean).slice(0, 3)
          : ['Home decor', 'Handmade gifts'],
      });
    } catch (err) {
      console.error('Gemini /api/ai/listing-assistant error:', err);
      return res.status(502).json({
        error: 'Could not generate a listing draft right now. Please try again.',
      });
    }
  });

  // AI Feature 3: Smart Bid & Offer Coach inside Product Detail Modal
  app.post('/api/ai/bid-coach', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'AI assistant is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const body = req.body as Record<string, unknown> | null;
    const productId = sanitizeText(body?.productId, 60);
    const quantity = Math.max(1, Math.min(50, Math.round(Number(body?.quantity) || 1)));
    const product = store.products.find((p) => p.id === productId);

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (!product.allowBids) {
      return res.status(400).json({ error: 'This item has a fixed price.' });
    }

    const packGrams = product.pricingUnit === 'per_piece' ? 0 : Number(body?.packGrams) || 250;
    const askUnit = calculatePackUnitPrice(product.pricePerKg, packGrams, product.pricingUnit);
    const minUnit = calculatePackUnitPrice(product.minBidPrice, packGrams, product.pricingUnit);
    const existingOffers = (product.bids ?? []).map((b) => ({
      unitPrice: b.offeredUnitPrice,
      status: b.status,
    }));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Item: "${product.title}" by ${product.storefrontName}\nAsking unit price: ₹${askUnit}\nMinimum accepted floor: ₹${minUnit}\nBuyer quantity: ${quantity}\nExisting offers: ${JSON.stringify(existingOffers)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a fair, friendly CraftLoom Offer Coach. Suggest a realistic offer price in INR between the minimum floor and asking price that respects the handmade artist while giving the buyer a good deal. Also write a warm 1-sentence politeNote to the maker (under 110 chars) and a short 1-sentence tip (under 110 chars).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedOfferPrice: { type: Type.INTEGER },
              politeNote: { type: Type.STRING },
              tip: { type: Type.STRING },
            },
            required: ['suggestedOfferPrice', 'politeNote', 'tip'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const rawOffer = Math.round(Number(parsed.suggestedOfferPrice) || Math.round((askUnit + minUnit) / 2));
      const suggestedOfferPrice = Math.max(minUnit, Math.min(askUnit, rawOffer));

      return res.json({
        suggestedOfferPrice,
        politeNote: sanitizeText(parsed.politeNote, 150),
        tip: sanitizeText(parsed.tip, 150),
      });
    } catch (err) {
      console.error('Gemini /api/ai/bid-coach error:', err);
      return res.status(502).json({
        error: 'Could not get an AI offer suggestion right now. Please try again.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CraftLoom server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
