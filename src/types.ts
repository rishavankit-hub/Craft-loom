export type ProductCategory =
  | 'doodles'
  | 'paintings'
  | 'sketches'
  | 'art_craft'
  | 'clay_pottery'
  | 'paper_craft'
  | 'textile_art'
  | 'digital_prints'
  | 'flower'
  | 'food'
  | 'pantry';

export type FulfillmentType = 'direct' | 'dropship';

export type PricingUnit = 'per_kg' | 'per_piece';

export type CapacityTier = 'starter' | 'group' | 'commercial';

export type ParticipationPath = 'managed_partnership' | 'owner_operated' | 'dropship_partner';

export type ProductFormFactor =
  | 'Doodle Art'
  | 'Painting'
  | 'Pencil Sketch'
  | 'Clay & Pottery'
  | 'Paper Craft'
  | 'Embroidery & Thread'
  | 'Poster / Print'
  | 'Resin Craft'
  | 'Framed Art'
  | 'Botanical Decor'
  | 'Handcrafted'
  | 'Pressed Petals'
  | 'Halves'
  | 'Flakes'
  | 'Slices'
  | 'Powder'
  | 'Whole Dried'
  | 'Curated Pack';

export type ArtworkPreset =
  | 'art_doodle'
  | 'art_painting'
  | 'art_sketch'
  | 'art_pottery'
  | 'art_paper_craft'
  | 'art_embroidery'
  | 'art_poster_print'
  | 'craft_resin_tray'
  | 'craft_framed_art'
  | 'craft_botanical_candle'
  | 'photo_tomatoes'
  | 'photo_harvest'
  | 'botanical_tomato_powder'
  | 'botanical_onion'
  | 'botanical_potato'
  | 'botanical_herbs'
  | 'botanical_marigold'
  | 'botanical_rose_hibiscus'
  | 'botanical_jasmine';

export interface PackOption {
  grams: number;
  label: string;
  discountPct: number;
}

export type BidStatus = 'pending' | 'accepted' | 'declined' | 'completed';

export interface BidOffer {
  id: string;
  productId: string;
  bidderName: string;
  bidderContactMasked: string;
  packGrams: number; // 0 when pricingUnit === 'per_piece'
  quantity: number;
  offeredUnitPrice: number; // per selected pack (for per_kg) or per piece (for per_piece)
  offeredBaseRate: number; // normalized per kg or per piece for comparison
  note: string;
  status: BidStatus;
  createdAt: string;
  respondedAt?: string;
}

export interface Product {
  id: string;
  title: string;
  subtitle: string;
  category: ProductCategory;
  formFactor: ProductFormFactor;
  fulfillmentType: FulfillmentType;
  pricingUnit: PricingUnit;
  pricePerKg: number; // Asking price per kg (when per_kg) OR per piece (when per_piece)
  allowBids: boolean;
  minBidPrice: number; // Minimum acceptable bid per kg / per piece
  bids: BidOffer[];
  supplierWholesalePerKg?: number;
  sourceProductId?: string;
  supplierHubName?: string;
  dispatchWindow: string;
  freshBenchmarkPerKg: number;
  dryingYieldPct: number;
  moistureSpecPct: number;
  stockKg: number; // Stock in kg (for per_kg) OR units (for per_piece)
  sellerName: string;
  storefrontName: string;
  village: string;
  capacityTier: CapacityTier;
  participationPath: ParticipationPath;
  payoutAccountMasked: string;
  batchCode: string;
  harvestDate: string;
  description: string;
  buyerUses: string[];
  artwork: ArtworkPreset;
  imageUrl?: string;
  verifiedCreator?: boolean;
  rating?: number;
  reviewCount?: number;
  socialLinks?: SellerSocialLinks;
  featured?: boolean;
  createdAt: string;
}

export interface SellerSocialLinks {
  instagram?: string;
  facebook?: string;
  youtube?: string;
  pinterest?: string;
  website?: string;
}

export type CustomRequestStatus = 'open' | 'replied' | 'quoted' | 'accepted' | 'declined';

export interface CustomArtSellerReply {
  id: string;
  sellerName: string;
  storefrontName: string;
  questions: string;
  quotedPriceInr?: number;
  estimatedCompletion: string;
  createdAt: string;
}

export interface CustomArtRequest {
  id: string;
  targetStorefront: string; // Storefront name or 'Any CraftLoom Creator'
  targetSellerName: string;
  productId?: string;
  customerName: string;
  customerContactMasked: string;
  artStyle: string;
  size: string;
  colors: string;
  budgetInr: number;
  deadline: string;
  description: string;
  referenceImageUrl?: string;
  status: CustomRequestStatus;
  responses: CustomArtSellerReply[];
  createdAt: string;
}

export interface AiRecommendationItem {
  productId: string;
  reason: string;
  suggestedOfferPrice?: number;
}

export interface AiRecommendResponse {
  headline: string;
  recommendations: AiRecommendationItem[];
}

export interface AiListingDraftResponse {
  title: string;
  subtitle: string;
  description: string;
  suggestedPrice: number;
  suggestedMinBid: number;
  suggestedCategory: ProductCategory;
  buyerUses: string[];
}

export interface AiBidCoachResponse {
  suggestedOfferPrice: number;
  politeNote: string;
  tip: string;
}

export interface CartItem {
  productId: string;
  packGrams: number; // 0 for per_piece items
  quantity: number;
  acceptedBidId?: string;
  negotiatedUnitPrice?: number;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod';

export type BuyerSegment = 'household' | 'kitchen_b2b' | 'craft_artisan';

export interface CustomerDetails {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  pincode: string;
  buyerSegment: BuyerSegment;
}

export interface OrderLineItem {
  productId: string;
  title: string;
  fulfillmentType: FulfillmentType;
  pricingUnit: PricingUnit;
  sellerName: string;
  storefrontName: string;
  supplierHubName?: string;
  participationPath: ParticipationPath;
  packGrams: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  acceptedBidId?: string;
  farmerShareAmount: number;
  dropshipMarginAmount: number;
  hubOpsAmount: number;
}

export interface PaymentIntentResponse {
  intentId: string;
  currency: 'INR';
  subtotal: number;
  deliveryFee: number;
  gstAmount: number;
  totalAmount: number;
  farmerDirectPayoutTotal: number;
  dropshipSellerPayoutTotal: number;
  hubOpsTotal: number;
  freeDeliveryThreshold: number;
  items: OrderLineItem[];
  expiresAt: string;
  gatewayMode: 'live_gateway' | 'verified_direct';
}

export interface OrderRecord {
  orderCode: string;
  intentId: string;
  status: 'confirmed' | 'packing' | 'dispatched';
  paymentStatus: 'paid' | 'cod_confirmed';
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentInstrumentSummary: string;
  signatureDigest: string;
  customer: CustomerDetails;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  gstAmount: number;
  totalAmount: number;
  farmerDirectPayoutTotal: number;
  dropshipSellerPayoutTotal: number;
  hubOpsTotal: number;
  createdAt: string;
}

export interface MarketplaceSummary {
  totalProducts: number;
  directListings: number;
  dropshipListings: number;
  openBidListings: number;
  pendingBidsCount: number;
  totalStockKg: number;
  totalOrders: number;
  grossSalesInr: number;
  farmerPayoutsInr: number;
  dropshipPayoutsInr: number;
  activeSellers: number;
}
