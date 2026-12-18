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
function dateLine(iso, locale) {
  const [y, m, d] = iso.split('-').map(Number);
  if (locale === 'uk') return `Reviewed in the United Kingdom on ${d} ${MONTHS[m - 1]} ${y}`;
  return `Reviewed in the United States on ${MONTHS[m - 1]} ${d}, ${y}`;
}

function reviewAllReviews(r, i, locale) {
  const id = `RSYN${String(i).padStart(4, '0')}${r.tag || ''}`;
  return `
<li data-hook="review" id="${id}" class="review aok-relative">
  <div id="customer_review-${id}" class="a-section celwidget">
    <div class="a-row a-spacing-mini"><a class="a-profile" href="#"><div class="a-profile-content"><span class="a-profile-name">${esc(r.author)}</span></div></a></div>
    <div class="a-row">
      <a class="a-link-normal" data-hook="review-title" href="#"><i data-hook="review-star-rating" class="a-icon a-icon-star a-star-${r.stars} review-rating"><span class="a-icon-alt">${r.stars}.0 out of 5 stars</span></i><span class="a-letter-space"></span><span>${esc(r.title)}</span></a>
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
      <a data-hook="review-title" class="a-link-normal" href="#"><i data-hook="cmps-review-star-rating" class="a-icon a-icon-star a-star-${r.stars} review-rating"><span class="a-icon-alt">${r.stars}.0 out of 5 stars</span></i><span class="a-letter-space"></span><span>${esc(r.title)}</span></a>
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

function histogramHtml(h) {
  const rows = [5, 4, 3, 2, 1].map((s) => `<li><span class="a-list-item"><a class="a-link-normal" aria-label="${h.pct[s]} percent of reviews have ${s} stars" href="#"><div class="a-section a-spacing-none a-text-left aok-nowrap">${s} star</div><div class="a-meter"></div><div class="a-text-right aok-nowrap">${h.pct[s]}%</div></a></span></li>`).join('\n');
  return `
<div data-hook="cr-filter-info-review-rating-count"></div>
<span data-hook="rating-out-of-text" class="a-size-medium a-color-base">${h.avg} out of 5</span>
<span data-hook="total-review-count" class="a-size-base a-color-secondary">${h.total.toLocaleString('en-US')} global ratings</span>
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
  <div class="a-column a-span4">${histogramHtml(histogram)}</div>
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
<div id="cm_cr-product_info">${histogramHtml(histogram)}</div>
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
  { author: 'Hessa', stars: 5, date: '2026-10-02', verified: false, title: 'Good', body: 'Fine, a bit heavy' },
];
const aeInternational = [
  { author: 'Tom', stars: 5, date: '2024-08-09', verified: true, country: 'the United Kingdom', title: 'Powers a 16 inch laptop', body: 'Charges a 16 inch laptop while I use it, which my old 65W brick could not do. Cable not included.' },
  { author: 'Sara', stars: 5, date: '2026-11-02', verified: true, lang: 'ar-SA', country: 'Saudi Arabia', title: '.', body: 'سريع بس الراس يسخن' },
  { author: 'Aoife', stars: 5, date: '2026-06-30', verified: true, country: 'Ireland', title: 'As described', body: 'Matches the listing. Delivery took one day and it charges both my tablet and my phone.' },
];

const H_KETTLE = { avg: 4.4, total: 2318, pct: { 5: 68, 4: 15, 3: 7, 2: 4, 1: 6 } };
const H_EARBUDS = { avg: 4.6, total: 5412, pct: { 5: 81, 4: 8, 3: 4, 2: 2, 1: 5 } };
const H_RAILS = { avg: 4.2, total: 1873, pct: { 5: 52, 4: 24, 3: 11, 2: 6, 1: 7 } };

const files = {
  'product-page-us.html': productPage(productReviews, { histogram: H_KETTLE, product: 'Example Electric Kettle 1.7L (synthetic)' }),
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

// Layout-changed variants: what a redesign could look like.
files['layout-changed-hooks-renamed.html'] = files['product-page-us.html'].replace(/data-hook="(review-body|cmps-review-star-rating|review-date|review-title|avp-badge-linkless)"/g, 'data-testid="$1"').replace(/a-star-(\d)/g, 'rating-$1');
files['layout-changed-no-review-items.html'] = files['product-page-us.html'].replace(/data-hook="review"/g, 'data-card="r"').replace(/id="customer_review-/g, 'id="cr-');
files['layout-changed-section-renamed.html'] = files['product-page-us.html'].replace(/id="reviewsMedley"/, 'id="reviews-v2"').replace(/id="cm-cr-dp-review-list" data-hook="top-customer-reviews-widget"/, 'id="reviews-v2-list"');

for (const [name, html] of Object.entries(files)) writeFileSync(join(OUT, name), html);
console.log(`Wrote ${Object.keys(files).length} synthetic pages to test/fixtures/synthetic/`);
