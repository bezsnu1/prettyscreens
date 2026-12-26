// Main site settings – change these first.
export const SITE = {
  name: 'PrettyScreens',
  url: 'https://prettyscreens.com',
  tagline: 'True 4K, AMOLED & Dual-Monitor Wallpapers',
  description:
    'Curated true 4K desktop, pure-black AMOLED, and 32:9 dual-monitor wallpapers. Checked at 100% zoom, zero watermarks, no sign-up, plus a free Wallpaper Maker.',
  // Base URL of images. Served from Cloudflare R2 custom domain (override via env PUBLIC_IMAGE_BASE).
  imageBase: 'https://img.prettyscreens.com', // can also be set via env PUBLIC_IMAGE_BASE
  // Google AdSense publisher id, e.g. 'ca-pub-1234567890123456'. Empty = no ads.
  adsenseClient: 'ca-pub-7512960052175397', // can also be set via env PUBLIC_ADSENSE_CLIENT
  // Named AdSense ad-unit slot IDs (leave empty during AdSense review / Auto Ads so no empty <ins> frames render).
  adSlots: {
    topBanner: '',
    inFeed: '',
    belowDownload: '',
    sidebar: '',
    inFeedLayoutKey: '',
  },
  // Optional Cloudflare Web Analytics token (cookieless). Empty = disabled.
  cfAnalyticsToken: 'b469aaf6d9ed4f36b38dadb412036851', // can also be set via env PUBLIC_CF_ANALYTICS_TOKEN
  contactEmail: 'contact@prettyscreens.com',
  // Official brand profiles for Organization JSON-LD sameAs (expand with Product Hunt, AlternativeTo, YouTube, etc.).
  sameAs: ['https://www.pinterest.com/prettyscreens/'],
  // Premium wallpapers sold via Lemon Squeezy (see docs/PREMIUM.md). false = /premium/ is not linked.
  premiumEnabled: false,
  // Multi-Device Complete Setup Packs showcase (/packs/). false = hidden from nav and noindex.
  packsEnabled: true,
  // Optional Lemon Squeezy bundle store / All-Access pack checkout URL for /packs/. Empty = free links only.
  packsStoreUrl: '',
  // Optional monetization switches (README → "Monetyzacja"). Empty = hidden everywhere.
  // Ko-fi / Buy Me a Coffee page, e.g. 'https://ko-fi.com/yourname' – button after download + footer link.
  supportUrl: '',
  // Newsletter signup page (Buttondown, Substack, MailerLite…) – footer link.
  newsletterUrl: '',
  // Amazon Associates tag, e.g. 'yourtag-20' – "Recommended gear" block in hardware guides.
  affiliateTag: '',
};
