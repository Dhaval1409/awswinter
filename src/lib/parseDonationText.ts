import { AgeGroup, BundleItem, ItemCategory } from "../types/index.ts";

const CATEGORY_KEYWORDS: { pattern: RegExp; category: ItemCategory }[] = [
  { pattern: /\bblankets?\b|\brazai\b|\brajai\b|\bkambal\b|\bdhabd[ao]\b|कंबल|रजाई|ધબડો|રજાઈ/i, category: "blanket" },
  { pattern: /\bjackets?\b|\bcoats?\b|\bhoodies?\b|जैकेट|જેકેટ/i, category: "jacket" },
  { pattern: /\bsweaters?\b|\bpullovers?\b|\bcardigans?\b|स्वेटर|સ્વેટર/i, category: "sweater" },
  { pattern: /\bsocks?\b|\bmoza\b|\bmoja\b|मोज़े|મોજાં/i, category: "socks" },
  { pattern: /\bshawls?\b|\bmufflers?\b|\bscarf\b|\bscarves\b|\bdupatta\b|शॉल|શાલ/i, category: "shawl" },
];

export function parseDonationText(input: string): BundleItem[] {
  const cleaned = input.trim();
  if (!cleaned) return [];

  // Split by comma, 'and', 'aur', 'ane', '&', '+'
  const segments = cleaned
    .split(/,|&|\+|\band\b|\baur\b|\bane\b|और|અને/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const items: BundleItem[] = [];

  for (const seg of segments) {
    let matchedCategory: ItemCategory | null = null;
    for (const kw of CATEGORY_KEYWORDS) {
      if (kw.pattern.test(seg)) {
        matchedCategory = kw.category;
        break;
      }
    }
    if (!matchedCategory) continue;

    const numMatch = seg.match(/(\d+)/);
    const quantity = numMatch ? Math.max(1, Math.min(500, parseInt(numMatch[1], 10))) : 1;

    let ageGroup: AgeGroup = "any";
    if (/\bkid(s)?\b|\bchild(ren)?\b|\bbaby\b|\bbabies\b|\bbacch[eo]\b|\bbachch[eo]\b|\bbalak\b|बच्च|બાળક/i.test(seg)) {
      ageGroup = "kids";
    } else if (/\badult(s)?\b|\bmen\b|\bwomen\b|\belderly\b|\bbuzurg\b|\bbujurg\b|बुजुर्ग|વૃદ્ધ/i.test(seg)) {
      ageGroup = "adult";
    }

    items.push({
      category: matchedCategory,
      ageGroup,
      quantity,
    });
  }

  return items;
}
