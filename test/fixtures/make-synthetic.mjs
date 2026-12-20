// Generates the committed SYNTHETIC test pages. They copy the structure of
// Amazon's review markup (data-hook attributes, ids, classes) as of late 2026,
// but every product, reviewer and review text is invented.
// Run: npm run fixtures
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'synthetic');
mkdirSync(OUT, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const starsAlt = (n, locale) => (locale === 'de' ? `${n},0 von 5 Sternen` : `${n}.0 out of 5 stars`);
function dateLine(iso, locale) {
  const [y, m, d] = iso.split('-').map(Number);
  if (locale === 'uk') return `Reviewed in the United Kingdom on ${d} ${MONTHS[m - 1]} ${y}`;
  if (locale === 'de') return `Rezension aus Deutschland vom ${d}. ${MONATE[m - 1]} ${y}`;
  return `Reviewed in the United States on ${MONTHS[m - 1]} ${d}, ${y}`;
}

function reviewAllReviews(r, i, locale) {
  const id = `RSYN${String(i).padStart(4, '0')}${r.tag || ''}`;
  return `
<li data-hook="review" id="${id}" class="review aok-relative">
  <div id="customer_review-${id}" class="a-section celwidget">
    <div class="a-row a-spacing-mini"><a class="a-profile" href="#"><div class="a-profile-content"><span class="a-profile-name">${esc(r.author)}</span></div></a></div>
    <div class="a-row">
      <a class="a-link-normal" data-hook="review-title" href="#"><i data-hook="review-star-rating" class="a-icon a-icon-star a-star-${r.stars} review-rating"><span class="a-icon-alt">${starsAlt(r.stars, locale)}</span></i><span class="a-letter-space"></span><span>${esc(r.title)}</span></a>
    </div>
    <span data-hook="review-date" class="a-size-base a-color-secondary review-date">${dateLine(r.date, locale)}</span>
    <div class="a-row a-spacing-mini review-data review-format-strip">
      ${r.vine ? '<span class="a-color-success a-text-bold">Vine Customer Review of Free Product</span>' : ''}
      ${r.verified ? '<span data-hook="avp-badge" class="a-size-mini a-color-state a-text-bold">Verified Purchase</span>' : ''}
    </div>
    <div class="a-row a-spacing-small review-data"><span data-hook="review-body" class="a-size-base review-text review-text-content"><span>${esc(r.body)}</span></span></div>
  </div>
</li>`;
}

function reviewProduct(r, i, locale) {
  const id = `RSYNP${String(i).padStart(4, '0')}`;
  return `
<div data-hook="review" id="${id}" class="a-section review aok-relative">
  <div id="customer_review-${id}" class="a-section celwidget">
    <div data-hook="genome-widget" class="a-profile-content"><span class="a-profile-name">${esc(r.author)}</span></div>
    <div class="a-row">
      <a data-hook="review-title" class="a-link-normal" href="#"><i data-hook="cmps-review-star-rating" class="a-icon a-icon-star a-star-${r.stars} review-rating"><span class="a-icon-alt">${starsAlt(r.stars, locale)}</span></i><span class="a-letter-space"></span><span>${esc(r.title)}</span></a>
    </div>
    <span data-hook="review-date" class="a-size-base a-color-secondary review-date">${dateLine(r.date, locale)}</span>
    <div class="a-row a-spacing-mini review-data review-format-strip">
      ${r.vine ? '<span class="a-color-success a-text-bold">Vine Customer Review of Free Product</span>' : ''}
      ${r.verified ? '<span data-hook="avp-badge-linkless" class="a-size-mini a-color-state a-text-bold">Verified Purchase</span>' : ''}
    </div>
    <div class="a-expander-collapsed-height a-row a-expander-container a-expander-partial-collapse-container">
      <div data-hook="review-collapsed" class="a-expander-content reviewText review-text-content a-expander-partial-collapse-content">
        <span data-hook="review-body"><span>${esc(r.body)}</span></span>
      </div>
      <div class="a-expander-header"><a href="#">Read more</a></div>
    </div>
  </div>
</div>`;
}

// amazon.ae-style markup seen in late 2026: reviewTitle / reviewRichContentContainer
// hooks, a peek-expand card with hidden helper text, and a separate
// "Top reviews from other countries" list.
function reviewAe(r, i) {
  const id = `RSYNAE${String(i).padStart(4, '0')}`;
  return `
<div data-hook="reviewContainer" data-reviewid="${id}" data-sourcelanguage="${r.lang || 'en-AE'}">
<div id="${id}" data-csa-c-slot-id="customer_review-${id}_1" data-hook="review" class="a-section aok-relative">
  <div data-hook="genome-widget" class="a-row a-spacing-mini"><div class="a-profile-content"><span class="a-profile-name">${esc(r.author)}</span></div></div>
  <div class="single-review-star-rating-bar"><i data-hook="review-star-rating" class="a-icon a-icon-star a-star-${r.stars}"><span class="a-icon-alt">${r.stars} out of 5 stars</span></i><span class="a-letter-space"></span></div>
  <h5 data-hook="reviewTitle">${esc(r.title)}</h5>
  <div data-hook="review-by-line" class="a-row a-spacing-none"><span data-hook="review-date" class="a-size-base a-color-tertiary">Reviewed in ${r.country || 'the United Arab Emirates'} on ${dateLine(r.date, 'uk').replace(/^.* on /, '')}</span></div>
  <div data-hook="product-variation-attributes" class="a-row a-spacing-mini">${r.verified ? '<div data-hook="review-badges"><span data-hook="avp-badge" class="a-size-mini a-color-state a-text-bold">Verified Purchase</span></div>' : ''}</div>
  <div data-hook="reviewTextContainer"><div data-hook="reviewText" class="a-cardui-deck">
    <div class="a-teaser-describedby-collapsed a-hidden">Brief content visible, double tap to read full content.</div>
    <div class="a-teaser-describedby-expanded a-hidden">Full content visible, double tap to read brief content.</div>
    <div class="a-cardui"><div class="a-cardui-body"><div data-hook="reviewRichContentContainer" lang="${r.lang || 'en-AE'}"><p><span>${esc(r.body)}</span></p></div></div>
    <div data-hook="reviewExpandButtonContainer" class="a-cardui-footer"><a href="#" role="button"><span class="a-see-more"><span class="a-see-more-text" style="display:none">Read more</span><span class="a-see-less-text" style="display:none">Read less</span></span></a></div></div>
  </div></div>
</div></div>`;
}

export function productPageAe(local, international, { histogram, product = 'Product' } = {}) {
  return page({
    title: `Amazon.ae: ${product}`,
    body: `
<div id="dp"><h1 id="title"><span id="productTitle">${esc(product)}</span></h1></div>
<div id="reviewsMedley" class="a-row">
  <div class="a-column a-span4">${histogramHtml(histogram)}</div>
  <div class="a-column a-span8">
    <h3>Top reviews from the United Arab Emirates</h3>
    <div data-hook="topReviewsSection">${local.map((r, i) => reviewAe(r, i)).join('\n')}</div>
    <a href="#">See more reviews</a>
    <div id="internationalTopReviews" data-hook="topReviewsSection"><h3>Top reviews from other countries</h3>
      <ul id="internationalTopReviewsList" data-csa-c-slot-id="cm-cr-global-review-list" class="a-unordered-list a-nostyle a-vertical">
      ${international.map((r, i) => `<li><span class="a-list-item">${reviewAe(r, i + 100)}</span></li>`).join('\n')}</ul>
    </div>
  </div>
</div>`,
  });
}

function histogramHtml(h, locale) {
  const de = locale === 'de';
  const rows = [5, 4, 3, 2, 1].map((s) => `<li><span class="a-list-item"><a class="a-link-normal" aria-label="${de ? `${h.pct[s]} Prozent der Rezensionen haben ${s} Sterne` : `${h.pct[s]} percent of reviews have ${s} stars`}" href="#"><div class="a-section a-spacing-none a-text-left aok-nowrap">${s} ${de ? 'Sterne' : 'star'}</div><div class="a-meter"></div><div class="a-text-right aok-nowrap">${h.pct[s]}%</div></a></span></li>`).join('\n');
  return `
<div data-hook="cr-filter-info-review-rating-count"></div>
<span data-hook="rating-out-of-text" class="a-size-medium a-color-base">${de ? `${String(h.avg).replace('.', ',')} von 5` : `${h.avg} out of 5`}</span>
<span data-hook="total-review-count" class="a-size-base a-color-secondary">${de ? `${h.total.toLocaleString('de-DE')} globale Bewertungen` : `${h.total.toLocaleString('en-US')} global ratings`}</span>
<ul id="histogramTable" class="a-unordered-list a-nostyle a-vertical a-spacing-none histogram">${rows}</ul>`;
}

function page({ title, body, wide = false }) {
  return `<!doctype html>
<html lang="en-us"><head><meta charset="utf-8"><title>${esc(title)}</title>
<!-- SYNTHETIC TEST PAGE generated by test/fixtures/make-synthetic.mjs. Invented data; structure mimics Amazon review markup. -->
<style>body{font-family:Arial,sans-serif;margin:24px;max-width:860px;color:#0f1111} .review{border-bottom:1px solid #ddd;padding:10px 0}
.a-profile-name{font-size:13px} [data-hook="review-title"]{font-weight:700;color:#0f1111;text-decoration:none;display:block;margin:4px 0}
.a-icon-alt{color:#de7921;margin-right:6px} .review-date{color:#565959;font-size:13px;display:block} .a-color-state{color:#c45500;font-size:12px}
.a-color-success{color:#067d62;font-size:12px;margin-right:8px} .a-expander-header{font-size:12px} #histogramTable{list-style:none;padding:0}
#histogramTable li{font-size:13px} #histogramTable a{display:flex;gap:12px;color:#007185;text-decoration:none} h1{font-size:22px}
body.wide{max-width:none} #dp{display:flex;gap:24px;min-height:900px} #imageBlock{width:34%;align-self:flex-start} #imgTagWrapperId{height:400px;background:#eef0f2;border-radius:6px}
#centerCol{flex:1} #desktop_buybox{width:250px;align-self:flex-start} #buybox{border:1px solid #d5d9d9;border-radius:8px;padding:14px;align-self:flex-start}
#buybox .price{font-size:26px;margin:0 0 8px} #add-to-cart-button,#buy-now-button{display:block;width:100%;border:0;border-radius:20px;padding:9px;margin-top:8px;font-size:14px}
#add-to-cart-button{background:#ffd814} #buy-now-button{background:#ffa41c} #productDescription{color:#333;line-height:1.6;max-width:700px}
#reviewsMedley.wide-medley{display:flex;gap:32px;margin-top:40px;border-top:1px solid #ddd;padding-top:20px} #reviewsMedley.wide-medley .a-span4{width:28%;flex:none} #reviewsMedley.wide-medley .a-span8{flex:1}
</style>
</head><body${wide ? ' class="wide"' : ''}>${body}</body></html>`;
}

export function productPage(reviews, { locale = 'us', histogram, product = 'Product' } = {}) {
  return page({
    title: `Amazon.com: ${product}`,
    wide: true,
    body: `
<div id="dp"><div id="imageBlock"><div id="main-image-container"><div id="imgTagWrapperId" aria-label="product image placeholder"></div></div></div>
<div id="centerCol"><h1 id="title"><span id="productTitle">${esc(product)}</span></h1>
<div id="averageCustomerReviews"><span id="acrPopover" title="${histogram.avg} out of 5 stars"><span class="a-size-base">${histogram.avg}</span></span></div>
<div id="productDescription"><p>Synthetic product description. This block stands in for the bullet points, specifications and images that sit between the buy box and the reviews on a real product page, so the reviews start below the fold.</p></div></div>
<div id="desktop_buybox"><div id="buybox"><div class="price">AED 129.00</div><div>FREE delivery tomorrow</div><div style="color:#007600">In stock</div>
<button id="add-to-cart-button" type="button">Add to Cart</button><button id="buy-now-button" type="button">Buy Now</button></div></div>
</div>
<div id="reviewsMedley" class="a-row wide-medley">
  <div class="a-column a-span4">${histogramHtml(histogram, locale)}</div>
  <div class="a-column a-span8">
    <h3 data-hook="dp-local-reviews-header">Top reviews from the United States</h3>
    <div id="cm-cr-dp-review-list" data-hook="top-customer-reviews-widget">${reviews.map((r, i) => reviewProduct(r, i, locale)).join('\n')}</div>
    <a data-hook="see-all-reviews-link-foot" href="#">See more reviews</a>
  </div>
</div>`,
  });
}

export function allReviewsPage(reviews, { locale = 'us', histogram, product = 'Product' } = {}) {
  return page({
    title: `Amazon.com: Customer reviews: ${product}`,
    body: `
<h1 data-hook="product-link">${esc(product)}</h1>
<div id="cm_cr-product_info">${histogramHtml(histogram, locale)}</div>
<div id="cm_cr-review_list" class="a-section a-spacing-none review-views celwidget"><ul role="list">${reviews.map((r, i) => reviewAllReviews(r, i, locale)).join('\n')}</ul></div>`,
  });
}

// ---------------------------------------------------------------- data
const productReviews = [
  { author: 'Dana R.', stars: 5, date: '2024-09-14', verified: true, title: 'Quiet and fast', body: 'Replaced a ten year old kettle with this one. It boils a full litre in about four minutes and the auto shut-off has worked every time. The lid hinge feels a little light but has held up for two months.' },
  { author: 'P. Okafor', stars: 4, date: '2024-08-02', verified: true, title: 'Good, but the handle gets warm', body: 'Heats quickly and pours without dripping. The handle gets warm near the top after a couple of boils, so I hold it lower. Limescale filter pops out easily for cleaning.' },
  { author: 'Marguerite', stars: 5, date: '2024-07-21', verified: true, title: 'Exactly what I needed for the office', body: 'We use it maybe fifteen times a day in a small office. Three months in, no leaks and the base is stable on our counter. The blue light is bright, which some people mind.' },
  { author: 'tomh', stars: 2, date: '2024-06-30', verified: true, title: 'Stopped switching off', body: 'Worked well for six weeks, then the auto shut-off started failing and it kept boiling until I unplugged it. Seller replaced it quickly, which is why it gets two stars instead of one.' },
  { author: 'Aiyana B.', stars: 5, date: '2024-05-11', verified: true, title: 'Nice design', body: 'Looks good on the counter and the 1.7 litre capacity is enough for a pot of tea and two mugs of coffee. Cord is a bit short at about 75 cm.' },
  { author: 'Kenji', stars: 4, date: '2024-04-03', verified: false, vine: true, title: 'Solid basic kettle', body: 'Received through Vine. It boils fast, the water window is easy to read, and the plastic smell went away after three boils. Nothing fancy but it does the job.' },
  { author: 'L. Fischer', stars: 3, date: '2024-02-19', verified: true, title: 'Fine, a bit loud', body: 'Does what it should but it is louder than my old one, noticeable in a quiet kitchen early in the morning. The lid button needs a firm press.' },
  { author: 'Rosa M.', stars: 5, date: '2024-01-08', verified: true, title: 'Reliable', body: 'Bought a second one for my parents after a year with mine. Still no rust inside and the filter catches most of the scale from our hard water.' },
];

// The demo page (npm run demo, docs/demo.gif): an invented charger with 11
// reviews, 3 of them a few generic words, so exactly one signal fires.
const demoReviews = [
  { author: 'Noor A.', stars: 5, date: '2024-11-02', verified: true, title: 'Charges my laptop and phone together', body: 'I run a 14 inch laptop and a phone off it at the same time. The laptop gets most of the power and the brick stays warm, not hot. Folding prongs make it easy to pack.' },
  { author: 'Ben T.', stars: 5, date: '2024-10-19', verified: true, title: 'Great', body: 'Great product, very good, works great.' },
  { author: 'Ilse V.', stars: 4, date: '2024-10-03', verified: true, title: 'Small and handy', body: 'Half the size of the charger that came with my laptop, and it charges just as quickly. The included cable is only one metre, which is a bit short, but I like it overall.' },
  { author: 'Marco', stars: 5, date: '2024-09-15', verified: true, title: 'Good', body: 'Good product. Recommended, works well.' },
  { author: 'H. Dlamini', stars: 3, date: '2024-08-28', verified: true, title: 'Fine for phones, slow for my tablet', body: 'Phones charge fast. My older tablet only pulls a slow charge from it, which the seller says is a limit of the tablet, not the charger.' },
  { author: 'Sophie L.', stars: 5, date: '2024-08-01', verified: true, title: 'Travel charger', body: 'Took it on two trips with the plug adapters and it handled both voltages. It replaced three separate chargers in my bag.' },
  { author: 'Yusuf', stars: 5, date: '2024-07-12', verified: true, title: 'Nice', body: 'Nice, excellent, love it.' },
  { author: 'Clara P.', stars: 2, date: '2024-06-20', verified: true, title: 'One port stopped working', body: 'The second USB-C port stopped charging after about five months. The first one still works, so I use it as a single-port charger now.' },
  { author: 'Dev R.', stars: 4, date: '2024-05-30', verified: true, title: 'Does the job', body: 'Charges my phone from empty to about half in thirty minutes. The light on the front is bright at night, so it lives in the hallway.' },
  { author: 'Amara O.', stars: 5, date: '2024-05-04', verified: true, title: 'Replaced my old brick', body: 'Much lighter than the charger it replaced and it charges my laptop just as fast. The plug sits snugly in the wall socket.' },
  { author: 'Tom W.', stars: 4, date: '2024-04-11', verified: false, title: 'Works with everything I own', body: 'Tested it with a laptop, two phones, earbuds and a camera battery charger. All charge, though the camera charger is slow.' },
];

const suspicious = [
  // Spread-out, ordinary reviews
  { author: 'Ines', stars: 4, date: '2024-01-12', verified: true, title: 'Decent sound for the price', body: 'Bass is a bit boomy and the mids are recessed, but for commuting they are fine. The left bud loses connection for a second about once a day.' },
  { author: 'Graham T.', stars: 3, date: '2024-02-20', verified: true, title: 'Fit is the problem', body: 'Sound is okay. The included tips are too big for my ears and the medium ones fall out when I run. Battery lasts close to the advertised five hours.' },
  { author: 'Sung-min', stars: 5, date: '2024-03-28', verified: true, title: 'Better than expected', body: 'Pairing with my phone took ten seconds and the case charges over USB-C in about an hour. Call quality is muffled outdoors but fine indoors.' },
  { author: 'Abby', stars: 2, date: '2024-04-17', verified: true, title: 'Case hinge cracked', body: 'After five weeks the hinge on the charging case cracked and now the lid does not stay shut. The earbuds themselves still work.' },
  { author: 'Rahul', stars: 4, date: '2024-05-09', verified: true, title: 'Good battery', body: 'I get about six hours per charge at medium volume. Touch controls are too sensitive and pause the music when I adjust the fit.' },
  { author: 'Joanna', stars: 5, date: '2024-07-30', verified: true, title: 'Great for the gym', body: 'They survived a summer of sweaty workouts and a trip through the washing machine in my shorts pocket, which surprised me.' },
  { author: 'M. Duarte', stars: 1, date: '2024-08-22', verified: true, title: 'Right bud died', body: 'Right earbud stopped charging after two months. Support asked for a video, then stopped replying.' },
  { author: 'Chris L.', stars: 4, date: '2024-09-15', verified: true, title: 'Fine', body: 'No complaints for the price. Latency is noticeable when watching videos, so I use wired headphones for films.' },
  { author: 'Olu', stars: 5, date: '2024-10-02', verified: true, title: 'Comfortable', body: 'I wear them for four hours on calls and they do not hurt. Mic picks up keyboard noise though.' },
  { author: 'Hannah W.', stars: 5, date: '2024-11-19', verified: true, title: 'Battery stopped holding charge, still 5 stars?', body: 'Stopped working after a week. Terrible battery life and the case broke. Very disappointed and annoyed.' },
  { author: 'Pete', stars: 5, date: '2024-11-25', verified: true, title: 'Discounted for review', body: 'I received this product at a discount in exchange for my honest review. The sound is clear and the case is small enough for a pocket.' },
  // Burst: 7 reviews in 3 days, mostly unverified 5-star, short and generic, two near-duplicates
  { author: 'Kim', stars: 5, date: '2024-06-03', verified: false, title: 'Amazing!!!', body: 'Great product, love it, highly recommend!' },
  { author: 'J. Smith', stars: 5, date: '2024-06-03', verified: false, title: 'Best earbuds', body: 'These are the best earbuds I have ever owned, the sound quality is amazing and the battery lasts all day long, highly recommend to everyone.' },
  { author: 'Alex P.', stars: 5, date: '2024-06-04', verified: false, title: 'Best earbuds ever', body: 'These are the best earbuds I have ever owned, the sound quality is amazing and the battery lasts all day, I highly recommend them to everyone.' },
  { author: 'Lee', stars: 5, date: '2024-06-04', verified: false, title: 'Perfect', body: 'Perfect, works great, fast shipping.' },
  { author: 'Sam', stars: 5, date: '2024-06-04', verified: false, title: 'Five stars', body: 'Excellent quality, very happy with this purchase.' },
  { author: 'Taylor', stars: 5, date: '2024-06-05', verified: true, title: 'Love', body: 'Love it! Great value for money.' },
  { author: 'Jordan', stars: 5, date: '2024-06-05', verified: false, title: 'Great', body: 'Works as described, would buy again.' },
  { author: 'Nadia', stars: 4, date: '2024-03-02', verified: true, title: 'Good noise isolation', body: 'With the large tips they block bus noise well. No app, so you are stuck with the default sound profile.' },
  { author: 'Ben K.', stars: 3, date: '2024-05-27', verified: true, title: 'Average', body: 'Middle of the road. The volume steps are too coarse and the lowest setting is still loud in a quiet room.' },
];

const clean = [
  { author: 'Ama', stars: 5, date: '2024-01-04', verified: true, title: 'Holds 12 bikes worth of tools', body: 'I mounted it in the garage with the included anchors into brick. The pegboard hooks fit standard quarter inch holes and nothing has fallen in three months.' },
  { author: 'Victor', stars: 4, date: '2024-01-29', verified: true, title: 'Sturdy, instructions poor', body: 'The steel rails are solid but the instructions are a single diagram with no measurements. Took me two hours with a level.' },
  { author: 'Lena S.', stars: 2, date: '2024-02-15', verified: true, title: 'Screws stripped', body: 'Two of the supplied screws stripped while driving them into a stud. I replaced them with my own and it is holding, but the hardware is cheap.' },
  { author: 'Omar', stars: 5, date: '2024-03-08', verified: true, title: 'Cleared my floor', body: 'Got two shovels, a rake, a ladder and four bikes off the floor. The rubber coating on the hooks keeps paint from scratching.' },
  { author: 'Priya', stars: 3, date: '2024-03-30', verified: true, title: 'Hooks too short for e-bikes', body: 'Fine for road bikes, but the hooks are too short for my wide e-bike tyres, so that one still leans against the wall.' },
  { author: 'G. Novak', stars: 4, date: '2024-04-22', verified: true, title: 'Good value', body: 'Cheaper than the brand name rails and the finish is similar. One rail arrived slightly bent and I straightened it by hand.' },
  { author: 'Rita', stars: 5, date: '2024-05-14', verified: true, title: 'Easy to rearrange', body: 'Hooks slide along the rail, so I could move things around when I added a kayak strap. Each rail is rated for 100 pounds.' },
  { author: 'Dmitri', stars: 1, date: '2024-06-06', verified: true, title: 'Rail pulled out of drywall', body: 'I used the drywall anchors in the box and the rail pulled out under two bikes. Should only be mounted into studs, which the box does not say.' },
  { author: 'Yuki', stars: 4, date: '2024-06-28', verified: true, title: 'Does the job', body: 'Mounted into studs as other reviewers suggested. Holds my lawn tools fine. Would like more of the long hooks in the set.' },
  { author: 'Sean', stars: 5, date: '2024-07-19', verified: true, title: 'Second set', body: 'Bought a second set for the shed after the first worked well. Same quality, same missing measurements in the instructions.' },
  { author: 'Fatima', stars: 4, date: '2024-08-10', verified: true, title: 'Paint chips', body: 'The powder coat chipped where the screw heads sit, which will probably rust in our damp garage. Otherwise strong.' },
  { author: 'Wes', stars: 5, date: '2024-09-01', verified: true, title: 'Great for a small garage', body: 'Our single car garage finally fits the car again. The kit had every hook type I needed for hoses and extension cords.' },
  { author: 'Claire D.', stars: 3, date: '2024-09-23', verified: true, title: 'Rail lengths odd', body: 'The rails are 48 inches, which does not line up with 16 inch stud spacing at both ends. You end up with one end unsupported.' },
  { author: 'Ibrahim', stars: 4, date: '2024-10-15', verified: true, title: 'Solid', body: 'Heavy gauge steel and the hooks lock in with a small tab so they do not lift off when you grab a bike quickly.' },
  { author: 'Nora', stars: 5, date: '2024-11-06', verified: true, title: 'Bike hooks fit mountain bikes', body: 'The vertical bike hooks take 2.4 inch mountain bike tyres without any trouble. Rubber sleeve is thick.' },
  { author: 'Paulo', stars: 2, date: '2024-11-28', verified: true, title: 'Missing parts', body: 'Box was missing four hooks and one end cap. Customer service sent them in a week but it delayed the whole project.' },
  { author: 'Eun-ji', stars: 4, date: '2024-12-19', verified: true, title: 'Neat look', body: 'Looks tidy on the wall and the grey colour matches our garage door. Wish the hooks had labels for weight limits.' },
  { author: 'Tom B.', stars: 5, date: '2025-01-10', verified: true, title: 'Winter test passed', body: 'Garage drops below freezing here and the rubber coating has not cracked. Snow shovels hang right by the door now.' },
  { author: 'Maya', stars: 3, date: '2025-02-01', verified: true, title: 'Okay', body: 'It works, but the hooks wobble slightly in the rail. I added a strip of electrical tape inside the channel to tighten them.' },
  { author: 'Liam', stars: 4, date: '2025-02-22', verified: true, title: 'Recommend with studs', body: 'Strong as long as you find the studs. I used a magnet finder. Took about an hour for two rails.' },
];

const ukReviews = productReviews.map((r) => ({ ...r }));

const aeLocal = [
  { author: 'Faris', stars: 5, date: '2026-10-11', verified: true, title: 'Charges laptop and phone together', body: 'Runs my laptop at full speed and a phone on the second port at the same time. Gets warm but not hot.' },
  { author: 'Leila', stars: 1, date: '2026-10-18', verified: true, title: 'Died after ten months', body: 'Stopped charging after ten months. Support offered a replacement but it took three weeks.' },
  { author: 'Omar K.', stars: 5, date: '2026-09-01', verified: true, title: 'Great', body: 'Amazing, perfect buy' },
  { author: 'Noor', stars: 5, date: '2026-12-01', verified: true, lang: 'ar-AE', title: '.', body: 'جودة عالية وشحن سريع' },
  { author: 'Ravi', stars: 4, date: '2024-04-16', verified: true, title: 'Solid build, bulky', body: 'Build quality is excellent and the folding plug is handy, but it is bulky in a small travel pouch.' },
  { author: 'Hessa', stars: 5, date: '2026-10-02', verified: false, title: 'Fine', body: 'Fine, a bit heavy' },
];
const aeInternational = [
  { author: 'Tom', stars: 5, date: '2024-08-09', verified: true, country: 'the United Kingdom', title: 'Powers a 16 inch laptop', body: 'Charges a 16 inch laptop while I use it, which my old 65W brick could not do. Cable not included.' },
  { author: 'Sara', stars: 5, date: '2026-11-02', verified: true, lang: 'ar-SA', country: 'Saudi Arabia', title: '.', body: 'سريع بس الراس يسخن' },
  { author: 'Aoife', stars: 5, date: '2026-06-30', verified: true, country: 'Ireland', title: 'Matches the listing', body: 'Matches the listing. Delivery took one day and it charges both my tablet and my phone.' },
];

const deReviews = [
  { author: 'Jana K.', stars: 5, date: '2024-09-14', verified: true, title: 'Leise und schnell', body: 'Der Wasserkocher ist sehr leise und das Wasser kocht in etwa vier Minuten. Die Abschaltung funktioniert zuverlässig.' },
  { author: 'M. Weber', stars: 4, date: '2024-08-02', verified: true, title: 'Gut, aber der Griff wird warm', body: 'Er heizt schnell und tropft nicht beim Ausgießen. Der Griff wird oben etwas warm, sonst bin ich zufrieden.' },
  { author: 'Lukas', stars: 5, date: '2024-07-21', verified: true, title: 'Top', body: 'Sehr gut, schnelle Lieferung und gut verpackt.' },
  { author: 'Anna', stars: 2, date: '2024-06-30', verified: true, title: 'Schaltet nicht mehr ab', body: 'Nach sechs Wochen hat die automatische Abschaltung nicht mehr funktioniert. Der Verkäufer hat ihn aber schnell ersetzt.' },
  { author: 'Chris', stars: 5, date: '2024-05-11', verified: true, title: 'Nice kettle', body: 'Bought it while living in Berlin. It boils quickly and the 1.7 litre size is enough for a pot of tea.' },
  { author: 'Sophie', stars: 5, date: '2024-04-03', verified: false, title: 'Super', body: 'Ich bin sehr zufrieden mit dem Produkt und würde es wieder kaufen.' },
  { author: 'Tobias', stars: 3, date: '2024-02-19', verified: true, title: 'In Ordnung', body: 'Er macht was er soll, ist aber lauter als mein alter Wasserkocher.' },
  { author: 'Eva', stars: 5, date: '2024-01-08', verified: true, title: 'Zuverlässig', body: 'Nach einem Jahr noch kein Rost und der Filter hält den Kalk gut zurück.' },
];

const H_KETTLE = { avg: 4.4, total: 2318, pct: { 5: 68, 4: 15, 3: 7, 2: 4, 1: 6 } };
const H_EARBUDS = { avg: 4.6, total: 5412, pct: { 5: 81, 4: 8, 3: 4, 2: 2, 1: 5 } };
const H_RAILS = { avg: 4.2, total: 1873, pct: { 5: 52, 4: 24, 3: 11, 2: 6, 1: 7 } };

// Generic shop pages (not Amazon) for the toolbar button. Invented shop, items and reviews.
const shopReviews = [
  { author: 'Rowan', stars: 5, date: '2025-03-02', title: 'Warm down to minus five', body: 'Used it on three autumn trips. Warm down to about minus five with a liner, and it packs smaller than my old one.' },
  { author: 'Ines B.', stars: 4, date: '2025-04-11', title: 'Zip snags', body: 'Comfortable and warm, but the side zip snags on the draft tube unless you hold it flat.' },
  { author: 'K. Mensah', stars: 2, date: '2025-05-20', title: 'Seam came loose', body: 'A seam at the foot box came loose after six nights. The shop replaced it, but I expected better stitching.' },
  { author: 'Dev', stars: 5, date: '2025-06-01', title: 'Best sleeping bag', body: 'This is the best sleeping bag I have ever owned, it is warm and light and packs down small, highly recommend it to everyone.' },
  { author: 'Max', stars: 5, date: '2025-06-01', title: 'Best bag ever', body: 'This is the best sleeping bag I have ever owned, it is warm and light and packs down small, I highly recommend it to everyone.' },
  { author: 'Pat', stars: 5, date: '2025-06-02', title: 'Free for review', body: 'I got this sleeping bag for free in exchange for an honest review. It is warm and the hood fits well.' },
  { author: 'Lou', stars: 4, date: '2025-07-15', title: 'Roomy', body: 'Roomy enough to turn over in. The compression sack straps are thin and one tore on the second trip.' },
  { author: 'Mira', stars: 3, date: '2025-08-30', title: 'Runs cold for me', body: 'I sleep cold and needed a fleece liner at plus three, so take the comfort rating with a pinch of salt.' },
];
const SHOP_CSS = '<style>body{font-family:Arial,sans-serif;margin:0;color:#222} header{background:#24543a;color:#fff;padding:14px 24px;font-weight:700} main{display:flex;gap:32px;padding:24px;max-width:1200px} .gallery{width:380px;height:300px;background:#e6ece8;border-radius:8px} .info{flex:1} .reviews{max-width:720px;margin:0 24px 40px 440px} .rv{border-bottom:1px solid #ddd;padding:10px 0} .rv b{display:block}</style>';
function shopPage({ title, head = '', body }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>${SHOP_CSS}${head}</head><body><header>Example Outdoor Shop (synthetic)</header>${body}</body></html>`;
}
const shopTop = (name) => `<main><div class="gallery"></div><div class="info"><h1>${esc(name)}</h1><p>Synthetic product page on a made-up shop, for testing FiveStarSift's toolbar button on sites other than Amazon.</p></div></main>`;
const visibleReviews = (list) => `<section class="reviews"><h2>Reviews</h2>${list.map((r) => `<div class="rv"><b>${'★'.repeat(r.stars)} ${esc(r.title)}</b><span>${esc(r.author)}, ${r.date}</span><p>${esc(r.body)}</p></div>`).join('')}</section>`;
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const files = {
  'product-page-us.html': productPage(productReviews, { histogram: H_KETTLE, product: 'Example Electric Kettle 1.7L (synthetic)' }),
  'demo-product-page.html': productPage(demoReviews, { histogram: { avg: 4.2, total: 1873, pct: { 5: 64, 4: 15, 3: 7, 2: 5, 1: 9 } }, product: 'Example 65W USB-C Charger (synthetic)' }),
  'product-page-uk.html': productPage(ukReviews, { locale: 'uk', histogram: H_KETTLE, product: 'Example Electric Kettle 1.7L (synthetic, UK dates)' }),
  'all-reviews-suspicious.html': allReviewsPage(suspicious, { histogram: H_EARBUDS, product: 'Example Wireless Earbuds (synthetic)' }),
  'all-reviews-clean.html': allReviewsPage(clean, { histogram: H_RAILS, product: 'Example Garage Storage Rails (synthetic)' }),
  'product-page-ae.html': productPageAe(aeLocal, aeInternational, { histogram: { avg: 4.2, total: 2185, pct: { 5: 69, 4: 11, 3: 4, 2: 1, 1: 15 } }, product: 'Example 100W USB-C Charger (synthetic, amazon.ae markup)' }),
  'product-no-reviews.html': page({
    title: 'Amazon.com: Example New Gadget',
    body: `<div id="dp"><h1 id="title"><span id="productTitle">Example New Gadget (synthetic)</span></h1></div>
<div id="customerReviews"><h2>Customer reviews</h2><div>No customer reviews</div><a href="#">Write a customer review</a></div>`,
  }),
};

files['product-page-de.html'] = productPage(deReviews, { locale: 'de', histogram: H_KETTLE, product: 'Beispiel-Wasserkocher 1,7 L (synthetisch, amazon.de)' });
// A "See more reviews" page whose list container we don't recognise (served at /portal/customer-reviews/ in the tests).
files['portal-reviews-unknown-container.html'] = files['all-reviews-suspicious.html'].replace('id="cm_cr-review_list"', 'id="cr-portal-list-v3"');

files['schema-jsonld.html'] = shopPage({
  title: 'Example Down Sleeping Bag | Example Outdoor Shop',
  head: jsonLd({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', name: 'Example Outdoor Shop' },
    { '@type': 'Product', name: 'Example Down Sleeping Bag -5°C (synthetic)',
      aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.6', bestRating: '5', reviewCount: '214' },
      review: shopReviews.map((r) => ({ '@type': 'Review', author: { '@type': 'Person', name: r.author }, datePublished: r.date, name: r.title, reviewBody: r.body, reviewRating: { '@type': 'Rating', ratingValue: r.stars, bestRating: 5 } })) },
  ] }),
  body: shopTop('Example Down Sleeping Bag -5°C (synthetic)') + visibleReviews(shopReviews),
});
files['schema-microdata.html'] = shopPage({
  title: 'Example Trekking Poles | Example Outdoor Shop',
  body: `<div itemscope itemtype="https://schema.org/Product">${shopTop('Example Carbon Trekking Poles (synthetic)').replace('<h1>', '<h1 itemprop="name">')}
<div itemprop="aggregateRating" itemscope itemtype="https://schema.org/AggregateRating"><meta itemprop="ratingValue" content="8.6"><meta itemprop="bestRating" content="10"><meta itemprop="reviewCount" content="57"></div>
<section class="reviews"><h2>Reviews</h2>${shopReviews.slice(0, 5).map((r) => `<div class="rv" itemprop="review" itemscope itemtype="https://schema.org/Review"><b itemprop="name">${esc(r.title)}</b><span itemprop="author" itemscope itemtype="https://schema.org/Person"><span itemprop="name">${esc(r.author)}</span></span> <time itemprop="datePublished" datetime="${r.date}">${r.date}</time><span itemprop="reviewRating" itemscope itemtype="https://schema.org/Rating"><meta itemprop="ratingValue" content="${r.stars * 2}"><meta itemprop="bestRating" content="10"></span><p itemprop="reviewBody">${esc(r.body)}</p></div>`).join('')}</section></div>`,
});
files['schema-aggregate-only.html'] = shopPage({
  title: 'Example Camping Stove | Example Outdoor Shop',
  head: jsonLd({ '@context': 'https://schema.org', '@type': 'Product', name: 'Example Camping Stove (synthetic)', aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.3, reviewCount: 1280 } }),
  body: shopTop('Example Camping Stove (synthetic)') + '<section class="reviews"><h2>Reviews</h2><p>Reviews load when you click "Show reviews".</p></section>',
});
files['schema-none.html'] = shopPage({
  title: 'Example Tent | Example Outdoor Shop',
  head: jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [] }) + '<script type="application/ld+json">{ not valid json </script>',
  body: shopTop('Example Two-Person Tent (synthetic)') + visibleReviews(shopReviews.slice(0, 3)) + '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'ClaimReview', claimReviewed: 'Tents are waterproof', reviewRating: { ratingValue: 2, bestRating: 5 } }) + '</script>',
});

// Layout-changed variants: what a redesign could look like.
files['layout-changed-hooks-renamed.html'] = files['product-page-us.html'].replace(/data-hook="(review-body|cmps-review-star-rating|review-date|review-title|avp-badge-linkless)"/g, 'data-testid="$1"').replace(/a-star-(\d)/g, 'rating-$1');
files['layout-changed-no-review-items.html'] = files['product-page-us.html'].replace(/data-hook="review"/g, 'data-card="r"').replace(/id="customer_review-/g, 'id="cr-');
files['layout-changed-section-renamed.html'] = files['product-page-us.html'].replace(/id="reviewsMedley"/, 'id="reviews-v2"').replace(/id="cm-cr-dp-review-list" data-hook="top-customer-reviews-widget"/, 'id="reviews-v2-list"');

for (const [name, html] of Object.entries(files)) writeFileSync(join(OUT, name), html);
console.log(`Wrote ${Object.keys(files).length} synthetic pages to test/fixtures/synthetic/`);
