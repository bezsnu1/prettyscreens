// Main site settings – change these first.
export const SITE = {
  name: 'Pretty Screens',
  url: 'https://tapety.stenoblockt4.workers.dev', // your final domain, e.g. https://yourdomain.com
  tagline: 'Free high-quality wallpapers for desktop and phone',
  description:
    'Download free HD, 2K and 4K wallpapers for desktop and mobile. Minimal, nature, dark, abstract and more – new wallpapers added every day.',
  // Base URL of images. Empty = served from /public. Later for R2: 'https://img.yourdomain.com'
  imageBase: '', // can also be set via env PUBLIC_IMAGE_BASE
  // Google AdSense publisher id, e.g. 'ca-pub-1234567890123456'. Empty = no ads.
  adsenseClient: '', // can also be set via env PUBLIC_ADSENSE_CLIENT
  // Optional Cloudflare Web Analytics token (cookieless). Empty = disabled.
  cfAnalyticsToken: '', // can also be set via env PUBLIC_CF_ANALYTICS_TOKEN
  contactEmail: 'contact@prettyscreens.com',
  // Premium wallpapers sold via Lemon Squeezy (see docs/PREMIUM.md). false = /premium/ is not linked.
  premiumEnabled: false,
  // Optional monetization switches (README → "Monetyzacja"). Empty = hidden everywhere.
  // Ko-fi / Buy Me a Coffee page, e.g. 'https://ko-fi.com/yourname' – button after download + footer link.
  supportUrl: '',
  // Newsletter signup page (Buttondown, Substack, MailerLite…) – footer link.
  newsletterUrl: '',
  // Amazon Associates tag, e.g. 'yourtag-20' – "Recommended gear" block in hardware guides.
  affiliateTag: '',
};
