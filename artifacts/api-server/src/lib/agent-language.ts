export type AgentLanguage = "english" | "urdu" | "roman_urdu" | "bilingual";

const ROMAN_URDU_FOOTERS: Array<{ match: RegExp; line: string }> = [
  {
    match: /what would you like to do|show menu|available options|menu and prices/i,
    line: "Menu dekhna ho to 'show menu' likhein, ya seedha item ka naam bhej dein.",
  },
  {
    match: /would you like to order|add it to your order|which size/i,
    line: "Order karna ho to size, quantity, aur delivery area bhej dein.",
  },
  {
    match: /payment policy|advance|cash on delivery|cod/i,
    line: "Payment ke liye advance/COD ki details upar likhi hain.",
  },
  {
    match: /delivery|deliver to|pickup|area/i,
    line: "Delivery ke liye apna area likhein, ya pickup chahiye to 'pickup' reply karein.",
  },
  {
    match: /allerg|eggless|dietary|gluten|dairy|nuts/i,
    line: "Allergy serious ho to order se pehle baker se confirm karna zaroori hai.",
  },
];

export function normalizeAgentLanguage(value: unknown): AgentLanguage {
  if (value === "english" || value === "urdu" || value === "roman_urdu" || value === "bilingual") {
    return value;
  }
  return "bilingual";
}

export function applyAgentLanguage(reply: string, language: AgentLanguage, businessName: string): string {
  if (language === "english") return reply;

  if (language === "urdu") {
    return `${reply}\n\n${businessName}: menu, price, delivery, ya order ke liye yahin reply karein.`;
  }

  for (const { match, line } of ROMAN_URDU_FOOTERS) {
    if (match.test(reply)) {
      return `${reply}\n\n${line}`;
    }
  }

  if (language === "roman_urdu") {
    return `${reply}\n\n${businessName} ke menu aur order ke liye yahin reply karein.`;
  }

  return reply;
}

export const AGENT_LANGUAGE_OPTIONS: Array<{ value: AgentLanguage; label: string; hint: string }> = [
  { value: "bilingual", label: "English + Roman Urdu (recommended)", hint: "Best for Pakistan buyers - English first, Roman Urdu helper line." },
  { value: "roman_urdu", label: "Roman Urdu friendly", hint: "Adds Roman Urdu prompts on every reply." },
  { value: "urdu", label: "Urdu-style footer", hint: "English reply with a Roman Urdu sign-off." },
  { value: "english", label: "English only", hint: "No Urdu lines added." },
];
