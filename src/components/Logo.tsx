import { resolveAssetSrc } from '../lib/assetResolver';

interface LogoProps {
  siteName?: string;
  logoUrl?: string;
  className?: string;
}

export function Logo({ siteName = 'PisoWiFiHub PH', logoUrl, className = '' }: LogoProps) {
  if (logoUrl && (logoUrl.startsWith('https://') || logoUrl.startsWith('/'))) {
    return (
      <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
        <img
          src={resolveAssetSrc(logoUrl)}
          alt={siteName}
          className="h-8 w-8 rounded-lg object-contain bg-slate-100"
          referrerPolicy="no-referrer"
        />
        <span className="font-display font-bold text-lg tracking-tight text-slate-900">
          {siteName}
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Navy Shopping Bag Base */}
        <rect x="4" y="10" width="28" height="22" rx="5" fill="#0F172A" />
        {/* Shopping Bag Handle */}
        <path
          d="M12.5 10V8.5C12.5 5.46243 14.9624 3 18 3C21.0376 3 23.5 5.46243 23.5 8.5V10"
          stroke="#2563EB"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Integrated WiFi Signal Arcs */}
        <path
          d="M11.5 18.5C15.1 15.1 20.9 15.1 24.5 18.5"
          stroke="#60A5FA"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M14.3 21.8C16.35 19.85 19.65 19.85 21.7 21.8"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="18" cy="25.5" r="1.75" fill="#3B82F6" />
      </svg>
      <span className="font-display font-bold text-lg tracking-tight text-slate-900">
        {siteName}
      </span>
    </span>
  );
}
