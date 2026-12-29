/** Let narration and transcript comparison recognize both digit scripts. */
export function foldMyanmarDigits(text: string): string {
  return text.replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - 0x1040));
}

const DIGITS = ["သုည", "တစ်", "နှစ်", "သုံး", "လေး", "ငါး", "ခြောက်", "ခုနစ်", "ရှစ်", "ကိုး"];
const PLACES = [
  [100_000, "သိန်း"],
  [10_000, "သောင်း"],
  [1_000, "ထောင်"],
  [100, "ရာ"],
  [10, "ဆယ်"],
] as const;

function spokenInteger(value: number): string {
  // Keep one million as သန်း. Above it, count whole သိန်း (2,300,000 = 23 သိန်း).
  if (value === 1_000_000) return "တသန်း";
  for (const [place, unit] of PLACES) {
    if (value < place) continue;
    const count = Math.floor(value / place);
    const remainder = value % place;
    const prefix = count === 1 ? (place === 10 ? "" : "တ") : spokenInteger(count);
    if (!remainder) return prefix + unit;
    const tone = place === 1_000 || place === 10 ? "့" : "";
    return prefix + unit + tone + spokenInteger(remainder);
  }
  return DIGITS[value];
}

// Match a whole identifier or numeric expression before deciding whether it
// is an integer. This keeps v1.2, 3.14 and 007 intact but lets particles
// attach directly to a number, as in ၁,၃၈၅ကျပ်။
const NUMBER_OR_IDENTIFIER = /\.?[\w၀-၉]+(?:[.,:/-][\w၀-၉]+)*/g;
const WHOLE_NUMBER = /^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)$/;

/** Spell out cardinal numbers in one Burmese narration token for VoxCPM2. */
export function spellBurmeseNumbers(token: string): string {
  if (!/[\d၀-၉]/.test(token)) return token;
  return token.replace(NUMBER_OR_IDENTIFIER, (part) => {
    const digits = foldMyanmarDigits(part);
    if (!WHOLE_NUMBER.test(digits)) return part;
    const value = Number(digits.replaceAll(",", ""));
    return Number.isSafeInteger(value) ? spokenInteger(value) : part;
  });
}
