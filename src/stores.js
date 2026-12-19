// The Amazon storefronts FiveStarSift runs on automatically, and the page
// paths it runs on there. The manifests (Chrome and Firefox) are generated
// from this list, so the content script and the tests can't drift apart.

export const STORES = [
  'amazon.com', 'amazon.co.uk', 'amazon.ca', 'amazon.com.au', 'amazon.in', 'amazon.ae',
  'amazon.sa', 'amazon.eg', 'amazon.de', 'amazon.fr', 'amazon.it', 'amazon.es', 'amazon.nl',
  'amazon.se', 'amazon.pl', 'amazon.com.tr', 'amazon.co.jp', 'amazon.com.mx', 'amazon.com.br',
  'amazon.sg', 'amazon.com.be',
];

// Product pages, and the "See more reviews" pages (old /product-reviews/ and
// the newer /portal/customer-reviews/ used on amazon.ae and others).
export const PATHS = ['/*dp/*', '/gp/product/*', '/*product-reviews/*', '/portal/customer-reviews/*'];

export const MATCHES = STORES.flatMap((s) => PATHS.map((p) => `https://www.${s}${p}`));

export function isAmazonStore(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^www\./, '');
  return STORES.includes(h);
}

// "See more reviews" style pages: a list of reviews, no buy box.
export function isReviewListPath(pathname) {
  return /\/product-reviews\/|\/portal\/customer-reviews\//.test(String(pathname || ''));
}
