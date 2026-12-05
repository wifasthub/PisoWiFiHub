import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { submitContactMessage } from '../lib/firestoreService';

export function AboutPage() {
  const { siteSettings } = useStore();
  return (
    <PublicLayout>
      <SeoHead
        title={`About Us | ${siteSettings.siteName}`}
        description={`Learn about ${siteSettings.siteName} and our mission to help Filipino tech buyers and Piso WiFi operators find dependable, affordable hardware.`}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <nav className="text-xs text-slate-500">
          <Link to="/" className="hover:text-slate-900">Home</Link> / <span className="text-slate-900">About Us</span>
        </nav>
        <h1 className="font-display text-3xl font-bold text-slate-900">About {siteSettings.siteName}</h1>
        <p className="text-base text-slate-700 leading-relaxed">
          {siteSettings.siteName} is a Philippine tech discovery and price comparison hub built for Piso WiFi operators, home network builders, makers, and budget-conscious buyers.
        </p>
        <p className="text-base text-slate-700 leading-relaxed">
          Finding dependable routers, coin acceptors, ESP32 boards, and power backup hardware online often means sorting through hundreds of duplicate listings. We curate verified hardware, surface real ₱ price drops, and pair listings with practical buying guides.
        </p>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="font-display font-bold text-lg text-slate-900">Editorial Independence</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {siteSettings.affiliateDisclosure}
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  const { siteSettings } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setErrMsg('');
    try {
      await submitContactMessage(name, email, subject, message);
      setStatus('sent');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setErrMsg(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <PublicLayout>
      <SeoHead
        title={`Contact Us | ${siteSettings.siteName}`}
        description="Get in touch with PisoWiFiHub PH for product questions, merchant partnerships, or link updates."
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <nav className="text-xs text-slate-500">
              <Link to="/" className="hover:text-slate-900">Home</Link> / <span className="text-slate-900">Contact</span>
            </nav>
            <h1 className="font-display text-3xl font-bold text-slate-900">Contact Us</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Have a question about a Piso WiFi component, broken merchant link, or hardware suggestion? Send us a message directly.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Mail className="w-4 h-4 text-blue-600" />
                <span>Direct Email</span>
              </div>
              <p className="text-sm text-slate-600">{siteSettings.contactEmail}</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Juan Dela Cruz"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="juan@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Product recommendation or deal update"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
                <textarea
                  required
                  minLength={5}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your inquiry here..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={status === 'sending'}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                {status === 'sending' ? 'Sending...' : 'Send Message'}
              </button>

              {status === 'sent' && (
                <p className="text-sm text-emerald-700 flex items-center gap-2 pt-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Message received! Our team will review it shortly.</span>
                </p>
              )}
              {status === 'error' && <p className="text-sm text-red-600">{errMsg}</p>}
            </form>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function PrivacyPolicyPage() {
  const { siteSettings } = useStore();
  return (
    <PublicLayout>
      <SeoHead
        title={`Privacy Policy | ${siteSettings.siteName}`}
        description={`Privacy policy for ${siteSettings.siteName}.`}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-5">
        <h1 className="font-display text-3xl font-bold text-slate-900">Privacy Policy</h1>
        <p className="text-sm text-slate-600">Last updated: {new Date().getFullYear()}</p>
        <p className="text-sm text-slate-700 leading-relaxed">
          {siteSettings.siteName} respects your privacy. We collect only the minimum information required to operate our product discovery storefront, respond to contact inquiries, and send newsletter deal alerts to subscribers who explicitly opt in.
        </p>
        <h2 className="font-display text-xl font-bold text-slate-900 pt-2">Outbound Affiliate Clicks</h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          When you click a "Buy Now" affiliate link, we record aggregate click metadata (product ID, merchant platform, and timestamp) to measure product popularity and maintain working merchant links. Once redirected to Shopee, Lazada, Amazon, or partner stores, that merchant's privacy policy governs your browsing and checkout.
        </p>
        <h2 className="font-display text-xl font-bold text-slate-900 pt-2">Contact & Data Requests</h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          To request deletion of your newsletter subscription or inquiry email, contact us at{' '}
          <a href={`mailto:${siteSettings.contactEmail}`} className="text-blue-600 underline">
            {siteSettings.contactEmail}
          </a>.
        </p>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  const { siteSettings } = useStore();
  return (
    <PublicLayout>
      <SeoHead
        title={`Terms and Conditions | ${siteSettings.siteName}`}
        description={`Terms and conditions of use for ${siteSettings.siteName}.`}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-5">
        <h1 className="font-display text-3xl font-bold text-slate-900">Terms and Conditions</h1>
        <p className="text-sm text-slate-700 leading-relaxed">
          {siteSettings.siteName} is an affiliate product discovery and comparison resource. We do not directly sell, ship, or warranty physical products listed on this site. All orders, payments, shipping, returns, and warranties are fulfilled solely by the respective third-party merchants (such as Shopee, Lazada, or Amazon sellers).
        </p>
        <h2 className="font-display text-xl font-bold text-slate-900 pt-2">Pricing & Stock Accuracy</h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          While we update product listings regularly, merchant prices, vouchers, and stock levels can change without notice. Always confirm the final PHP (₱) total and seller details on the destination checkout page before purchasing.
        </p>
      </div>
    </PublicLayout>
  );
}

export function AffiliateDisclosurePage() {
  const { siteSettings } = useStore();
  return (
    <PublicLayout>
      <SeoHead
        title={`Affiliate Disclosure | ${siteSettings.siteName}`}
        description={`Affiliate disclosure statement for ${siteSettings.siteName}.`}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" />
          <span>Transparency Notice</span>
        </div>
        <h1 className="font-display text-3xl font-bold text-slate-900">Affiliate Disclosure</h1>
        <p className="text-base text-slate-700 leading-relaxed">{siteSettings.affiliateDisclosure}</p>
        <p className="text-sm text-slate-600 leading-relaxed">
          Click counts shown or tracked on {siteSettings.siteName} measure outbound link referrals only and do not represent confirmed purchases or affiliate commissions. Final conversion reporting comes solely from authorized affiliate networks.
        </p>
      </div>
    </PublicLayout>
  );
}
