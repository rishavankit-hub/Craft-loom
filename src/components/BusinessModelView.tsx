import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { formatInr } from '../utils/formatters.ts';

interface ScenarioPreset {
  id: string;
  label: string;
  yieldPct: number;
  pricePerKg: number;
}

const SCENARIOS: ScenarioPreset[] = [
  { id: 'evidence', label: '5.0% Evidence Check', yieldPct: 5.0, pricePerKg: 350 },
  { id: 'planning', label: '7.5% Planning Case', yieldPct: 7.5, pricePerKg: 450 },
  { id: 'target', label: '10.0% Target Case', yieldPct: 10.0, pricePerKg: 450 },
  { id: 'upper', label: '12.3% Upper Scenario', yieldPct: 12.3, pricePerKg: 450 },
];

const MONTHLY_FRESH_KG = 10000;
const BASE_MONTHLY_COST_INR = 259000;
const LAUNCH_CAPEX_LOW = 1000000;
const LAUNCH_CAPEX_HIGH = 1748000;

export function BusinessModelView({ onStartSelling }: { onStartSelling: () => void }) {
  const [yieldPct, setYieldPct] = useState<number>(7.5);
  const [pricePerKg, setPricePerKg] = useState<number>(450);

  const driedKg = Math.round(MONTHLY_FRESH_KG * (yieldPct / 100));
  const monthlyGrossSales = driedKg * pricePerKg;
  const monthlySurplus = monthlyGrossSales - BASE_MONTHLY_COST_INR;
  const womenPartnerShare = monthlySurplus > 0 ? Math.round(monthlySurplus * 0.65) : 0;
  const operatingTeamShare = monthlySurplus > 0 ? Math.round(monthlySurplus * 0.35) : 0;
  const paybackLowMonths =
    monthlySurplus > 0 ? Math.round(LAUNCH_CAPEX_LOW / monthlySurplus) : null;
  const paybackHighMonths =
    monthlySurplus > 0 ? Math.round(LAUNCH_CAPEX_HIGH / monthlySurplus) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-6 py-12 pb-20">
      {/* Header */}
      <section className="flex flex-col justify-between gap-6 border-b border-[var(--border-subtle)] pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[var(--accent-text)]">
            Ranchi Solar Drying Commercial Case · Direct &amp; Dropship Model
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Solar Drying Business Model &amp; Hub Economics
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Every pricing benchmark, capacity tier, and automatic settlement split on this
            marketplace is built around the Ranchi commercial solar-drying hub—converting 10,000
            kg/month of seasonal surplus into shelf-stable food ingredients and botanical crafts
            sold both directly and through independent dropship storefronts.
          </p>
        </div>

        <a
          href="/assets/aistudio/Solar_Dryer_Business_Model_340841bd.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--solid)] hover:text-[var(--solid-ink)] whitespace-nowrap shrink-0"
        >
          Open Proposal Deck (PDF)
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </section>

      {/* Interactive Ranchi Commercial Hub Economics Calculator */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--hero-border)] bg-[var(--hero-bg)] px-6 py-6 text-[var(--hero-text)] sm:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium text-[#F0B44C]">
                Interactive Unit Economics · 10 Paired 2-Day Cycles (10,000 kg Fresh/Month)
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[var(--hero-text)]">
                Ranchi Paired Solar Hub Surplus &amp; Payback Simulator
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {SCENARIOS.map((sc) => {
                const active =
                  Math.abs(yieldPct - sc.yieldPct) < 0.05 && pricePerKg === sc.pricePerKg;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setYieldPct(sc.yieldPct);
                      setPricePerKg(sc.pricePerKg);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'bg-white/10 text-[var(--hero-subtext)] hover:bg-white/20'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                <label htmlFor="sim-yield">Verified Drying Yield (%)</label>
                <span className="font-mono text-sm tabular-nums">
                  {yieldPct.toFixed(1)}% ({driedKg.toLocaleString('en-IN')} kg dried)
                </span>
              </div>
              <input
                id="sim-yield"
                type="range"
                min={5.0}
                max={12.5}
                step={0.1}
                value={yieldPct}
                onChange={(e) => setYieldPct(Number(e.target.value))}
                className="mt-2.5 w-full accent-[var(--accent)]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                <span>5.0% Evidence</span>
                <span>7.5% Plan</span>
                <span>10.0% Target</span>
                <span>12.3% Upper</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                <label htmlFor="sim-price">Realized Sale Price (₹ / kg)</label>
                <span className="font-mono text-sm tabular-nums">{formatInr(pricePerKg)}/kg</span>
              </div>
              <input
                id="sim-price"
                type="range"
                min={300}
                max={600}
                step={10}
                value={pricePerKg}
                onChange={(e) => setPricePerKg(Number(e.target.value))}
                className="mt-2.5 w-full accent-[var(--accent)]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                <span>₹300/kg</span>
                <span>₹450/kg Base</span>
                <span>₹600/kg</span>
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                800 sq ft Hub Footprint (32 × 25 ft)
              </p>
              <div className="mt-2.5 flex h-6 overflow-hidden rounded-md font-mono text-[10px] font-semibold">
                <div
                  className="flex items-center justify-center bg-[var(--solid)] text-[var(--solid-ink)]"
                  style={{ width: '48%' }}
                >
                  2 Solar Units · 384 sq ft
                </div>
                <div
                  className="flex items-center justify-center bg-[var(--accent)] text-[var(--accent-ink)]"
                  style={{ width: '24%' }}
                >
                  Prep · 192
                </div>
                <div
                  className="flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                  style={{ width: '28%' }}
                >
                  Aisle · 224
                </div>
              </div>
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                60 drying trays (720 sq ft area) · 10 forced-convection fans · Base operating cost
                ₹2.59L/mo (₹1.50L raw input at ₹15/kg + 3 paid operators + packaging + rent).
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Monthly Gross Sales</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {formatInr(monthlyGrossSales)}
                </p>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {driedKg.toLocaleString('en-IN')} kg @ {formatInr(pricePerKg)}/kg
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">Monthly Operating Surplus</p>
                <p
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    monthlySurplus >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger-text)]'
                  }`}
                >
                  {monthlySurplus >= 0
                    ? formatInr(monthlySurplus)
                    : `-${formatInr(Math.abs(monthlySurplus))}`}
                </p>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  After ₹2,59,000 monthly operating base
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[var(--border-strong)] pt-5">
              <div>
                <p className="font-mono text-lg font-bold text-[var(--accent-text)] tabular-nums">
                  {formatInr(womenPartnerShare)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Women partners (65%)</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                  {formatInr(operatingTeamShare)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Operating team (35%)</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                  {paybackLowMonths && paybackHighMonths
                    ? `${paybackLowMonths}–${paybackHighMonths} mo`
                    : 'Loss at 5%'}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Full-retention payback
                </p>
              </div>
            </div>

            <p className="mt-5 text-[11px] text-[var(--text-muted)]">
              One-time launch cash estimate: ₹10L – ₹17.48L (two paired commercial units
              ₹4.10L–₹6.88L, site prep, slicers, sealers, and working capital). Excludes finance,
              tax, and seasonal downtime.
            </p>
          </div>
        </div>
      </section>

      {/* Neutral Capacity Tiers Table */}
      <section>
        <p className="text-xs font-medium text-[var(--accent-text)]">
          Match Capacity to Supply &amp; Demand
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
          Solar Drying Capacity Tiers
        </h2>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--hero-bg)] text-xs font-semibold text-[var(--hero-text)]">
                <th className="px-5 py-3.5">Capacity Tier</th>
                <th className="px-5 py-3.5">Typical Operator</th>
                <th className="px-5 py-3.5">Batch Capacity</th>
                <th className="px-5 py-3.5">Farm Scale</th>
                <th className="px-5 py-3.5 text-right">Indicative Setup Range</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
              <tr>
                <td className="px-5 py-4 font-semibold text-[var(--text-primary)]">Starter Tier</td>
                <td className="px-5 py-4 text-[var(--text-secondary)]">
                  Small growers &amp; micro-units
                </td>
                <td className="px-5 py-4 font-mono text-[var(--text-primary)] tabular-nums">
                  Up to 40 kg
                </td>
                <td className="px-5 py-4 text-[var(--text-secondary)]">Up to 5 acres</td>
                <td className="px-5 py-4 text-right text-[var(--text-muted)]">
                  Price by quotation
                </td>
              </tr>
              <tr className="bg-[var(--bg-subtle)]/60">
                <td className="px-5 py-4 font-semibold text-[var(--text-primary)]">
                  SHG Group Tier
                </td>
                <td className="px-5 py-4 text-[var(--text-secondary)]">
                  Farmers, SHGs, local processors
                </td>
                <td className="px-5 py-4 font-mono text-[var(--text-primary)] tabular-nums">
                  40 – 100 kg
                </td>
                <td className="px-5 py-4 text-[var(--text-secondary)]">5 – 20 acres</td>
                <td className="px-5 py-4 text-right font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                  ₹31,500 – ₹1,35,000
                </td>
              </tr>
              <tr>
                <td className="px-5 py-4 font-semibold text-[var(--accent-text)]">
                  Commercial Hub Tier
                </td>
                <td className="px-5 py-4 text-[var(--text-secondary)]">
                  FPOs &amp; regional dispatch hubs
                </td>
                <td className="px-5 py-4 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                  Up to 500 kg
                </td>
                <td className="px-5 py-4 text-[var(--text-secondary)]">20+ acres</td>
                <td className="px-5 py-4 text-right font-mono font-semibold text-[var(--accent-text)] tabular-nums">
                  ₹2,04,972 – ₹3,44,137
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Three Selling Paths & 90-Day Pilot Roadmap */}
      <section className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7">
          <p className="text-xs font-medium text-[var(--accent-text)]">Open Participation Paths</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
            Three Ways to Earn on Dry &amp; Earn
          </h2>

          <div className="mt-6 space-y-5">
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <p className="font-mono text-xs text-[var(--accent-text)]">
                Path 01 · Shared Operations
              </p>
              <h3 className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                Managed Hub Partnership (65 / 35 Split)
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Women partner or SHG contributes site and local supply network; operating team runs
                drying, maintenance, and sales with 65% of net surplus routed directly to partners.
              </p>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4">
              <p className="font-mono text-xs text-[var(--positive)]">Path 02 · Independent</p>
              <h3 className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                Direct Seller / Owner-Operated (100% Margin)
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Producers process batches independently and sell directly to local households,
                restaurants, florists, and online buyers—retaining full direct operating margin.
              </p>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4">
              <p className="font-mono text-xs text-[var(--accent-text)]">
                Path 03 · Zero Inventory
              </p>
              <h3 className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                Open Dropship Direct (Anyone Can Sell)
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                Anyone can list verified hub batches under their own brand and retail markup. When
                buyers check out, the source hub packs &amp; dispatches while payouts split
                automatically between the farmer/hub and the dropship seller.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartSelling}
            className="mt-6 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Open Seller &amp; Dropship Studio
          </button>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7">
          <p className="text-xs font-medium text-[var(--accent-text)]">Pilot &amp; Governance</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
            90-Day Pilot Roadmap
          </h2>

          <ol className="mt-6 space-y-5">
            {[
              {
                phase: 'Weeks 1 – 3',
                title: 'Site, Quotes & Agreements',
                detail:
                  'Select women-led site in Ranchi, confirm solar equipment quotes, formalize asset-use rights, and onboard initial direct & dropship sellers.',
              },
              {
                phase: 'Weeks 4 – 8',
                title: 'Measured Food & Flower Trials',
                detail:
                  'Run small trial batches of tomatoes, onions, potatoes, and pressed petals; log actual yield, labor, moisture, and realized sale price.',
              },
              {
                phase: 'Weeks 9 – 12',
                title: 'Reconcile & Scale Proven SKUs',
                detail:
                  'Audit direct payouts to women SHG accounts and dropship sellers; expand only products with verified repeat local and B2B demand.',
              },
            ].map((item) => (
              <li key={item.phase} className="border-t border-[var(--border-subtle)] pt-4">
                <p className="font-mono text-xs font-semibold text-[var(--accent-text)]">
                  {item.phase}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
