// Trial inputs are data, never free-form JavaScript. Keep Myanmar digits in
// quoted text (e.g. a search string), but read them as numbers in the puzzles.
const whole = new Set([
  "03",
  "04",
  "06",
  "08",
  "09",
  "10",
  "11",
  "12",
  "18",
  "00b",
  "00c",
  "00e",
  "00f",
  "00g",
  "00k",
  "00m",
  "00n",
]);
const counted = new Set(["04", "09", "10", "18", "00c", "00e", "00g", "00m"]);

function numberProblem(id: string, n: number) {
  if (!Number.isFinite(n)) return "ကိန်းတစ်ခု ရေးကြည့်ပါ။";
  if (whole.has(id) && (!Number.isSafeInteger(n) || n < 0))
    return "ဒီမှာ သုည ဒါမှမဟုတ် အပေါင်းကိန်းပြည့် တစ်ခု လိုတယ်။";
  if (counted.has(id) && n > 100000) return "ဖုန်းထဲမှာ စမ်းဖို့ 100000 အထိပဲ သုံးကြည့်ပါ။";
  switch (id) {
    case "04":
      if (n < 3) return "ကတ် 2 အတွက်လည်း အံဆွဲ လိုတယ်။ 0 က စရင် အနည်းဆုံး ဘယ်နှလုံး လိုမလဲ။";
      break;
    case "06":
      if (n < 1 || n > 5) return "အချိန် ငါးခုပဲ ရှိတယ်။ အဆင့်ကို 1 ကနေ 5 အထိ ရွေးပါ။";
      break;
    case "12":
      if (n > 7) return "ဒီပုံမှာ 0 ကနေ 7 အထိပဲ ရှိတယ်။";
      break;
    case "13":
      if (n < 0 || n >= 8) return "D က 8 မှာ ပြီးမယ်။ 0 ကနေ 8 မတိုင်ခင် စချိန်တစ်ခု ရွေးပါ။";
      break;
    case "23":
      if (n < -9)
        return "0 → 2 → 1 → 3 → 0 တစ်ပတ်ကို 3 + စရိတ် + 2 + 4 ပါ။ အနှုတ်ဖြစ်သွားပြီ။ နောက်တစ်ပတ် ပတ်တိုင်း စရိတ် ထပ်လျော့နေတော့ အနည်းဆုံး ရှိဦးမလား။";
      break;
    case "00b":
      if (!n) return "အောက်ကိန်း သုညနဲ့ စားလို့ ရမလား။";
      break;
    case "00c":
      if (n < 12) return "ဒီသက်သေက 12 က စတယ်။ 12၊ 13၊ 14၊ 15 ကို အရင် စမ်းကြည့်ပါ။";
      break;
    case "00f":
      if (n > 1023) return "2 ရဲ့ ထပ်ကိန်း ဒီလောက်ကြီးရင် JavaScript Number မှာ မဆံ့တော့ဘူး။";
      break;
    case "00g":
      if (!n) return "ဦးထုပ် ပြန်ဝေဖို့ အနည်းဆုံး လူတစ်ယောက် လိုတယ်။";
      break;
    case "00k":
      if (n > 15) return "မြို့လေးမြို့အတွက် bit လေးခုပဲ သုံးထားတယ်။ 0 နဲ့ 15 ကြား ရွေးပါ။";
      break;
    case "00m":
      if (!n || n & (n - 1)) return "တစ်ဝက်စီ ခွဲရင်း 1 အတိ ရောက်မယ့် 1၊ 2၊ 4၊ 8၊ 16 … ထဲက ရွေးပါ။";
      break;
    case "00n":
      if (!n) return "အမြစ်တစ်ခုတည်းပဲ ရှိရင်တောင် အရွက်တစ်ရွက် ရှိပါတယ်။";
      break;
  }
}

function listProblem(id: string, a: number[]) {
  if (!a.every(Number.isFinite)) return "စာရင်းထဲမှာ ကိန်းတွေပဲ ထည့်ပါ။";
  if (id === "01" && a.length !== 3) return "အိတ်ထဲမှာ ကတ် သုံးချပ်ပဲ ရှိပါတယ်။";
  if (id === "00i" && (a.length !== 2 || a.some((n) => n < 0)))
    return "စက်နှစ်လုံးအတွက် နာရီနှစ်ခု လိုတယ်။ အချိန် သုညကနေ စပါ။";
  if (id === "00l" && a.length < 2) return "အပြောင်းအလဲ တွက်ဖို့ လက်ကျန် အနည်းဆုံး နှစ်ခု လိုတယ်။";
  if (id === "14" && (a.length !== 3 || a.some((n) => !Number.isSafeInteger(n) || n < 1)))
    return "A၊ B၊ C သုံးခုစလုံး အနည်းဆုံး တစ်ခါစီ မြည်ပါစေ။";
  if (id === "26" && (a.length !== 4 || a.some((n) => !Number.isSafeInteger(n) || n < 0)))
    return "ကတ်လေးစုရဲ့ အရေအတွက်ကို စာရင်းထဲ ထည့်ပါ။ မရှိရင် 0 ထည့်ပါ။";
}

export function prediction(id: string, input: string, text: string): string {
  const original = JSON.parse(input);
  const source =
    typeof original === "string"
      ? text
      : text
          .replace(/[၀-၉]/gu, (d) => String(d.charCodeAt(0) - 0x1040))
          .replaceAll("−", "-")
          .replaceAll("၊", ",");
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    value = undefined;
  }
  if (Array.isArray(original) ? !Array.isArray(value) : typeof original !== typeof value) {
    throw Error("ပထမ နမူနာလို ရေးကြည့်ပါ။   " + input);
  }
  const issue = Array.isArray(value)
    ? listProblem(id, value)
    : typeof value === "number"
      ? numberProblem(id, value)
      : undefined;
  if (issue) throw Error(issue);
  return JSON.stringify(value);
}
