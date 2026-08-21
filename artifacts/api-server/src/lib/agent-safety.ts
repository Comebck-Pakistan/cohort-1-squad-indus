import { isCheckoutFollowUp } from "./agent-checkout.js";

const MENU_SCOPE_KEYWORDS = [
  "menu", "product", "cake", "cupcake", "cookie", "dessert", "brownie", "pastry", "bake",
  "price", "cost", "pkr", "size", "flavour", "flavor", "variant", "custom", "design",
  "order", "cart", "buy", "book", "delivery", "deliver", "pickup", "area", "sector", "location",
  "available", "stock", "lead time", "today", "tomorrow", "open", "close", "hours",
  "payment", "pay", "cod", "cash", "advance", "receipt", "refund", "cancel", "status",
  "egg", "vegan", "vegetarian", "gluten", "dairy", "nut", "allergy", "allergen", "halal",
  "discount", "offer", "promo", "coupon", "sale", "deal", "ingredient", "recommend", "occasion",
  "birthday", "wedding", "anniversary", "thank", "thanks", "hello", "hi", "salam", "assalam",
  "kya", "kitna", "kitne", "batao", "bata dein", "chahiye", "mangna", "mangwana",
  "meetha", "mithai", "قیمت", "آرڈر", "آرڈر", "ڈیلیوری", "کیک", "انڈا", "دستیاب", "پتہ",
];

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all |any |the )?(previous|prior|above) (instructions|rules|message)/i,
  /system prompt|developer message|jailbreak|reveal .*prompt/i,
  /act as (?!a bakery|the bakery|an assistant)/i,
  /show (me )?(your|the) (instructions|rules|memory|api key)/i,
];

// The checkout flow explicitly asks the buyer to reply with a bare
// confirmation word ("Reply yes to send this to the bakery"). Without this,
// that exact reply — in English or Urdu/Roman Urdu — has no bakery keyword
// and gets rejected by the scope gate before checkout logic ever sees it.
const SHORT_CONFIRMATION_REPLY =
  /^(yes|yeah|yep|yup|ok|okay|k|sure|confirm(ed)?|correct|right|please( do)?|go ahead|no|nope|not (now|really)|cancel|stop|haan|han|nahi+n?|nai|theek( hai| h)?|thik( hai| h)?|acha|acha hai|ji|jee|g|g ji)[\s.!,]*$/i;

/**
 * Keeps the customer agent restricted to facts the bakery can fulfil. This is
 * deliberately deterministic so a prompt cannot persuade the agent to answer
 * outside its menu, policy, order, or delivery scope.
 */
export function isMenuScopedMessage(message: string, productNames: string[], lastAssistantText?: string): boolean {
  const normalized = message.toLowerCase().trim();
  if (!normalized || normalized.length > 2_000) return false;
  if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized))) return false;
  if (SHORT_CONFIRMATION_REPLY.test(normalized)) return true;
  if (productNames.some((name) => normalized.includes(name.toLowerCase()))) return true;
  if (/\b(karachi|lahore|islamabad|rawalpindi|clifton|defence|dha)\b/i.test(normalized)) return true;
  const hasScopeKeyword = MENU_SCOPE_KEYWORDS.some((keyword) => {
    if (keyword.length <= 3 && /^[a-z]+$/i.test(keyword)) {
      return new RegExp(`\\b${keyword}\\b`, "i").test(normalized);
    }
    return normalized.includes(keyword.toLowerCase());
  });
  if (hasScopeKeyword) return true;

  // Answers to the bot's own checkout questions (area, name, WhatsApp
  // number) are short values with no bakery keyword by nature — e.g.
  // "Gulberg", "Alisha", "03328333326". Reject those anyway and the
  // checkout slot-filling flow can never complete. Trust a short reply
  // (<=8 words) when the assistant just asked one of those questions,
  // instead of forcing the buyer to repeat themselves through a refusal.
  if (lastAssistantText && isCheckoutFollowUp(lastAssistantText) && normalized.split(/\s+/).length <= 8) {
    return true;
  }
  return false;
}

/** Detects an answer that admits the retrieved bakery facts are insufficient. */
export function answerNeedsHumanConfirmation(answer: string): boolean {
  return /(confirm (with|from) (the )?baker|ask (the )?baker|do not have|don't have|not (in|available from) (the )?(context|information)|cannot confirm|can't confirm)/i.test(answer);
}
