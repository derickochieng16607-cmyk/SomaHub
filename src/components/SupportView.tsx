import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HeartHandshake,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { fetchVerifiedDonations } from '../lib/firestoreApi';
import { TAKEDOWN_EMAIL, type DonationItem } from '../types';

const COST_BREAKDOWN = [
  { item: 'Cloud Run Web Hosting & SSR', monthlyKes: 1200, note: 'Scales to zero when idle' },
  { item: 'Firestore Database (Beyond Free Tier)', monthlyKes: 1500, note: '50k reads/day free base quota' },
  { item: 'Custom Domain, TLS & Email Routing', monthlyKes: 350, note: 'Amortized monthly cost' },
  { item: 'Moderation & Open Resource Verification', monthlyKes: 950, note: 'Community upkeep reserve' },
];

const MONTHLY_GOAL_KES = COST_BREAKDOWN.reduce((acc, row) => acc + row.monthlyKes, 0);

const PRELAUNCH_CHECKLIST = [
  'Firebase Authentication authorized domains configured for password-reset redirects',
  'Email enumeration protection enabled; neutral reset confirmation displayed',
  'Firestore Security Rules verified for visitor, non-owner, owner, and admin (privileged fields & donations locked)',
  'Home feed paginated to max 20 posts per request without full-collection reads or global onSnapshot',
  'One-tap Report button active on every post, comment, and resource with working Moderation Queue',
  'Copyright terms and takedown contact visible on E-Library upload form',
  'Live class links open external meeting tools (Google Meet / Jitsi / Zoom)',
  'Support / Donate page live with transparent cost breakdown and server-verified ledger',
];

export function SupportView() {
  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showChecklist, setShowChecklist] = useState(false);

  useEffect(() => {
    let active = true;
    fetchVerifiedDonations()
      .then((list) => {
        if (active) setDonations(list);
      })
      .catch(() => {
        if (active) setDonations([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalKes = donations.reduce(
    (sum, d) => sum + (d.currency === 'USD' ? d.amount * 129 : d.amount),
    0
  );
  const progressPct = Math.min(100, Math.round((totalKes / MONTHLY_GOAL_KES) * 100));

  const copyValue = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-teal-400">
          <HeartHandshake className="w-4 h-4" />
          100% Free Core · Voluntary Support
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
          Keep learning open for every student
        </h1>
        <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
          SomaHub never locks revision notes, discussions, or the E-Library behind paywalls. Voluntary contributions from Kenya and international supporters directly cover Cloud Run hosting, database quotas, and domain upkeep.
        </p>

        {/* Live funding progress from verified donations collection */}
        <div className="pt-3 space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              KSh {totalKes.toLocaleString()} verified
            </span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              Monthly target: KSh {MONTHLY_GOAL_KES.toLocaleString()}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-[#0F766E] transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Donation records are strictly server-write-only (written only by verified Paystack / Daraja webhooks, never by browser clients).
          </p>
        </div>
      </div>

      {/* Channels grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* M-Pesa Day-1 card */}
        <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold text-[#0F766E] dark:text-teal-400 mb-1">Fastest Day-1 · Kenya</div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">M-Pesa Buy Goods (Till) / Paybill</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Standard Buy Goods transactions cost KSh 0 for senders. Replace the sample reference numbers below once your merchant review completes.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Buy Goods Till Number (Configure)</div>
                <div className="text-base font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  PENDING-TILL
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyValue('till', 'PENDING-TILL')}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedKey === 'till' ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'till' ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Account / Reference</div>
                <div className="text-base font-mono font-medium text-slate-900 dark:text-slate-100">SOMAHUB-OPEN</div>
              </div>
              <button
                type="button"
                onClick={() => copyValue('ref', 'SOMAHUB-OPEN')}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedKey === 'ref' ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'ref' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </section>

        {/* Global / Paystack & Hosted */}
        <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Kenya &amp; International</div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Paystack Checkout &amp; M-Changa</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Phase 2 automated webhook verification unlocks the server-locked Supporter badge automatically after settlement (T+2).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr>
                  <td className="py-2 text-slate-700 dark:text-slate-300">Paystack M-Pesa</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">1.5%</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700 dark:text-slate-300">Paystack Local Cards</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">2.9%</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700 dark:text-slate-300">International Cards / USD</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">3.8%</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700 dark:text-slate-300">Setup / Monthly Fee</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">KSh 0</td>
                </tr>
              </tbody>
            </table>
          </div>

          <a
            href="https://www.mchanga.africa/"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Learn about hosted M-Changa campaigns
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </section>
      </div>

      {/* Cost breakdown table */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Transparent Monthly Operating Costs</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="pb-2.5 font-medium">Infrastructure item</th>
                <th className="pb-2.5 font-medium hidden sm:table-cell">Note</th>
                <th className="pb-2.5 font-medium text-right">Estimate (KES)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {COST_BREAKDOWN.map((row) => (
                <tr key={row.item}>
                  <td className="py-3 text-slate-900 dark:text-slate-100 font-medium">{row.item}</td>
                  <td className="py-3 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell">{row.note}</td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {row.monthlyKes.toLocaleString()}
                  </td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="pt-3 text-slate-900 dark:text-slate-100">Total Monthly Estimate</td>
                <td className="hidden sm:table-cell" />
                <td className="pt-3 text-right font-mono tabular-nums text-[#0F766E] dark:text-teal-400">
                  KSh {MONTHLY_GOAL_KES.toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Verified ledger */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Verified Supporter Ledger</h2>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="w-3.5 h-3.5" />
            Server-write only
          </span>
        </div>
        {loading ? (
          <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : donations.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
            No webhook-verified donations recorded yet. Once Paystack or Daraja webhooks are connected to your Cloud Run server, verified entries appear here automatically.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {donations.map((d) => (
              <div key={d.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {d.donorUid === 'anonymous' ? 'Anonymous supporter' : 'Community supporter'}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                    {d.method.toUpperCase()} · Ref {d.reference}
                  </span>
                </div>
                <span className="font-mono tabular-nums font-medium text-[#0F766E] dark:text-teal-400">
                  {d.currency} {d.amount.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Expandable Pre-Launch Checklist */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
        <button
          type="button"
          onClick={() => setShowChecklist((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0F766E] dark:text-teal-400" />
            <span className="text-base font-bold text-slate-900 dark:text-slate-100">
              Pre-Launch Security &amp; Readiness Checklist
            </span>
          </div>
          <span className="text-xs font-medium text-[#0F766E] dark:text-teal-400">
            {showChecklist ? 'Hide' : 'Show'}
          </span>
        </button>

        {showChecklist && (
          <ul className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {PRELAUNCH_CHECKLIST.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
            <li className="pt-2 text-xs text-slate-500 dark:text-slate-400">
              Copyright takedown contact: <a href={`mailto:${TAKEDOWN_EMAIL}`} className="underline">{TAKEDOWN_EMAIL}</a>
            </li>
          </ul>
        )}
      </section>
    </div>
  );
}
