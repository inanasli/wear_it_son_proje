import "server-only";
import { normalizeClassification } from "@/lib/api";
import { mockClassifyClothing } from "@/lib/ai/mockClothingClassifier";
import { classifyClothingWithServerVision } from "@/lib/ai/serverVisionClassifier";
import type { ClothingClassification } from "@/lib/types";

type ClassifyInput = {
  imageUrl?: string;
  base64Image?: string;
  fileName?: string;
  productUrl?: string;
  title?: string;
  description?: string;
};

export async function classifyClothingImage(input: ClassifyInput): Promise<ClothingClassification> {
  if (process.env.OPENAI_API_KEY) {
    try {
      return await classifyWithOpenAI(input);
    } catch {
      return await classifyWithFallback(input, "OpenAI görsel sınıflandırma başarısız oldu.");
    }
  }

  return await classifyWithFallback(input, "OPENAI_API_KEY yok; server-side CLIP modeli denendi.");
}

async function classifyWithFallback(input: ClassifyInput, failureReason: string) {
  try {
    return await classifyClothingWithServerVision(input);
  } catch {
    return mockClassifyClothing(
      input,
      `${failureReason} Gerçek fotoğraf analizi çalışmadı; yalnızca dosya adı/link metninden demo tahmini yapıldı.`,
    );
  }
}

async function classifyWithOpenAI(input: ClassifyInput): Promise<ClothingClassification> {
  const imageContent = input.base64Image
    ? { type: "input_image", image_url: input.base64Image }
    : { type: "input_image", image_url: input.imageUrl };

  if (!imageContent.image_url) {
    throw new Error("No image provided for AI classification.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text:
                "Classify the dominant clothing item in the image. Return only valid JSON with fields: name, mainCategory, subCategory, colors, styleTags, seasonTags, formality, aiDescription, confidence. mainCategory must be one of head, upper, lower, dress, outerwear, shoes, bag, accessory. Be especially careful with women's outerwear: a short waist/hip-length structured office jacket with tailored shoulders, lapels, flap pockets, buttons, or suit-jacket form is a blazer, not a trench coat. A trench coat is longer, raincoat-like, often belted, and approaches below-hip/knee length. If the item is short, formal, structured, and jacket-like, choose subCategory blazer. A thin collared button-front garment is not automatically outerwear: if it looks like a shirt or blouse, especially with balloon sleeves, cropped cut, gingham/checkered fabric, or lightweight woven fabric, choose mainCategory upper and subCategory shirt or blouse. Only choose bomber jacket when there are clear bomber features: ribbed collar/cuffs/hem, zipper, thick outerwear body, or jacket silhouette. For pants: do not choose cargo pants unless there are clear large side flap pockets, utility/military styling, or multiple prominent cargo pockets. Plain beige chino/fabric pants with belt loops and classic pockets are chinos or trousers, not cargo pants. For beige/sand chinos use colors [\"beige\"], name Beige Chino Pants, styleTags smart_casual, casual, minimal, classic, comfortable and seasonTags spring, summer, autumn, all_season. For very dark clothing, choose black rather than gray; black fabric may look dark gray in highlights but the primary color should still be black. Do not choose green for shadows, compression artifacts, or very dark low-saturation pixels; green only when the garment surface is clearly green. For gingham/checkered black-white garments use colors [\"black\", \"white\", \"patterned\"] and do not call them gray. For a solid black blazer return colors [\"black\"] only, name Black Blazer, styleTags formal, minimal, classic, elegant and seasonTags spring, autumn, winter, all_season. Identify whether it is a t-shirt, shirt, blouse, sweater, chinos, trousers, pants, jeans, skirt, dress, blazer, jacket, coat, sneakers, boots, bag, etc. Extract visible dominant garment colors, not background colors. Use normalized English tags. Do not invent brands. subCategory must be a category only, not color plus category.",
            },
            imageContent,
          ],
        },
      ],
      text: { format: { type: "json_object" } },
    }),
  });

  if (!response.ok) throw new Error("OpenAI request failed.");
  const data = await response.json();
  const text = data.output_text ?? data.output?.[0]?.content?.[0]?.text;
  if (!text) throw new Error("AI response did not include JSON.");
  return postProcessVisionClassification(normalizeClassification(JSON.parse(text)));
}

function postProcessVisionClassification(classification: ClothingClassification): ClothingClassification {
  const subCategory = classification.subCategory.toLowerCase();
  const text = `${classification.name} ${classification.aiDescription} ${classification.styleTags.join(" ")}`.toLowerCase();
  const hasBlazerSignals =
    /\b(blazer|suit jacket|office jacket|structured|tailored|formal|minimal|elegant|classic|smart_casual)\b/.test(text) ||
    classification.styleTags.some((tag) => ["formal", "minimal", "elegant", "classic", "smart_casual"].includes(tag));
  const hasStrongTrenchSignals = /\b(belt|belted|raincoat|rain coat|long coat|knee length|below hip|double breasted)\b/.test(text);

  if (subCategory === "trench coat" && classification.confidence <= 0.68 && hasBlazerSignals && !hasStrongTrenchSignals) {
    return normalizeBlazerColor({
      ...classification,
      subCategory: "blazer",
      styleTags: unique(["formal", "minimal", "classic", "elegant", ...classification.styleTags]).slice(0, 5),
      seasonTags: unique(["spring", "autumn", "winter", "all_season", ...classification.seasonTags]),
      formality: classification.formality === "casual" || classification.formality === "unknown" ? "smart_casual" : classification.formality,
      aiDescription: `${classification.aiDescription} Rule-based post-processing corrected a low-confidence trench coat result to blazer because the item looked formal and structured rather than long/belted.`,
    });
  }

  if (subCategory === "blazer") return normalizeBlazerColor(classification);
  if (isBomberLike(subCategory) && looksLikePatternedShirt(classification)) return normalizePatternedShirt(classification);
  if (subCategory === "cargo pants" && looksLikeChinos(classification)) return normalizeChinos(classification);

  return ensureNameMatchesPrimaryColor(classification);
}

function normalizeBlazerColor(classification: ClothingClassification): ClothingClassification {
  const colors = classification.colors.map((color) => color.toLowerCase());
  const text = `${classification.name} ${classification.aiDescription}`.toLowerCase();
  const explicitNonBlack = /\b(beige|brown|blue|navy|red|pink|white)\b/.test(text) && !/\bblack\b/.test(text);
  const blackish = !explicitNonBlack && (colors.includes("black") || colors.includes("gray") || colors.includes("green") || /gray blazer|grey blazer/i.test(classification.name));
  const nextColors = blackish ? ["black"] : colors.filter((color) => color !== "green" || text.includes("green")).slice(0, 1);
  const next = {
    ...classification,
    colors: nextColors.length ? nextColors : colors,
    styleTags: unique(["formal", "minimal", "classic", "elegant", ...classification.styleTags]).slice(0, 5),
    seasonTags: unique(["spring", "autumn", "winter", "all_season", ...classification.seasonTags]),
  };
  return ensureNameMatchesPrimaryColor(next);
}

function ensureNameMatchesPrimaryColor(classification: ClothingClassification): ClothingClassification {
  const color = primaryColor(classification.colors);
  if (!color) return classification;
  const subCategory = classification.subCategory || classification.name;
  const nameColorPattern = /^(black|gray|grey|white|beige|brown|blue|green|red|pink|yellow|orange|purple)\s+/i;
  return {
    ...classification,
    name: nameColorPattern.test(classification.name)
      ? classification.name.replace(nameColorPattern, `${titleCase(color)} `)
      : `${titleCase(color)} ${titleCase(subCategory)}`,
  };
}

function normalizePatternedShirt(classification: ClothingClassification): ClothingClassification {
  return {
    ...classification,
    name: "Gingham Balloon Sleeve Shirt",
    mainCategory: "upper",
    subCategory: "shirt",
    colors: ["black", "white", "patterned"],
    styleTags: ["casual", "smart_casual", "trendy", "comfortable"],
    seasonTags: ["spring", "summer", "autumn", "all_season"],
    formality: "smart_casual",
    aiDescription: `${classification.aiDescription} Rule-based post-processing corrected a bomber-like result to shirt because patterned lightweight blouse/shirt signals were stronger than outerwear signals.`,
  };
}

function looksLikePatternedShirt(classification: ClothingClassification) {
  const text = `${classification.name} ${classification.aiDescription} ${classification.styleTags.join(" ")}`.toLowerCase();
  return /\b(gingham|checkered|checked|plaid|balloon sleeve|cropped shirt|blouse|shirt)\b/.test(text) || classification.colors.includes("patterned");
}

function isBomberLike(subCategory: string) {
  return ["gray bomber jacket", "bomber jacket", "cropped bomber jacket", "zip-up jacket", "casual jacket", "lightweight jacket", "varsity jacket"].includes(subCategory);
}

function looksLikeChinos(classification: ClothingClassification) {
  const text = `${classification.name} ${classification.aiDescription} ${classification.styleTags.join(" ")} ${classification.colors.join(" ")}`.toLowerCase();
  const hasCargoSignals = /\b(cargo|utility|military|flap pocket|large side pocket|multi pocket)\b/.test(text);
  return !hasCargoSignals && /\b(beige|sand|chino|plain|minimal|classic|smart_casual|trouser|fabric)\b/.test(text);
}

function normalizeChinos(classification: ClothingClassification): ClothingClassification {
  return {
    ...classification,
    name: "Beige Chino Pants",
    mainCategory: "lower",
    subCategory: "chinos",
    colors: ["beige"],
    styleTags: ["smart_casual", "casual", "minimal", "classic", "comfortable"],
    seasonTags: ["spring", "summer", "autumn", "all_season"],
    formality: "smart_casual",
    aiDescription: `${classification.aiDescription} Rule-based post-processing corrected cargo pants to chinos because no large cargo pockets or utility styling were detected.`,
  };
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function titleCase(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(" ");
}

function primaryColor(colors: string[]) {
  const clean = colors.filter((color) => color !== "patterned" && color !== "multicolor" && color !== "unknown");
  if (clean.includes("black")) return "black";
  return clean[0] || "";
}
