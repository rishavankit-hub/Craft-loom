import { Menu, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CheckoutDrawer } from './components/CheckoutDrawer.tsx';
import { CraftLoomLogo } from './components/CraftLoomLogo.tsx';
import { CustomArtView } from './components/CustomArtView.tsx';
import { FarmerPortalView } from './components/FarmerPortalView.tsx';
import { MarketplaceView } from './components/MarketplaceView.tsx';
import { OrderTrackingView } from './components/OrderTrackingView.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { SellerDashboardView } from './components/SellerDashboardView.tsx';
import { SellerProfileModal } from './components/SellerProfileModal.tsx';
import { SEED_PRODUCTS } from './data/seedCatalog.ts';
import type {
  BidOffer,
  CartItem,
  CustomArtRequest,
  MarketplaceSummary,
  OrderRecord,
  Product,
} from './types.ts';

type ActiveTab = 'marketplace' | 'custom' | 'list' | 'bids' | 'track';
type ThemeMode = 'prism_light' | 'prism_dark';

const CART_STORAGE_KEY = 'dry_and_earn_cart_v1';
const SAVED_STORAGE_KEY = 'dry_and_earn_saved_v1';
const THEME_STORAGE_KEY = 'craftloom_prism_theme_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('marketplace');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'prism_light' || saved === 'prism_dark') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'prism_light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'prism_dark') {
      root.classList.add('dark');
      root.classList.remove('theme-light');
    } else {
      root.classList.remove('dark');
      root.classList.remove('theme-light');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [customRequests, setCustomRequests] = useState<CustomArtRequest[]>([]);
  const [summary, setSummary] = useState<MarketplaceSummary | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [selectedProductId, setSelectedProductId] = useState<string | null>(() => {
    try {
      const itemParam = new URLSearchParams(window.location.search).get('item');
      return itemParam || null;
    } catch {
      return null;
    }
  });
  const selectedProduct = products.find((p) => p.id === selectedProductId) ?? null;
  const [selectedSellerStorefront, setSelectedSellerStorefront] = useState<string | null>(null);
  const [customArtTarget, setCustomArtTarget] = useState<{
    storefrontName: string;
    sellerName: string;
    productId?: string;
  } | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [trackedOrderCode, setTrackedOrderCode] = useState<string | null>(null);
  const [recentSessionOrders, setRecentSessionOrders] = useState<OrderRecord[]>([]);

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(SAVED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as string[];
      }
    } catch {
      // Ignore storage errors
    }
    return ['prod-craft-resin-marigold-tray'];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage errors
    }
  }, [savedIds]);

  const handleToggleSave = (productId: string) => {
    setSavedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as CartItem[];
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  const fetchMarketplaceData = useCallback(async () => {
    try {
      const [prodRes, sumRes, customRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/summary'),
        fetch('/api/custom-requests'),
      ]);
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        if (Array.isArray(prodData.products)) {
          setProducts(prodData.products as Product[]);
        }
      }
      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setSummary(sumData as MarketplaceSummary);
      }
      if (customRes.ok) {
        const customData = await customRes.json();
        if (Array.isArray(customData.requests)) {
          setCustomRequests(customData.requests as CustomArtRequest[]);
        }
      }
    } catch {
      // Retain seeded fallback products if server is momentarily unavailable
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void fetchMarketplaceData();
  }, [fetchMarketplaceData]);

  const handleAddToBag = (product: Product, packGrams: number, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.productId === product.id &&
          item.packGrams === packGrams &&
          !item.acceptedBidId,
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id &&
          item.packGrams === packGrams &&
          !item.acceptedBidId
            ? { ...item, quantity: Math.min(25, item.quantity + quantity) }
            : item,
        );
      }
      return [...prev, { productId: product.id, packGrams, quantity }];
    });
  };

  const handleCheckoutAcceptedBid = (product: Product, bid: BidOffer) => {
    setCart((prev) => {
      const exists = prev.some((item) => item.acceptedBidId === bid.id);
      if (exists) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          packGrams: bid.packGrams,
          quantity: bid.quantity,
          acceptedBidId: bid.id,
          negotiatedUnitPrice: bid.offeredUnitPrice,
        },
      ];
    });
    setSelectedProductId(null);
    setBagOpen(true);
  };

  const handleUpdateQuantity = (
    productId: string,
    packGrams: number,
    delta: number,
    acceptedBidId?: string,
  ) => {
    if (acceptedBidId) return;
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId &&
          item.packGrams === packGrams &&
          !item.acceptedBidId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string, packGrams: number, acceptedBidId?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.productId === productId &&
            item.packGrams === packGrams &&
            (item.acceptedBidId ?? undefined) === acceptedBidId
          ),
      ),
    );
  };

  const handleOrderConfirmed = (order: OrderRecord) => {
    setCart([]);
    setRecentSessionOrders((prev) => [order, ...prev]);
    void fetchMarketplaceData();
  };

  const handleProductCreated = (product: Product) => {
    setProducts((prev) => [product, ...prev]);
    void fetchMarketplaceData();
  };

  const handleProductUpdated = (updated: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    void fetchMarketplaceData();
  };

  const handleProductsBatchUpdated = (updatedList: Product[]) => {
    const byId = new Map(updatedList.map((p) => [p.id, p]));
    setProducts((prev) => prev.map((p) => byId.get(p.id) ?? p));
    void fetchMarketplaceData();
  };

  const handleCustomRequestCreated = (created: CustomArtRequest) => {
    setCustomRequests((prev) => [created, ...prev]);
  };

  const handleCustomRequestUpdated = (updated: CustomArtRequest) => {
    setCustomRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const navigateTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCustomArt = (storefrontName: string, sellerName: string, productId?: string) => {
    setCustomArtTarget({ storefrontName, sellerName, productId });
    navigateTab('custom');
  };

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'marketplace', label: 'Marketplace' },
    { id: 'custom', label: 'Custom Art' },
    { id: 'list', label: 'List Product' },
    { id: 'bids', label: 'Seller Hub' },
    { id: 'track', label: 'Track Order' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Strict 1-Row, 3-Zone Top Bar Contract with Subtle Colourful Top Hairline */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="prism-ribbon h-[3px] w-full" aria-hidden="true" />
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-element Brand Logo Lockup */}
          <button
            type="button"
            aria-label="CraftLoom Home"
            onClick={() => navigateTab('marketplace')}
            className="inline-flex items-center rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            <CraftLoomLogo size="md" />
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action (Bag) + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="soothing-btn inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">
                {totalBagCount > 0 ? `Bag (${totalBagCount})` : 'Bag'}
              </span>
            </button>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((open) => !open)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-strong)] text-[var(--text-primary)] md:hidden"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${
                    activeTab === item.id
                      ? 'bg-[var(--bg-subtle)] text-[var(--accent-text)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'marketplace' && (
          <MarketplaceView
            products={products}
            summary={summary}
            loading={loadingCatalog}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onSelectProduct={(product) => setSelectedProductId(product.id)}
            onQuickAdd={(product, packGrams) => handleAddToBag(product, packGrams, 1)}
            onNavigateTab={navigateTab}
            onOpenSellerProfile={(storefrontName) => setSelectedSellerStorefront(storefrontName)}
          />
        )}

        {activeTab === 'custom' && (
          <CustomArtView
            products={products}
            customRequests={customRequests}
            initialTarget={customArtTarget}
            onRequestCreated={handleCustomRequestCreated}
            onOpenSellerProfile={(storefrontName) => setSelectedSellerStorefront(storefrontName)}
            onOpenSellerHub={() => navigateTab('bids')}
          />
        )}

        {activeTab === 'list' && (
          <FarmerPortalView
            products={products}
            summary={summary}
            onProductCreated={handleProductCreated}
            onViewMarketplace={() => navigateTab('marketplace')}
            onOpenBidsDashboard={() => navigateTab('bids')}
          />
        )}

        {activeTab === 'bids' && (
          <SellerDashboardView
            products={products}
            customRequests={customRequests}
            summary={summary}
            onProductUpdated={handleProductUpdated}
            onProductsBatchUpdated={handleProductsBatchUpdated}
            onCustomRequestUpdated={handleCustomRequestUpdated}
            onOpenSellerProfile={(storefrontName) => setSelectedSellerStorefront(storefrontName)}
            onListNewProduct={() => navigateTab('list')}
          />
        )}

        {activeTab === 'track' && (
          <OrderTrackingView
            initialOrderCode={trackedOrderCode}
            recentSessionOrders={recentSessionOrders}
          />
        )}
      </main>

      {/* Editorial Footer with Soothing Theme Switcher */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 md:flex-row md:items-center">
          <div>
            <CraftLoomLogo size="sm" />
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              Open marketplace for handmade art, custom commissions, dried goods &amp; live offers
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => navigateTab('marketplace')}
              className="hover:text-[var(--text-primary)]"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => navigateTab('custom')}
              className="hover:text-[var(--text-primary)]"
            >
              Custom Art
            </button>
            <button
              type="button"
              onClick={() => navigateTab('list')}
              className="hover:text-[var(--text-primary)]"
            >
              List Product
            </button>
            <button
              type="button"
              onClick={() => navigateTab('bids')}
              className="hover:text-[var(--text-primary)]"
            >
              Seller Hub
            </button>
            <button
              type="button"
              onClick={() => navigateTab('track')}
              className="hover:text-[var(--text-primary)]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() =>
                setTheme((curr) => (curr === 'prism_light' ? 'prism_dark' : 'prism_light'))
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
            >
              {theme === 'prism_light' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                  Midnight Mode
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-[var(--star-fill)]" aria-hidden="true" />
                  Colourful Day
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      {/* Contiguous Product Detail & Live Bidding Modal */}
      <ProductDetailModal
        product={selectedProduct}
        isSaved={selectedProduct ? savedIds.includes(selectedProduct.id) : false}
        onToggleSave={handleToggleSave}
        onClose={() => setSelectedProductId(null)}
        onAddToBag={handleAddToBag}
        onProductUpdated={handleProductUpdated}
        onCheckoutAcceptedBid={handleCheckoutAcceptedBid}
        onOpenSellerProfile={(storefrontName) => setSelectedSellerStorefront(storefrontName)}
        onRequestCustomArt={handleStartCustomArt}
      />

      {/* Seller Profile Modal with Social Media Links & Custom Art CTA */}
      <SellerProfileModal
        storefrontName={selectedSellerStorefront}
        products={products}
        onClose={() => setSelectedSellerStorefront(null)}
        onSelectProduct={(product) => setSelectedProductId(product.id)}
        onRequestCustomArt={(storefrontName, sellerName) =>
          handleStartCustomArt(storefrontName, sellerName)
        }
      />

      {/* Slide-Over Shopping Bag & Integrated Secure Payment Checkout */}
      <CheckoutDrawer
        isOpen={bagOpen}
        cart={cart}
        products={products}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onOrderConfirmed={handleOrderConfirmed}
        onViewOrderTracking={(code) => {
          setTrackedOrderCode(code);
          navigateTab('track');
        }}
      />
    </div>
  );
}
