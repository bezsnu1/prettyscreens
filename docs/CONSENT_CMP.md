# EU/UK Consent Management (Google CMP) for AdSense

When monetizing traffic from the EEA, UK, and Switzerland with Google AdSense, Google requires a **Google-certified Consent Management Platform (CMP)**.

## Recommended Setup (Google's Built-in Funding Choices CMP)

You do **not** need a third-party paid CMP. Google AdSense includes a free, built-in certified consent message:

1. Sign in to **Google AdSense** → **Privacy & messaging** → **European regulations**.
2. Click **Create message**, select your site domain, and choose the **Consent + Manage options** template (optionally include *Do not consent*).
3. Publish the message. Google automatically delivers it through the existing AdSense script (`adsbygoogle.js`) and `fundingchoicesmessages.google.com`.

## Site Readiness Checklist

- **CSP headers (`public/_headers`)**: Already permits `https://fundingchoicesmessages.google.com` across `script-src`, `img-src`, `connect-src`, and `frame-src`.
- **Privacy Policy (`src/pages/privacy.astro`)**: Discloses Google AdSense cookies, EEA/UK consent choices, and links to Google Ads Settings & Partner Sites Policy.
- **Zero cookies until enabled**: While `adsenseClient` is empty in `src/site.config.mjs`, no ad or consent scripts are loaded.
