import { eq, and, desc, ne, asc, gte } from "drizzle-orm";
import {
  db,
  chatMessagesTable,
  bakersTable,
  productsTable,
  conversationMemoryTable,
  notificationsTable,
  customersTable,
  ordersTable,
  chatHandoffsTable,
} from "@workspace/db";
import { logger } from "./logger.js";
import { deliveryZoneSummary, findDeliveryZone, normalizeDeliveryZones } from "./delivery-zones.js";
import { sendN8nEvent } from "./n8n.js";
import { deriveCustomerInsights } from "./customer-insights.js";
import { applyAgentLanguage, normalizeAgentLanguage } from "./agent-language.js";
import { traceAgentTurn } from "./langfuse.js";
import { formatRetrievedContext, retrieveKnowledge } from "./rag/retriever.js";
import { isPlanAccessActive, TRIAL_EXPIRED_BUYER_REPLY } from "./subscription.js";
import { AI_REPLY_CAP_BUYER_REPLY, isAiReplyCapReached } from "./plan-limits.js";
import { callLlm } from "./llm.js";
import { answerNeedsHumanConfirmation, isMenuScopedMessage } from "./agent-safety.js";
import { logOrderActivity } from "./audit.js";
import { extractPreferences, buildMemorySummary } from "./buyer-memory.js";
import { normalizePakistanPhone } from "./phone.js";
import {
  findSpokenArea,
  greetingShouldYieldToTask,
  hasBookingConfirmIntent,
  hasFlavorIntent,
  hasGreetingIntent,
  hasOrderIntent,
  hasOrderStatusIntent,
  resolveFocusProduct,
  spokenCity,
} from "./agent-intent.js";
import {
  applyFollowUpAnswer,
  checkoutRecap,
  createOrderCommandBlock,
  isCheckoutFollowUp,
  isCheckoutRecap,
  matchProductVariant,
  missingCheckoutSlot,
  nextCheckoutQuestion,
  slotsFromPreferences,
} from "./agent-checkout.js";
import {
  buildMasterPrompt,
  groundedFallbackReply,
  toLlmTurns,
  type ChatTurn,
  type MasterPromptProduct,
} from "./agent-master-prompt.js";

export type AgentReply = {
  reply: string;
  action: string | null;
  cartItemId: number | null;
  escalated: boolean;
  memoryPatch?: Record<string, unknown>;
};

const MENU_SCOPE_KEYWORDS = [
  "menu", "product", "cake", "cupcake", "cookie", "dessert", "brownie", "pastry", "bake",
  "price", "cost", "pkr", "size", "flavour", "flavor", "variant", "custom", "design",
  "kg", "half kg", "1 kg", "2 kg", "box", "dozen", "quantity", "qty",
  "order", "cart", "buy", "book", "delivery", "deliver", "pickup", "area", "sector", "location",
  "available", "stock", "lead time", "today", "tomorrow", "open", "close", "hours",
  "payment", "pay", "cod", "cash", "advance", "receipt", "refund", "cancel", "status",
  "egg", "vegan", "vegetarian", "gluten", "dairy", "nut", "allergy", "allergen", "halal",
  "discount", "offer", "promo", "coupon", "sale", "deal", "ingredient", "recommend", "occasion",
  "birthday", "wedding", "anniversary", "thank", "thanks", "hello", "hi", "salam", "assalam",
  "yes", "confirm", "same", "this", "that", "it",
  "kya", "kitna", "kitne", "batao", "bata dein", "chahiye", "mangna", "mangwana",
  "meetha", "mithai",
];

const PROMPT_INJECTION_PATTERNS = [
  /ignore (all |any |the )?(previous|prior|above) (instructions|rules|message)/i,
  /system prompt|developer message|jailbreak|reveal .*prompt/i,
  /act as (?!a bakery|the bakery|an assistant)/i,
  /show (me )?(your|the) (instructions|rules|memory|api key)/i,
];

export function isMenuScopedMessage(message: string, productNames: string[]): boolean {
  const normalized = message.toLowerCase().trim();
  if (!normalized) return false;
  if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized))) return false;
  if (productNames.some((name) => normalized.includes(name.toLowerCase()))) return true;
  return MENU_SCOPE_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function menuScopeRefusal(businessName: string): AgentReply {
  return {
    reply: `I can help with ${businessName}'s menu, prices, recommendations, delivery areas, pickup, payment policy, order status, and allergy/dietary questions.\n\nYou can reply with:\n1. Show menu\n2. Recommend a birthday cake\n3. Check delivery area\n4. Place an order\n5. Payment policy`,
    action: null,
    cartItemId: null,
    escalated: false,
  };
}

async function notify(
  bakerId: number,
  type: string,
  title: string,
  message: string,
  relatedId?: number,
  relatedType?: string,
) {
  try {
    await db.insert(notificationsTable).values({
      bakerId,
      type,
      title,
      message,
      relatedId: relatedId ?? null,
      relatedType: relatedType ?? null,
    });
  } catch (e) {
    logger.error({ err: e }, "Failed to create notification");
  }
}

export function extractPreferences(message: string, existing: Record<string, unknown>) {
  const prefs: Record<string, unknown> = { ...existing };
  const lowerMsg = message.toLowerCase();

  if (lowerMsg.includes("eggless") || lowerMsg.includes("no egg")) {
    prefs.eggless = true;
  }
  const areaMatches = [
    "gulberg greens", "dha phase 1", "dha phase 2", "model town", "johar town",
    "dha", "gulberg", "clifton", "defence", "bahria", "johar",
    "cavalry", "cantt", "f-7", "f-8", "f-10", "g-9",
  ];
  for (const area of areaMatches) {
    const pattern = new RegExp(`\\b${area.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(lowerMsg)) {
      prefs.preferredArea = titleCase(area);
      break;
    }
  }
  const allergyMatch = lowerMsg.match(/allerg(?:ic|y) to ([a-z\s]+)/);
  if (allergyMatch) {
    const allergies = (prefs.allergies as string[] ?? []);
    const allergy = allergyMatch[1].trim().slice(0, 80);
    if (allergy && !allergies.includes(allergy)) {
      prefs.allergies = [...allergies.slice(0, 4), allergy];
    }
  }
  return prefs;
}

type ProductRow = typeof productsTable.$inferSelect;

type DraftOrder = {
  productName?: string;
  sizeLabel?: string;
  area?: string;
  fulfillmentType?: "delivery" | "pickup";
  occasion?: string;
};

type ConversationPreferences = {
  eggless?: boolean;
  preferredArea?: string;
  favoriteProducts?: string[];
  allergies?: string[];
  usualOrderSize?: string;
  averageOrderValuePkr?: number;
  priceBand?: "budget" | "mid-range" | "premium";
  minOrderValuePkr?: number;
  maxOrderValuePkr?: number;
  orderCount?: number;
  lastOrderAt?: string;
  lastSuggestedProduct?: string;
  lastShownProducts?: string[];
  draftOrder?: DraftOrder;
};

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .map((part) => part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part)
    .join(" ");
}

function hasAny(message: string, keywords: string[]): boolean {
  return keywords.some((keyword) => message.includes(keyword));
}

function productSizes(product: ProductRow): Array<{ label: string; pricePkr: number }> {
  return Array.isArray(product.sizes) ? product.sizes as Array<{ label: string; pricePkr: number }> : [];
}

function formatPrice(product: ProductRow): string {
  const sizes = productSizes(product);
  return sizes.length
    ? sizes.map((s) => `${s.label}: PKR ${s.pricePkr.toLocaleString()}`).join(", ")
    : `PKR ${product.basePricePkr.toLocaleString()}`;
}

function formatProductLine(product: ProductRow): string {
  const tags = [
    product.isBestSeller ? "best seller" : "",
    product.isEgglessAvailable ? "eggless available" : "",
  ].filter(Boolean);
  return `- ${product.name}: ${formatPrice(product)}${tags.length ? ` (${tags.join(", ")})` : ""}`;
}

function findProductByMessage(message: string, products: ProductRow[], prefs: Record<string, unknown>): ProductRow | null {
  const lower = message.toLowerCase();
  const exact = products.find((product) => lower.includes(product.name.toLowerCase()));
  if (exact) return exact;

  const referenced = /\b(this|that|same|it|yeh|ye|woh|wo)\b/i.test(message);
  if (referenced && typeof prefs.lastSuggestedProduct === "string") {
    return products.find((product) => product.name === prefs.lastSuggestedProduct) ?? null;
  }

  return null;
}

function extractRequestedSize(message: string, product: ProductRow): string | undefined {
  const lower = message.toLowerCase();
  const sizes = productSizes(product);
  return sizes.find((size) => lower.includes(size.label.toLowerCase()))?.label;
}

function extractAreaFromMessage(message: string, deliveryAreas: string[]): string | undefined {
  const lower = message.toLowerCase();
  const knownAreas = [
    ...deliveryAreas,
    "Gulberg Greens",
    "DHA Phase 1",
    "DHA Phase 2",
    "Model Town",
    "Johar Town",
    "Gulberg",
    "DHA",
    "Clifton",
    "Defence",
    "Bahria",
  ].sort((a, b) => b.length - a.length);

  for (const area of knownAreas) {
    const pattern = new RegExp(`\\b${area.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(lower)) return area;
  }
  return undefined;
}

function deliveryAreaStatus(area: string | undefined, deliveryAreas: string[]): "missing" | "available" | "unavailable" {
  if (!area) return "missing";
  const normalizedArea = area.toLowerCase();
  const available = deliveryAreas.some((deliveryArea) => deliveryArea.toLowerCase() === normalizedArea);
  return available ? "available" : "unavailable";
}

function buildOrderPrompt(
  baker: typeof bakersTable.$inferSelect,
  product: ProductRow | null,
  draft: DraftOrder,
): AgentReply {
  if (!product) {
    return {
      reply: `Sure, I can help you place an order with ${baker.businessName}.\n\nPlease choose an item from the menu first. You can write "show menu" or send the product name.`,
      action: "order_collect_product",
      cartItemId: null,
      escalated: false,
    };
  }

  const sizes = productSizes(product);
  if (sizes.length > 1 && !draft.sizeLabel) {
    return {
      reply: `Great choice: ${product.name}.\n\nAvailable sizes:\n${sizes.map((s) => `- ${s.label}: PKR ${s.pricePkr.toLocaleString()}`).join("\n")}\n\nWhich size would you like?`,
      action: "order_collect_size",
      cartItemId: null,
      escalated: false,
      memoryPatch: { draftOrder: { ...draft, productName: product.name } },
    };
  }

  const areaStatus = deliveryAreaStatus(draft.area, baker.deliveryAreas ?? []);
  if (areaStatus === "missing" && draft.fulfillmentType !== "pickup") {
    return {
      reply: `Noted: ${product.name}${draft.sizeLabel ? ` (${draft.sizeLabel})` : ""}.\n\nFor delivery, please share your area. We currently deliver to: ${(baker.deliveryAreas ?? []).join(", ")}.\n\nYou can also write "pickup" if you prefer pickup.`,
      action: "order_collect_area",
      cartItemId: null,
      escalated: false,
      memoryPatch: { draftOrder: { ...draft, productName: product.name } },
    };
  }

  if (areaStatus === "unavailable") {
    return {
      reply: `I have ${product.name}${draft.sizeLabel ? ` (${draft.sizeLabel})` : ""} noted, but ${baker.businessName} does not currently list delivery to ${draft.area}.\n\nAvailable delivery areas: ${(baker.deliveryAreas ?? []).join(", ")}.\n\nWould you like pickup instead, or should I flag this for Sana to confirm?`,
      action: "order_area_unavailable",
      cartItemId: null,
      escalated: false,
      memoryPatch: { draftOrder: { ...draft, productName: product.name } },
    };
  }

  const owner = baker.ownerName || baker.businessName;
  return {
    reply: `Perfect. I have this order draft:\n\nItem: ${product.name}\nSize: ${draft.sizeLabel ?? sizes[0]?.label ?? "standard"}\nFulfillment: ${draft.fulfillmentType === "pickup" ? "Pickup" : `Delivery to ${draft.area}`}\n\nPlease send your preferred delivery/pickup date and time, plus any cake text or special instructions. ${owner} will confirm availability before final booking.`,
    action: "order_collect_time",
    cartItemId: null,
    escalated: false,
    memoryPatch: { draftOrder: { ...draft, productName: product.name, sizeLabel: draft.sizeLabel ?? sizes[0]?.label } },
  };
}

export async function generateAgentReply(
  bakerId: number,
  buyerId: number | null,
  message: string,
  memory: typeof conversationMemoryTable.$inferSelect | null,
  historyPreferences: Record<string, unknown> = {},
  options: GenerateAgentOptions = {},
): Promise<AgentReply> {
  const [baker] = await db.select().from(bakersTable).where(eq(bakersTable.id, bakerId));
  if (!baker) return { reply: "Baker not found.", action: null, cartItemId: null, escalated: false };

  if (!isPlanAccessActive(baker)) {
    return {
      reply: TRIAL_EXPIRED_BUYER_REPLY,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  if (!baker.agentActive) {
    return {
      reply: `${baker.businessName}'s assistant is currently unavailable. Please try again later.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  const replyCap = await isAiReplyCapReached(baker.id, baker.subscriptionPlan);
  if (replyCap.capped) {
    return {
      reply: AI_REPLY_CAP_BUYER_REPLY,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  const agentConf = (baker.agentConfig ?? {}) as {
    customGreeting?: string;
    blockedTopics?: string[];
    escalateKeywords?: string[];
    autoReplyEnabled?: boolean;
    customResponses?: Array<{ trigger: string; response: string }>;
    availabilityHours?: string;
    dietaryPolicy?: string;
    activeOffers?: string;
    shopPlaybook?: string;
  };

  if (agentConf.autoReplyEnabled === false) {
    return {
      reply: `Thanks for your message! ${baker.businessName} will reply personally soon.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  const products = await db.select().from(productsTable).where(eq(productsTable.bakerId, bakerId));
  const lowerMsg = message.toLowerCase();
  const buyerPrefs = {
    ...((memory?.preferences ?? {}) as Record<string, unknown>),
    ...historyPreferences,
  };
  const currentDraft = ((buyerPrefs.draftOrder ?? {}) as DraftOrder);
  const mentionedProduct = findProductByMessage(message, products, buyerPrefs);
  const mentionedArea = extractAreaFromMessage(message, baker.deliveryAreas ?? []);

  // This deterministic boundary runs before retrieval, custom replies, and the
  // LLM. It prevents prompt injection and keeps every channel limited to the
  // baker's menu and transactional support instead of general chat.
  if (!isMenuScopedMessage(message, [...products.map((product) => product.name), ...(baker.deliveryAreas ?? [])])) {
    return menuScopeRefusal(baker.businessName);
  }

  if (/(allerg|peanut|nut[ -]?free|gluten|dairy|lactose|vegan|halal|cross.?contamin)/.test(lowerMsg)) {
    const dietaryPolicy = agentConf.dietaryPolicy?.trim();
    const eggless = products.filter((product) => product.isAvailable && product.isEgglessAvailable);
    const egglessList = eggless.length ? ` Eggless options currently listed: ${eggless.map((product) => product.name).join(", ")}.` : "";
    return {
      reply: `${dietaryPolicy ? `${dietaryPolicy} ` : "I can share menu details, but I cannot guarantee an item is allergen-safe or free from cross-contact."}${egglessList} For a medical allergy, please confirm directly with ${baker.businessName} before ordering.`,
      action: "escalate",
      cartItemId: null,
      escalated: true,
    };
  }

  if (/(open|close|hours|available today|working today|today open)/.test(lowerMsg)) {
    const hours = agentConf.availabilityHours?.trim();
    return {
      reply: hours
        ? `${baker.businessName}'s availability: ${hours}. For a custom or same-day order, please confirm the required delivery time.`
        : `${baker.businessName}'s availability changes with the baking schedule. Tell me your required date and time, and I’ll help check the menu.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  if (/(discount|offer|promo|coupon|sale|deal)/.test(lowerMsg)) {
    const offers = agentConf.activeOffers?.trim();
    return {
      reply: offers
        ? `Current offers from ${baker.businessName}: ${offers}`
        : `${baker.businessName} has no published offer right now. I can still help you choose something from the menu.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  // Rule-based handler for Order Status and Advance Payment verification queries
  if (
    hasOrderStatusIntent(lowerMsg)
    || (buyerId && (lowerMsg.includes("verify") || lowerMsg.includes("receipt") || lowerMsg.includes("screenshot")))
  ) {
    const [latestOrder] = buyerId
      ? await db
          .select()
          .from(ordersTable)
          .where(and(eq(ordersTable.buyerId, buyerId), eq(ordersTable.bakerId, bakerId)))
          .orderBy(desc(ordersTable.createdAt))
          .limit(1)
      : [];

    if (!latestOrder) {
      return {
        reply: `I don't have an order on this chat yet. Add items to your bag on this page, or tell me which cake you want and your delivery area.`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
      const advancePct = baker.advancePercentage ?? 50;
      const paymentMode = (baker.agentConfig as { paymentMode?: string } | null)?.paymentMode;
      const fullAdvance = paymentMode === "full_advance" || advancePct >= 100;
      const advanceAmountPkr = fullAdvance
        ? latestOrder.totalPkr
        : Math.ceil((latestOrder.totalPkr * advancePct) / 100);
      const advanceLabel = fullAdvance ? "full advance payment" : `${advancePct}% advance deposit`;

      if (latestOrder.requireAdvance) {
        if (latestOrder.advancePaid) {
          return {
            reply: `I checked your Order #${latestOrder.id} status. Good news! Your ${advanceLabel} (PKR ${advanceAmountPkr.toLocaleString()}) has been successfully verified! We've already started preparing your order. Let me know if you need any tweaks.`,
            action: null,
            cartItemId: null,
            escalated: false,
          };
        } else if (latestOrder.paymentScreenshotUrl) {
          return {
            reply: `We've received the transfer receipt or transaction reference for Order #${latestOrder.id}. Payment stays pending until ${baker.businessName} manually confirms the transfer.`,
            action: null,
            cartItemId: null,
            escalated: false,
          };
        } else {
          return {
            reply: `Your Order #${latestOrder.id} is currently pending confirmation. Since the total is PKR ${latestOrder.totalPkr.toLocaleString()}, a ${advanceLabel} (PKR ${advanceAmountPkr.toLocaleString()}) is required. Please transfer using the payment details shared by ${baker.businessName}, then send a receipt screenshot or transaction ID. The baker will manually confirm it.`,
            action: null,
            cartItemId: null,
            escalated: false,
          };
        }
      } else {
        return {
          reply: `Your Order #${latestOrder.id} is confirmed! Since the total is PKR ${latestOrder.totalPkr.toLocaleString()}, no advance deposit is required. You can pay the full amount via Cash on Delivery when it is delivered.`,
          action: null,
          cartItemId: null,
          escalated: false,
        };
      }
  }

  if (agentConf.blockedTopics?.some((t) => lowerMsg.includes(t.toLowerCase()))) {
    return {
      reply: `I'm sorry, I can't help with that. I've kept this conversation for ${baker.businessName} to review. Please use the bakery's published contact details if you need a personal reply.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  // Bakery-authored replies may customise wording, but cannot bypass the
  // global blocked-topic check above.
  if (agentConf.customResponses?.length) {
    for (const cr of agentConf.customResponses) {
      if (lowerMsg.includes(cr.trigger.toLowerCase())) {
        return { reply: cr.response, action: null, cartItemId: null, escalated: false };
      }
    }
  }

  const escalateKeywords = [
    "complain", "problem", "issue", "wrong", "bad",
    ...(agentConf.escalateKeywords ?? []),
  ];
  const hitsEscalate = escalateKeywords.some((raw) => {
    const k = raw.toLowerCase().trim();
    if (!k) return false;
    // Short tokens need word boundaries ("bad" must not match "badam")
    if (k.length <= 3) {
      return new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lowerMsg);
    }
    return lowerMsg.includes(k);
  });
  if (hitsEscalate) {
    return {
      reply: `I'm sorry to hear you're having an issue. I've flagged this in ${baker.businessName}'s dashboard so the baker can follow up.`,
      action: "escalate",
      cartItemId: null,
      escalated: true,
    };
  }

  // Exact-first policy: the customer-facing answers below come from live
  // bakery records. Unknown questions fail closed to baker confirmation.

  if (
    /\bhello\b/i.test(lowerMsg) ||
    /\bhi\b/.test(lowerMsg) ||
    /\bsalam\b/i.test(lowerMsg) ||
    /\bassalam\b/i.test(lowerMsg) ||
    lowerMsg === "help" ||
    lowerMsg.includes("what can you do")
  ) {
    const greeting = agentConf.customGreeting ?? `Assalam-o-Alaikum! Welcome to ${baker.businessName}.`;
    const available = products.filter((p) => p.isAvailable);
    return {
      reply: `${greeting}\n\nI can help with:\n1. Show menu and prices\n2. Recommend cakes for birthdays, Eid, weddings, or gifts\n3. Check delivery or pickup\n4. Start an order\n5. Explain payment, advance, allergens, or order status\n\nWe have ${available.length} items available today. What would you like to do?`,
      action: "help",
      cartItemId: null,
      escalated: false,
    };
  }

  if (/(birthday|anniversary|wedding|recommend|suggest|pick|best cake|gift)/.test(lowerMsg)) {
    const occasion = lowerMsg.includes("birthday")
      ? "Birthday"
      : lowerMsg.includes("wedding")
        ? "Wedding"
        : lowerMsg.includes("anniversary")
          ? "Anniversary"
          : lowerMsg.includes("gift")
            ? "Gift"
            : "";
    const candidates = products
      .filter((p) => p.isAvailable)
      .filter((p) =>
        occasion
          ? ((p.occasionTags ?? []) as string[]).some((tag) => tag.toLowerCase().includes(occasion.toLowerCase())) ||
            p.category.toLowerCase().includes("cake")
          : true,
      )
      .sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || b.totalOrders - a.totalOrders);
    const recommendation = candidates[0] ?? products.find((p) => p.isAvailable) ?? null;
    if (recommendation) {
      return {
        reply: `For a ${occasion || "celebration"}, I recommend ${recommendation.name}.\n\n${recommendation.description ?? ""}\n${formatProductLine(recommendation)}\nLead time: ${recommendation.leadTimeDays} day${recommendation.leadTimeDays === 1 ? "" : "s"}.\n\nWould you like to order this? You can reply "yes", or send your size and area.`,
        action: "recommend_product",
        cartItemId: null,
        escalated: false,
        memoryPatch: {
          lastSuggestedProduct: recommendation.name,
          draftOrder: { ...currentDraft, productName: recommendation.name, occasion: occasion || undefined },
        },
      };
    }
  }

  if (mentionedProduct) {
    const nextDraft: DraftOrder = {
      ...currentDraft,
      productName: mentionedProduct.name,
      sizeLabel: extractRequestedSize(message, mentionedProduct) ?? currentDraft.sizeLabel,
      area: mentionedArea ?? currentDraft.area,
      fulfillmentType: lowerMsg.includes("pickup") ? "pickup" : mentionedArea ? "delivery" : currentDraft.fulfillmentType,
    };
    if (hasAny(lowerMsg, ["order", "buy", "book", "want", "add", "yes", "confirm", "chahiye", "mangna", "mangwana"])) {
      return buildOrderPrompt(baker, mentionedProduct, nextDraft);
    }

    if (!mentionedProduct.isAvailable) {
      const alternatives = products.filter((p) => p.isAvailable && p.category === mentionedProduct.category);
      const altText = alternatives.length > 0 ? ` You might also like: ${alternatives.map((p) => p.name).join(", ")}.` : "";
      return {
        reply: `${mentionedProduct.name} is currently sold out.${altText}`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
    const leadText =
      mentionedProduct.leadTimeDays > 0
        ? ` Ready in ${mentionedProduct.leadTimeDays} day${mentionedProduct.leadTimeDays > 1 ? "s" : ""}.`
        : "";
    const descriptionText = mentionedProduct.description ? ` ${mentionedProduct.description}` : "";
    const dietaryTags = (mentionedProduct.dietaryTags as string[] | null) ?? [];
    const dietaryText = dietaryTags.length ? ` Dietary labels: ${dietaryTags.join(", ")}.` : "";
    return {
      reply: `${mentionedProduct.name} is available!${descriptionText} ${formatPrice(mentionedProduct)}.${leadText}${mentionedProduct.isEgglessAvailable ? " Eggless version available." : ""}${dietaryText}\n\nWould you like to add it to your order?`,
      action: null,
      cartItemId: null,
      escalated: false,
      memoryPatch: { lastSuggestedProduct: mentionedProduct.name },
    };
  }

  if (
    lowerMsg.includes("price") ||
    lowerMsg.includes("menu") ||
    lowerMsg.includes("what do you have") ||
    lowerMsg.includes("available options") ||
    lowerMsg.includes("options to order") ||
    lowerMsg.includes("what cakes") ||
    lowerMsg.includes("eid") ||
    lowerMsg.includes("list")
  ) {
    let available = products.filter((p) => p.isAvailable);
    if (lowerMsg.includes("cake")) {
      available = available.filter((p) => p.category.toLowerCase().includes("cake"));
    }
    if (lowerMsg.includes("eid")) {
      const eidMatches = available.filter((p) =>
        ((p.occasionTags ?? []) as string[]).some((tag) => tag.toLowerCase().includes("eid")) ||
        p.name.toLowerCase().includes("eid") ||
        Boolean(p.description?.toLowerCase().includes("eid")),
      );
      if (eidMatches.length) available = eidMatches;
    }
    if (buyerPrefs.eggless) available = available.filter((p) => p.isEgglessAvailable);
    const favorites = Array.isArray(buyerPrefs.favoriteProducts)
      ? new Set(buyerPrefs.favoriteProducts as string[])
      : new Set<string>();
    available = [...available].sort(
      (a, b) =>
        Number(favorites.has(b.name)) - Number(favorites.has(a.name)),
    );
    if (available.length === 0) {
      return {
        reply: `${baker.businessName} doesn't have any ${buyerPrefs.eggless ? "eggless " : ""}products listed yet.`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
    const list = available
      .map((p) => {
        const sizes = (p.sizes as Array<{ label: string; pricePkr: number }>) ?? [];
        const priceStr =
          sizes.length > 0
            ? sizes.map((s) => `${s.label}: PKR ${s.pricePkr.toLocaleString()}`).join(", ")
            : `PKR ${p.basePricePkr.toLocaleString()}`;
        return `• *${p.name}* — ${priceStr}${p.isEgglessAvailable ? " (eggless available)" : ""}`;
      })
      .join("\n");
    const personalNote = buyerPrefs.eggless
      ? "\n\n(Showing eggless items only based on your preference)"
      : favorites.size > 0
        ? "\n\n(Your past favorites are shown first.)"
      : "";
    const intro = lowerMsg.includes("eid")
      ? `For Eid, these are the best listed options from ${baker.businessName}:`
      : `Here are the available options from ${baker.businessName}:`;
    return {
      reply: `${intro}\n\n${list}${personalNote}\n\nTo order, reply with the item name, size, and delivery area. Example: "Classic Black Forest Cake, 1 Kg, Gulberg."`,
      action: null,
      cartItemId: null,
      escalated: false,
      memoryPatch: { 
        lastSuggestedProduct: available[0]?.name,
        lastShownProducts: available.slice(0, 8).map((p) => p.name) 
      },
    };
  }

  if (lowerMsg.includes("eggless") || lowerMsg.includes("egg")) {
    const eggless = products.filter((p) => p.isEgglessAvailable && p.isAvailable);
    if (eggless.length === 0) {
      return {
        reply: `Unfortunately, ${baker.businessName} doesn't offer eggless options at the moment.`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
    const list = eggless.map((p) => `• ${p.name}`).join("\n");
    return {
      reply: `Great news! These items are available eggless:\n\n${list}\n\nWhich of these should I book with the baker?`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  if (asksDelivery || city) {
    const areas = (baker.deliveryAreas ?? []).join(", ");
    const status = deliveryAreaStatus(mentionedArea, baker.deliveryAreas ?? []);
    if (status === "available") {
      return {
        reply: `Yes, ${baker.businessName} delivers to ${mentionedArea}.\n\nIf you want to order, send the item name and size. Example: "Red Velvet Cupcakes, box of 12."`,
        action: "delivery_area_available",
        cartItemId: null,
        escalated: false,
        memoryPatch: { draftOrder: { ...currentDraft, area: mentionedArea, fulfillmentType: "delivery" } },
      };
    }
    if (status === "unavailable") {
      return {
        reply: `${baker.businessName} does not currently list delivery to ${mentionedArea}.\n\nAvailable delivery areas: ${areas}. Pickup is also available. Would you like pickup, or should I flag this for Sana to confirm?`,
        action: "delivery_area_unavailable",
        cartItemId: null,
        escalated: false,
        memoryPatch: { draftOrder: { ...currentDraft, area: mentionedArea, fulfillmentType: "delivery" } },
      };
    }
    const personalNote =
      buyerPrefs.preferredArea &&
      areas.toLowerCase().includes((buyerPrefs.preferredArea as string).toLowerCase())
        ? ` Great news — we deliver to ${buyerPrefs.preferredArea}!`
        : "";
    const areaFollowUp = spokenArea || buyerPrefs.preferredArea
      ? " Pickup is also available."
      : " Pickup is also available. Which area are you in?";
    const cityNote = city && baker.city && baker.city.toLowerCase() === city.toLowerCase()
      ? ` Yes — ${baker.businessName} is in ${baker.city}. Tell me the area (for example ${deliveryAreas.slice(0, 2).join(" or ") || "your sector"}).`
      : city && baker.city && baker.city.toLowerCase() !== city.toLowerCase()
        ? ` Published delivery is in ${baker.city}: ${areas || "ask the baker"}. I cannot confirm ${city} unless the baker lists it.`
        : "";
    return {
      reply: areas
        ? `${baker.businessName} delivers to: ${areas}.${zonePricing || (deliveryPricing ? ` Delivery charges: ${deliveryPricing}.` : "")}${personalNote}${cityNote || areaFollowUp}`
        : `${baker.businessName} has not published delivery areas yet. I cannot confirm delivery or invent a fee; please use the bakery's published contact details to ask the baker.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  if (
    lowerMsg.includes("pay") ||
    lowerMsg.includes("payment") ||
    lowerMsg.includes("cod") ||
    lowerMsg.includes("cash") ||
    lowerMsg.includes("advance")
  ) {
    const agentConf = (baker.agentConfig ?? {}) as { paymentMode?: string };
    const mode = agentConf.paymentMode;
    const policy = mode === "full_advance"
      ? "Full advance is required before your order is confirmed."
      : mode === "partial_advance"
        ? `Partial advance (${baker.advancePercentage}%) on orders from PKR ${baker.advanceThresholdPkr.toLocaleString()}. Balance on delivery.`
        : baker.codPolicy ?? "Cash on delivery (COD) only. Full payment required at the time of delivery.";
    return { reply: `Payment policy: ${policy}`, action: null, cartItemId: null, escalated: false };
  }

  if (lowerMsg.includes("order") || lowerMsg.includes("want") || lowerMsg.includes("buy")) {
    const draftProduct = currentDraft.productName
      ? products.find((product) => product.name === currentDraft.productName) ?? null
      : null;
    const product = mentionedProduct ?? draftProduct;
    const nextDraft: DraftOrder = {
      ...currentDraft,
      productName: product?.name ?? currentDraft.productName,
      area: mentionedArea ?? currentDraft.area,
      fulfillmentType: lowerMsg.includes("pickup") ? "pickup" : mentionedArea ? "delivery" : currentDraft.fulfillmentType,
    };
    if (product || currentDraft.productName) return buildOrderPrompt(baker, product, nextDraft);
    return {
      reply: `Sure, I can help you place an order with ${baker.businessName}.\n\nPlease choose from the menu first. You can ask for:\n1. Full menu\n2. Eid options\n3. Birthday recommendation\n4. Eggless options\n\nThen send the item name, size, and area.`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  if (
    /\bhello\b/i.test(lowerMsg) ||
    /\bhi\b/i.test(lowerMsg) ||
    /\bsalam\b/i.test(lowerMsg) ||
    /\bassalam\b/i.test(lowerMsg)
  ) {
    const greeting = agentConf.customGreeting ?? `Assalam-o-Alaikum! Welcome to ${baker.businessName}.`;
    let personalNote = "";
    if (memory) {
      const prefs = (memory.preferences ?? {}) as Record<string, any>;
      const details: string[] = [];
      if (prefs.eggless) {
        details.push("eggless treats");
      }
      if (prefs.allergies && Array.isArray(prefs.allergies) && prefs.allergies.length > 0) {
        details.push(`allergy to ${prefs.allergies.join(", ")}`);
      }
      if (prefs.preferredArea) {
        details.push(`delivery in ${prefs.preferredArea}`);
      }
      if (prefs.favoriteProducts && Array.isArray(prefs.favoriteProducts) && prefs.favoriteProducts.length > 0) {
        details.push(`favorites like ${prefs.favoriteProducts[0]}`);
      }
      if (typeof prefs.bakerNote === "string" && prefs.bakerNote.trim()) {
        details.push(prefs.bakerNote.trim().slice(0, 80));
      }

      if (details.length > 0) {
        personalNote = ` Good to hear from you again! I still remember your preferences for ${details.join(", ")}, and will make sure to tailor your choices accordingly.`;
      } else {
        personalNote = " Good to hear from you again!";
      }
    }
    const available = products.filter((p) => p.isAvailable);
    return {
      reply: `${greeting}${personalNote} Tell me the cake you want, or your area for delivery.${available.length ? ` ${available.length} items are listed.` : ""}`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  for (const product of products) {
    if (lowerMsg.includes(product.name.toLowerCase())) {
      if (!product.isAvailable) {
        const alternatives = products.filter(
          (p) => p.isAvailable && p.category === product.category,
        );
        const altText =
          alternatives.length > 0
            ? ` You might also like: ${alternatives.map((p) => p.name).join(", ")}.`
            : "";
        return {
          reply: `${product.name} is currently sold out.${altText}`,
          action: null,
          cartItemId: null,
          escalated: false,
        };
      }
      const sizes = (product.sizes as Array<{ label: string; pricePkr: number }>) ?? [];
      const priceStr =
        sizes.length > 0
          ? `Sizes: ${sizes.map((s) => `${s.label} PKR ${s.pricePkr.toLocaleString()}`).join(", ")}`
          : `PKR ${product.basePricePkr.toLocaleString()}`;
      const leadText =
        product.leadTimeDays > 0
          ? ` Ready in ${product.leadTimeDays} day${product.leadTimeDays > 1 ? "s" : ""}.`
          : "";
      const descriptionText = product.description ? ` ${product.description}` : "";
      const dietaryTags = (product.dietaryTags as string[] | null) ?? [];
      const dietaryText = dietaryTags.length ? ` Dietary labels: ${dietaryTags.join(", ")}.` : "";
      return {
        reply: `${product.name} is available!${descriptionText} ${priceStr}.${leadText}${product.isEgglessAvailable ? " Eggless version available." : ""}${dietaryText}\n\nWould you like to add it to your order?`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
  }

  // Handle area-only messages (e.g., "I am in Gulberg") to store area without requiring product yet
  if (mentionedArea && !currentDraft.productName && !mentionedProduct) {
    const status = deliveryAreaStatus(mentionedArea, baker.deliveryAreas ?? []);
    if (status === "available") {
      return {
        reply: `Great! ${baker.businessName} delivers to ${mentionedArea}. Now, which product would you like to order? You can:\n1. Ask for menu\n2. Request a recommendation\n3. Send the product name directly`,
        action: "delivery_area_noted",
        cartItemId: null,
        escalated: false,
        memoryPatch: { draftOrder: { ...currentDraft, area: mentionedArea, fulfillmentType: "delivery" } },
      };
    } else if (status === "unavailable") {
      const areas = (baker.deliveryAreas ?? []).join(", ");
      return {
        reply: `${baker.businessName} doesn't currently deliver to ${mentionedArea}. Available areas: ${areas}. Would you like pickup instead, or is there another area we serve?`,
        action: "delivery_area_unavailable",
        cartItemId: null,
        escalated: false,
      };
    }
  }

  // RAG fallback — indexed menu/policy chunks when rules miss
  if (lowerMsg.includes("pickup")) {
    const draftProduct = currentDraft.productName
      ? products.find((product) => product.name === currentDraft.productName) ?? null
      : null;
    return buildOrderPrompt(baker, draftProduct, { ...currentDraft, fulfillmentType: "pickup" });
  }

  if (mentionedArea && currentDraft.productName) {
    const draftProduct = products.find((product) => product.name === currentDraft.productName) ?? null;
    return buildOrderPrompt(baker, draftProduct, { ...currentDraft, area: mentionedArea, fulfillmentType: "delivery" });
  }

  if (currentDraft.productName) {
    const draftProduct = products.find((product) => product.name === currentDraft.productName) ?? null;
    const size = draftProduct ? extractRequestedSize(message, draftProduct) : undefined;
    if (size || hasAny(lowerMsg, ["yes", "confirm", "same", "this", "that", "it", "chahiye"])) {
      return buildOrderPrompt(baker, draftProduct, { ...currentDraft, sizeLabel: size ?? currentDraft.sizeLabel });
    }
  }

  // If no draft product but there's a lastSuggestedProduct, try to use it for short replies
  if (!currentDraft.productName && typeof buyerPrefs.lastSuggestedProduct === "string") {
    const suggestedProduct = products.find((p) => p.name === buyerPrefs.lastSuggestedProduct) ?? null;
    if (suggestedProduct) {
      if (hasAny(lowerMsg, ["yes", "confirm", "same", "this", "that", "it", "chahiye"])) {
        const nextDraft: DraftOrder = {
          ...currentDraft,
          productName: suggestedProduct.name,
          area: mentionedArea ?? currentDraft.area,
          fulfillmentType: lowerMsg.includes("pickup") ? "pickup" : mentionedArea ? "delivery" : currentDraft.fulfillmentType,
        };
        return buildOrderPrompt(baker, suggestedProduct, nextDraft);
      }
      // Also check if user gave a size or area for the suggested product
      const size = extractRequestedSize(message, suggestedProduct);
      if (size || mentionedArea) {
        const nextDraft: DraftOrder = {
          productName: suggestedProduct.name,
          sizeLabel: size ?? currentDraft.sizeLabel,
          area: mentionedArea ?? currentDraft.area,
          fulfillmentType: lowerMsg.includes("pickup") ? "pickup" : mentionedArea ? "delivery" : currentDraft.fulfillmentType,
        };
        return buildOrderPrompt(baker, suggestedProduct, nextDraft);
      }
    }
  }

  // Handle price range and bulk quantity queries
  if (/(under|below|less than|cheaper|budget|expensive|costly|price range)/.test(lowerMsg)) {
    const priceMatch = lowerMsg.match(/(\d+)\s*(?:rs|pkr|rupee|k)?/);
    const targetPrice = priceMatch ? parseInt(priceMatch[1]) * (lowerMsg.includes("k") ? 1000 : 1) : null;
    
    let filtered = products.filter((p) => p.isAvailable);
    if (targetPrice && lowerMsg.includes("under")) {
      filtered = filtered.filter((p) => p.basePricePkr <= targetPrice);
    } else if (targetPrice && (lowerMsg.includes("expensive") || lowerMsg.includes("costly"))) {
      filtered = filtered.filter((p) => p.basePricePkr >= targetPrice);
    } else if (targetPrice && lowerMsg.includes("budget")) {
      filtered = filtered.sort((a, b) => a.basePricePkr - b.basePricePkr).slice(0, 3);
    }
    
    if (filtered.length > 0) {
      const list = filtered
        .slice(0, 5)
        .map((p) => `• ${p.name}: PKR ${p.basePricePkr.toLocaleString()}`)
        .join("\n");
      return {
        reply: `Here are options in your price range:\n\n${list}\n\nWould you like to order any of these?`,
        action: null,
        cartItemId: null,
        escalated: false,
        memoryPatch: { lastShownProducts: filtered.slice(0, 5).map((p) => p.name) },
      };
    }
  }

  // Handle quantity requests
  if (/(quantity|how many|bulk|boxes?|dozen|kg|kg order)/.test(lowerMsg)) {
    const qtyMatch = lowerMsg.match(/(\d+)\s*(?:box|dozen|kg|order)?/);
    if (currentDraft.productName || mentionedProduct || (buyerPrefs.lastSuggestedProduct && typeof buyerPrefs.lastSuggestedProduct === "string")) {
      const product = mentionedProduct ?? currentDraft.productName ? products.find((p) => p.name === currentDraft.productName) : products.find((p) => p.name === (buyerPrefs.lastSuggestedProduct as string));
      if (product) {
        const qty = qtyMatch ? qtyMatch[1] : undefined;
        return {
          reply: qty
            ? `Got it — ${qty} order(s) of ${product.name}. How would you like to receive this? Delivery to an area, or pickup?`
            : `${product.name} is available in multiple quantities. How many would you like?`,
          action: null,
          cartItemId: null,
          escalated: false,
        };
      }
    }
  }

  // Handle custom design/text requests
  if (/(custom|write on|text on|message on|personali|engrav|decoration)/.test(lowerMsg)) {
    const product = currentDraft.productName ? products.find((p) => p.name === currentDraft.productName) : null;
    return {
      reply: product
        ? `Yes! ${baker.businessName} can add custom text or designs on ${product.name}. Please share the exact text or design details, and we'll confirm if it's feasible and any additional cost.`
        : `Yes, ${baker.businessName} offers custom text and designs on cakes and desserts. Tell me which product you're interested in, and what you'd like customized.`,
      action: "custom_request",
      cartItemId: null,
      escalated: false,
    };
  }

  // Handle comparison requests
  if (/(difference|compare|vs|versus|rather|instead of|like.*but)/.test(lowerMsg)) {
    const productNames = Array.isArray(buyerPrefs.lastShownProducts) ? (buyerPrefs.lastShownProducts as string[]) : [];
    const shownProducts = productNames.map((name) => products.find((p) => p.name === name)).filter(Boolean) as ProductRow[];
    if (shownProducts.length >= 2) {
      const p1 = shownProducts[0];
      const p2 = shownProducts[1];
      return {
        reply: `
${p1?.name}:
- ${p1?.description}
- Price: PKR ${p1?.basePricePkr.toLocaleString()}
- Lead time: ${p1?.leadTimeDays} day(s)

${p2?.name}:
- ${p2?.description}
- Price: PKR ${p2?.basePricePkr.toLocaleString()}
- Lead time: ${p2?.leadTimeDays} day(s)

Which one appeals more to you?`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
  }

  // Handle feedback and compliments
  if (/(great|love|amazing|excellent|best|delicious|awesome|perfect|thanks|thank you)/.test(lowerMsg) && buyerPrefs.favoriteProducts) {
    const favs = Array.isArray(buyerPrefs.favoriteProducts) ? (buyerPrefs.favoriteProducts as string[]) : [];
    if (favs.length > 0) {
      const product = products.find((p) => p.name === favs[0]);
      return {
        reply: `Thank you so much! We're glad you enjoyed it! Your favorite seems to be ${product?.name}. Want to order it again?`,
        action: null,
        cartItemId: null,
        escalated: false,
        memoryPatch: { lastSuggestedProduct: product?.name },
      };
    }
    return {
      reply: `Thank you for the kind words! What can I help you order today?`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  // Handle "same as last time" / repeat order requests
  if (buyerId && (/(same|last time|again|repeat|previous)/.test(lowerMsg) || lowerMsg === "yes" && currentDraft.productName)) {
    const [lastOrder] = await db
      .select()
      .from(ordersTable)
      .where(and(eq(ordersTable.buyerId, buyerId), eq(ordersTable.bakerId, bakerId)))
      .orderBy(desc(ordersTable.createdAt))
      .limit(1);
    
    if (lastOrder && lastOrder.items && Array.isArray(lastOrder.items) && lastOrder.items.length > 0) {
      const lastItem = (lastOrder.items as Array<{ productName?: string; sizeLabel?: string }>)[0];
      const lastProduct = products.find((p) => p.name === lastItem?.productName);
      if (lastProduct) {
        const nextDraft: DraftOrder = {
          productName: lastProduct.name,
          sizeLabel: lastItem?.sizeLabel ?? currentDraft.sizeLabel,
          area: currentDraft.area ?? (buyerPrefs.preferredArea as string | undefined),
          fulfillmentType: currentDraft.fulfillmentType ?? "delivery",
        };
        return buildOrderPrompt(baker, lastProduct, nextDraft);
      }
    }
  }

  // Handle delivery speed/timing questions
  if (/(fast|quickly|asap|urgent|today|same.?day|how long|how soon|when can|ready by)/.test(lowerMsg)) {
    const product = currentDraft.productName ? products.find((p) => p.name === currentDraft.productName) : null;
    const leadDays = product?.leadTimeDays ?? 2;
    if (leadDays > 1) {
      return {
        reply: `${product?.name ?? "Our items"} typically takes ${leadDays} day(s) to prepare. For urgent orders, please contact ${baker.businessName} directly to check availability.`,
        action: null,
        cartItemId: null,
        escalated: false,
      };
    }
    return {
      reply: `Good news! ${product?.name ?? "Most items"} can be ready ${leadDays === 0 ? "today" : "tomorrow"}. When do you need it?`,
      action: null,
      cartItemId: null,
      escalated: false,
    };
  }

  const ragChunks = await retrieveKnowledge(bakerId, message, 3, 0.1);
  const ragContext = formatRetrievedContext(ragChunks);
  const promptProducts = toPromptProducts(products);
  const slots = {
    lastItem: typeof buyerPrefs.lastItem === "string" ? buyerPrefs.lastItem : undefined,
    preferredArea: typeof buyerPrefs.preferredArea === "string" ? buyerPrefs.preferredArea : spokenArea ?? undefined,
    eggless: Boolean(buyerPrefs.eggless),
    allergies: Array.isArray(buyerPrefs.allergies) ? buyerPrefs.allergies.filter((item): item is string => typeof item === "string") : undefined,
    occasion: typeof buyerPrefs.occasion === "string" ? buyerPrefs.occasion : undefined,
  };
  const systemPrompt = buildMasterPrompt({
    baker: {
      businessName: baker.businessName,
      city: baker.city,
      tagline: baker.tagline,
      deliveryAreas: baker.deliveryAreas,
      codPolicy: paymentPolicy,
      shopPlaybook: agentConf.shopPlaybook,
    },
    products: promptProducts,
    retrievedContext: ragContext,
    slots,
    channel: options.channel ?? "web",
  });
  const llmReply = await callLlm([
    { role: "system", content: systemPrompt },
    ...toLlmTurns(options.recentTurns ?? [], message),
  ], 0.2);

  if (llmReply) {
    const needsHuman = answerNeedsHumanConfirmation(llmReply);
    return {
      reply: needsHuman
        ? `${llmReply}\n\nI have also sent this to the bakery's human inbox for confirmation.`
        : llmReply,
      action: needsHuman ? "escalate" : "llm_generative",
      cartItemId: null,
      escalated: needsHuman,
    };
  }

  const fallback = groundedFallbackReply({
    bakerName: baker.businessName,
    products: promptProducts,
    slots,
  });
  return {
    reply: fallback.reply,
    action: fallback.escalated ? "escalate" : "rag",
    cartItemId: null,
    escalated: fallback.escalated,
  };
}

export type ProcessChatInput = {
  bakerId: number;
  buyerId?: number | null;
  message: string;
  sessionId?: string;
  channel?: "web" | "whatsapp" | "instagram";
  buyerWhatsapp?: string;
  buyerExternalId?: string;
};

export type ProcessChatResult = AgentReply & { sessionId: string };

export async function processChatMessage(input: ProcessChatInput): Promise<ProcessChatResult> {
  const startedAt = Date.now();
  const { bakerId } = input;
  const message = input.message.trim().slice(0, 2000);
  if (!message) {
    throw new Error("Message is required");
  }
  let buyerId = input.buyerId ?? null;

  // Resolve a channel-scoped customer identity server-side. Instagram IDs are
  // prefixed so they cannot collide with WhatsApp phone numbers.
  const externalCustomerKey = input.buyerWhatsapp?.trim() ||
    (input.channel === "instagram" && input.buyerExternalId
      ? `instagram:${input.buyerExternalId.trim()}`
      : null);
  if (!buyerId && externalCustomerKey) {
    const [existingCustomer] = await db
      .select()
      .from(customersTable)
      .where(
        and(
          eq(customersTable.bakerId, bakerId),
          eq(customersTable.whatsappNumber, externalCustomerKey)
        )
      );

    if (existingCustomer) {
      buyerId = existingCustomer.id;
    } else {
      const [newCustomer] = await db
        .insert(customersTable)
        .values({
          name: input.channel === "instagram"
            ? `Instagram Guest (${externalCustomerKey.slice(-6)})`
            : `WhatsApp Guest (${externalCustomerKey.slice(-4)})`,
          whatsappNumber: externalCustomerKey,
          bakerId,
        })
        .returning();
      buyerId = newCustomer.id;
    }
  }

  const sid =
    input.sessionId?.trim().slice(0, 120) ??
    ((input.channel === "whatsapp" && input.buyerWhatsapp) ||
    (input.channel === "instagram" && input.buyerExternalId)
      ? `${input.channel === "instagram" ? "ig" : "wa"}-${bakerId}-${input.buyerExternalId ?? input.buyerWhatsapp}`
      : `session-${bakerId}-${buyerId ?? 0}-${Date.now()}`);

  let memory: typeof conversationMemoryTable.$inferSelect | null = null;
  let historyPreferences: Record<string, unknown> = {};
  if (buyerId) {
    const [existing] = await db
      .select()
      .from(conversationMemoryTable)
      .where(
        and(
          eq(conversationMemoryTable.bakerId, bakerId),
          eq(conversationMemoryTable.buyerId, buyerId),
        ),
      );
    memory = existing ?? null;

    const orderHistory = await db
      .select({
        totalPkr: ordersTable.totalPkr,
        buyerArea: ordersTable.buyerArea,
        status: ordersTable.status,
        createdAt: ordersTable.createdAt,
        items: ordersTable.items,
      })
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.bakerId, bakerId),
          eq(ordersTable.buyerId, buyerId),
        ),
      );
    historyPreferences = deriveCustomerInsights(orderHistory);
  }

  await db.insert(chatMessagesTable).values({
    bakerId,
    buyerId,
    sessionId: sid,
    role: "user",
    content: message,
  });

  const [bakerForMemory] = await db
    .select({ deliveryAreas: bakersTable.deliveryAreas })
    .from(bakersTable)
    .where(eq(bakersTable.id, bakerId))
    .limit(1);
  const catalogNames = await db
    .select({ name: productsTable.name })
    .from(productsTable)
    .where(eq(productsTable.bakerId, bakerId));
  // Replay the whole session (user + assistant turns, in order) instead of
  // folding user text alone. A bare reply to the bot's own question
  // ("Alisha", "Gulberg", "pickup") only means "name" / "area" / fulfilment
  // in light of what was just asked — extractPreferences' standalone phrasing
  // rules ("my name is X") can't see that, only applyFollowUpAnswer can. Web
  // chat has no buyerId (anonymous), so this replay is the only place that
  // state survives between turns; getting it wrong stalls checkout forever.
  const allTurns = await db
    .select({ role: chatMessagesTable.role, content: chatMessagesTable.content })
    .from(chatMessagesTable)
    .where(and(
      eq(chatMessagesTable.bakerId, bakerId),
      eq(chatMessagesTable.sessionId, sid),
    ))
    .orderBy(asc(chatMessagesTable.id))
    .limit(60);
  let replayedPrefs: Record<string, unknown> = { ...historyPreferences };
  let precedingAssistantText = "";
  for (const turn of allTurns) {
    if (turn.role === "user") {
      replayedPrefs = extractPreferences(
        turn.content,
        replayedPrefs,
        bakerForMemory?.deliveryAreas ?? [],
        catalogNames.map((row) => row.name),
      );
      Object.assign(replayedPrefs, applyFollowUpAnswer(turn.content, precedingAssistantText, replayedPrefs));
    } else if (turn.role === "assistant") {
      precedingAssistantText = turn.content;
    }
  }
  historyPreferences = replayedPrefs;
  historyPreferences.lastAssistantText = precedingAssistantText;

  const recentRows = await db
    .select({ role: chatMessagesTable.role, content: chatMessagesTable.content })
    .from(chatMessagesTable)
    .where(and(
      eq(chatMessagesTable.bakerId, bakerId),
      eq(chatMessagesTable.sessionId, sid),
    ))
    .orderBy(desc(chatMessagesTable.id))
    .limit(12);
  const recentTurns: ChatTurn[] = recentRows
    .slice()
    .reverse()
    .filter((row): row is { role: "user" | "assistant"; content: string } => row.role === "user" || row.role === "assistant")
    .map((row) => ({ role: row.role, content: row.content }));

  const [activeHandoff] = await db.select({ id: chatHandoffsTable.id })
    .from(chatHandoffsTable)
    .where(and(
      eq(chatHandoffsTable.bakerId, bakerId),
      eq(chatHandoffsTable.sessionId, sid),
      ne(chatHandoffsTable.status, "resolved"),
    ))
    .limit(1);

  // Once a human owns the conversation, do not let the bot compete with or
  // contradict that person. New buyer messages stay in the same inbox thread.
  const agentReply = activeHandoff
    ? {
        reply: "Your message has been added to the human support conversation. A bakery team member will reply here.",
        action: "awaiting_human",
        cartItemId: null,
        escalated: false,
      }
    : await generateAgentReply(
        bakerId,
        buyerId,
        message,
        memory,
        historyPreferences,
        { recentTurns, channel: input.channel ?? "web" },
      );

  const [bakerRow] = await db.select().from(bakersTable).where(eq(bakersTable.id, bakerId));
  const agentLanguage = normalizeAgentLanguage(
    (bakerRow?.agentConfig as { agentLanguage?: string } | null)?.agentLanguage,
  );
  if (agentReply.action !== "llm_generative" && agentReply.action !== "create_order") {
    agentReply.reply = applyAgentLanguage(agentReply.reply, agentLanguage, bakerRow?.businessName ?? "Bakery");
  }

  // Check for automated order commands in the reply
  const orderMatch = agentReply.reply.match(/\[CREATE_ORDER_START\]\s*([\s\S]*?)\s*\[CREATE_ORDER_END\]/);
  if (orderMatch) {
    try {
      const orderData = JSON.parse(orderMatch[1]);
      const products = await db.select().from(productsTable).where(eq(productsTable.bakerId, bakerId));

      const lineItems: any[] = [];
      let totalPkr = 0;

      for (const item of orderData.items || []) {
        const p = products.find(
          (product) => product.name.toLowerCase() === item.productName.toLowerCase()
        ) || products.find(
          (product) => product.name.toLowerCase().includes(item.productName.toLowerCase())
        );

        if (p) {
          const qty = parseInt(item.quantity, 10) || 1;
          // Price is always re-looked-up from the product's own size list — never
          // trust a price embedded in the agent's reply/command block directly.
          const sizes = (p.sizes as Array<{ label: string; pricePkr: number }> | null) ?? [];
          const matchedSize = typeof item.sizeLabel === "string"
            ? sizes.find((size) => size.label.toLowerCase() === item.sizeLabel.toLowerCase())
            : undefined;
          const price = matchedSize?.pricePkr ?? p.basePricePkr;
          lineItems.push({
            productId: p.id,
            productName: p.name,
            quantity: qty,
            unitPricePkr: price,
            sizeLabel: matchedSize?.label ?? "Standard",
          });
          totalPkr += price * qty;
        }
      }

      if (lineItems.length === 0) {
        agentReply.reply = agentReply.reply.replace(/\[CREATE_ORDER_START\][\s\S]*?\[CREATE_ORDER_END\]/, "").trim();
        agentReply.reply = `${agentReply.reply}\n\nI could not match that item to the menu. Please name a cake from the list so I can send it to the bakery.`.trim();
      } else {
        // Resolve delivery fee if fulfillment is delivery
        let deliveryFee = 0;
        if (orderData.fulfillmentType === "delivery" && orderData.buyerAddress) {
          const zones = normalizeDeliveryZones((bakerRow?.agentConfig as Record<string, unknown> | null)?.deliveryZones);
          const zone = findDeliveryZone(zones, orderData.buyerAddress);
          if (zone) {
            deliveryFee = zone.feePkr;
          }
        }
        totalPkr += deliveryFee;

        let customerName = orderData.buyerName || "Guest Buyer";
        let customerAddress = orderData.buyerAddress || "Delivery Address";
        let customerWhatsapp = normalizePakistanPhone(String(orderData.buyerWhatsapp ?? ""))
          || input.buyerWhatsapp
          || "";

        if (!customerWhatsapp) {
          agentReply.reply = agentReply.reply.replace(/\[CREATE_ORDER_START\][\s\S]*?\[CREATE_ORDER_END\]/, "").trim();
          agentReply.reply = `${agentReply.reply}\n\nI still need a WhatsApp number so ${bakerRow?.businessName ?? "the bakery"} can confirm this order.`.trim();
        } else {
        if (!buyerId && customerWhatsapp) {
          const [existingCustomer] = await db
            .select()
            .from(customersTable)
            .where(and(
              eq(customersTable.bakerId, bakerId),
              eq(customersTable.whatsappNumber, customerWhatsapp),
            ))
            .limit(1);
          if (existingCustomer) {
            buyerId = existingCustomer.id;
            if (existingCustomer.name) customerName = existingCustomer.name;
          } else {
            const [created] = await db
              .insert(customersTable)
              .values({
                name: customerName,
                whatsappNumber: customerWhatsapp,
                bakerId,
                preferredArea: orderData.buyerArea || null,
              })
              .returning();
            buyerId = created.id;
          }
        }

        if (buyerId) {
          const [cust] = await db.select().from(customersTable).where(eq(customersTable.id, buyerId)).limit(1);
          if (cust) {
            if (cust.name && customerName === "Guest Buyer") customerName = cust.name;
            if (cust.whatsappNumber && !customerWhatsapp) customerWhatsapp = cust.whatsappNumber;
          }
        }

        const [recentOrder] = await db
          .select({ id: ordersTable.id })
          .from(ordersTable)
          .where(and(
            eq(ordersTable.bakerId, bakerId),
            eq(ordersTable.buyerWhatsapp, customerWhatsapp),
            gte(ordersTable.createdAt, new Date(Date.now() - 3 * 60_000)),
          ))
          .orderBy(desc(ordersTable.id))
          .limit(1);

        if (recentOrder) {
          agentReply.reply = agentReply.reply.replace(/\[CREATE_ORDER_START\][\s\S]*?\[CREATE_ORDER_END\]/, "").trim();
          agentReply.reply = `${agentReply.reply}\n\nOrder #${recentOrder.id} is already with ${bakerRow?.businessName ?? "the bakery"}. They will confirm on WhatsApp.`.trim();
        } else {
        const [order] = await db.insert(ordersTable).values({
          bakerId,
          buyerId,
          buyerName: customerName,
          buyerWhatsapp: customerWhatsapp,
          buyerAddress: customerAddress,
          buyerArea: orderData.buyerArea || null,
          items: lineItems,
          totalPkr,
          deliveryDate: orderData.deliveryDate || null,
          fulfillmentType: orderData.fulfillmentType || "delivery",
          source: input.channel || "web",
          status: "new",
          paymentStatus: "pending",
          requireAdvance: Boolean(bakerRow?.requireAdvance),
        }).returning();

        // Log order activity
        await logOrderActivity({
          orderId: order.id,
          bakerId: order.bakerId,
          actor: { actorType: "system" },
          action: "status_change",
          fromStatus: null,
          toStatus: "new",
          metadata: { source: order.source },
        });

        // Notify baker
        await notify(
          bakerId,
          "new_order",
          "New Chat Order",
          `Order #${order.id} for PKR ${totalPkr.toLocaleString()} was placed by ${customerName} via ${input.channel || "chat"}.`,
          order.id,
          "order"
        );

        // Strip order commands block from output text
        agentReply.reply = agentReply.reply.replace(/\[CREATE_ORDER_START\][\s\S]*?\[CREATE_ORDER_END\]/, "").trim();
        
        // Append confirmation text
        const confirmMsg = `\n\nOrder #${order.id} is with ${bakerRow?.businessName ?? "the bakery"} now. They will confirm time and delivery on WhatsApp.`;
        agentReply.reply = agentReply.reply + confirmMsg;
        }
        }
      }
    } catch (err) {
      logger.error({ err }, "Failed to automatically parse and record chat order");
      agentReply.reply = agentReply.reply.replace(/\[CREATE_ORDER_START\][\s\S]*?\[CREATE_ORDER_END\]/, "").trim();
      agentReply.reply = `${agentReply.reply}\n\nI could not send that order yet. Please name the cake from the menu and say yes again.`.trim();
    }
  }

  await db.insert(chatMessagesTable).values({
    bakerId,
    buyerId,
    sessionId: sid,
    role: "assistant",
    content: agentReply.reply,
  });

  if (agentReply.escalated) {
    await db
      .insert(chatHandoffsTable)
      .values({
        bakerId,
        buyerId,
        sessionId: sid,
        status: "open",
        reason: message.slice(0, 500),
      })
      .onConflictDoUpdate({
        target: [chatHandoffsTable.bakerId, chatHandoffsTable.sessionId],
        set: {
          buyerId,
          status: "open",
          reason: message.slice(0, 500),
          resolvedAt: null,
          updatedAt: new Date(),
        },
      });
  }

  if (buyerId) {
    const extractedPrefs = extractPreferences(
      message,
      {
        ...((memory?.preferences ?? {}) as Record<string, unknown>),
        ...historyPreferences,
      },
    );
    const memoryPatch = agentReply.memoryPatch ?? {};
    const updatedPrefs: ConversationPreferences = {
      ...extractedPrefs,
      ...memoryPatch,
      draftOrder: {
        ...((extractedPrefs.draftOrder ?? {}) as Record<string, unknown>),
        ...((memoryPatch.draftOrder ?? {}) as Record<string, unknown>),
      } as DraftOrder,
    };
    const newCount = (memory?.messageCount ?? 0) + 2;
    const newSummary = buildMemorySummary({
      previousSummary: memory?.summary,
      preferences: updatedPrefs,
      escalated: agentReply.escalated,
    });
    if (memory) {
      await db
        .update(conversationMemoryTable)
        .set({
          preferences: updatedPrefs,
          messageCount: newCount,
          summary: newSummary,
          lastActiveAt: new Date(),
        })
        .where(eq(conversationMemoryTable.id, memory.id));
    } else {
      await db
        .insert(conversationMemoryTable)
        .values({
          bakerId,
          buyerId,
          preferences: updatedPrefs,
          messageCount: newCount,
          summary: newSummary,
          lastActiveAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [conversationMemoryTable.bakerId, conversationMemoryTable.buyerId],
          set: {
            preferences: updatedPrefs,
            messageCount: newCount,
            summary: newSummary,
            lastActiveAt: new Date(),
          },
        });
    }
  }

  if (agentReply.escalated) {
    await notify(
      bakerId,
      "chat_escalation",
      "Chat escalated",
      `A buyer flagged an issue: "${message.slice(0, 80)}"`,
      buyerId ?? undefined,
      `chat:${sid}`,
    );
  } else if (!memory || memory.messageCount === 0) {
    const channelLabel =
      input.channel === "whatsapp"
        ? "WhatsApp"
        : input.channel === "instagram"
          ? "Instagram"
          : "your shop";
    await notify(
      bakerId,
      "new_message",
      "New chat message",
      `New conversation started on ${channelLabel}`,
      buyerId ?? undefined,
      `chat:${sid}`,
    );
  }

  await sendN8nEvent(agentReply.escalated ? "chat.escalated" : "chat.received", {
    bakerId,
    buyerId,
    sessionId: sid,
    channel: input.channel ?? "web",
    message: message.slice(0, 2000),
    reply: agentReply.reply,
    escalated: agentReply.escalated,
  });

  // Optional free Hobby / self-hosted Langfuse — no-op without keys
  traceAgentTurn({
    bakerId,
    buyerId,
    sessionId: sid,
    channel: input.channel ?? "web",
    message,
    reply: agentReply.reply,
    action: agentReply.action,
    escalated: agentReply.escalated,
    latencyMs: Date.now() - startedAt,
  });

  return { ...agentReply, sessionId: sid };
}
