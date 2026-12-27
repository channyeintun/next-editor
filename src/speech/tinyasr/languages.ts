import { packs } from "./manifest";

const packOf = new Map<string, string>();
for (const pack of Object.keys(packs)) {
  for (const code of pack.split("-")) {
    if (!packOf.has(code)) packOf.set(code, pack);
  }
}

export function tinyAsrLanguage(locale: string) {
  const tag = locale.trim().replaceAll("_", "-").toLowerCase();
  const base = tag.split("-")[0];
  const language = base === "nb" || base === "nn" ? "no" : base;
  const pack = packOf.get(language);
  if (!pack)
    throw new Error(`TinyASR has no speech model for "${locale}". Choose another recognizer.`);

  // The C API requires the model's exact spelling, including script variants.
  let code = language;
  switch (language) {
    case "zh":
      code = /-(hant|tw|hk|mo)\b/.test(tag) ? "zh-Hant" : "zh-Hans";
      break;
    case "no":
      code = base === "nn" || tag.includes("nynorsk") ? "no-Nynorsk" : "no-Bokmål";
      break;
    case "ku":
      code = tag.includes("sorani") ? "ku-Sorani" : "ku-Kurmanji";
      break;
    case "uz":
      code = tag.includes("cyrl") ? "uz-Cyrl" : "uz-Latn";
      break;
    case "sr":
      if (tag.includes("latn")) code = "sr_latn";
      break;
  }
  return { language, code, pack };
}
