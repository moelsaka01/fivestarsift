// Is this review in English? The wording checks (near-duplicates, incentive
// phrases, rating vs text, short generic reviews) only understand English, so
// every other review is left out of them, and the panel says so.
//
// Latin script alone isn't enough: German, French, Spanish, Turkish, Polish
// and the other European storefronts are Latin too. So this counts common
// function words. When in doubt the answer is "not English": skipping a review
// is honest, running English checks on another language is not.

// Short, very common English words (function words and review vocabulary).
const EN = new Set(`a about after all also am an and any are as at be been but by can could did do does
for from get got had has have he her him his how i if in into is it its just me more most my no not
now of on one only or our out so some than that the their them then there these they this to too up us
very was we well were what when which who will with would you your
great good product love excellent perfect nice works worked quality recommend price fast amazing awesome
best bad poor broke broken fine ok okay value money cheap waste happy easy use used size fit stars star
five four three two buy bought item described expected really well disappointed thanks thank`.split(/\s+/));

// Function words of the other storefront languages (de fr it es nl sv pl tr pt).
// Words that are also English ("a", "in", "die", "is", "me", "no", "son") are left out.
const OTHER = new Set(`der das und ist nicht ich ein eine sehr auch für mit sich auf dem den des war wird
gut leider aber nur noch schon wie wenn kann habe hat produkt nach bei
le la les et est pas je une très avec pour il elle mais sur qui que des du au aux ce cette produit bien
il lo gli è non molto per con che del della sono ma anche questo prodotto ottimo buono
el los las y es muy con para que del pero producto bueno esta este se lo por una
het een en ik niet zeer voor zijn maar wel ook goed product dat van
och är inte jag det mycket för med som på att bra produkten
jest nie się bardzo że jak ale dla czy produkt dobry na
ve bir çok bu ile için ama ürün güzel değil
não um uma muito com para que mas produto bom está são`.split(/\s+/));

const LETTERS = /\p{L}/gu;
const LATIN = /[A-Za-z\u00C0-\u024F]/g;
const NON_ENGLISH_LATIN = /[äöüßéèêàâçñłśżźćńąęğışåãõœ]/i;

export function isMostlyLatin(text) {
  const letters = (String(text).match(LETTERS) || []).length;
  if (!letters) return true;
  const latin = (String(text).match(LATIN) || []).length;
  return latin / letters >= 0.5;
}

export function looksEnglish(text) {
  const t = String(text || '');
  if (!(t.match(LETTERS) || []).length) return true; // nothing to read; no wording to check either
  if (!isMostlyLatin(t)) return false;
  const tokens = t.toLowerCase().match(/[\p{L}']+/gu) || [];
  let en = 0;
  let other = 0;
  for (const w of tokens) {
    if (EN.has(w)) en++;
    else if (OTHER.has(w)) other++;
  }
  if (other > 0 && other >= en) return false;
  if (en === 0) return false; // e.g. "Top Produkt", "Parfait": can't tell, so don't run English checks
  // Accented letters common in other languages and few English words: not English.
  if (NON_ENGLISH_LATIN.test(t) && en / tokens.length < 0.25) return false;
  return true;
}
