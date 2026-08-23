/**
 * Ensures demo bakers exist, then adds customers, orders, and reviews
 * without wiping existing data. Safe to run on production.
 *
 * Usage: DATABASE_URL=... pnpm --filter @workspace/api-server run seed:enrich
 */
import { db } from "@workspace/db";
import {
  bakersTable,
  inventoryItemsTable,
  ordersTable,
  productsTable,
} from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { seedBakerDemoData, syncBakerStats } from "./lib/seed-baker-demo.js";
import { seedFullFeaturePack } from "./lib/seed-feature-packs.js";
import { reindexBakerKnowledge } from "./lib/rag/indexer.js";
import { hashPassword } from "./lib/auth.js";
import { DEMO_BAKER_PROFILES, DEMO_PASSWORDS, DEMO_SLUGS, type DemoSlug } from "./lib/demo-bakers.js";
import path from "node:path";

async function ensureDemoBaker(slug: DemoSlug) {
  const [existing] = await db.select().from(bakersTable).where(eq(bakersTable.slug, slug)).limit(1);
  if (existing) return existing;

  const profile = DEMO_BAKER_PROFILES[slug];
  const [created] = await db
    .insert(bakersTable)
    .values({
      businessName: profile.businessName,
      ownerName: profile.ownerName,
      tagline: profile.tagline,
      bio: profile.bio,
      city: profile.city,
      area: profile.area,
      whatsappNumber: profile.whatsappNumber,
      email: profile.email,
      passwordHash: hashPassword(DEMO_PASSWORDS[slug]),
      deliveryAreas: profile.deliveryAreas,
      agentActive: profile.agentActive,
      whatsappAgentEnabled: profile.whatsappAgentEnabled,
      instagramAgentEnabled: profile.instagramAgentEnabled,
      subscriptionPlan: profile.subscriptionPlan,
      trialEndsAt: profile.trialDays ? new Date(Date.now() + profile.trialDays * 86_400_000) : null,
      photoUrl: profile.photoUrl,
      slug,
      agentConfig: { customGreeting: profile.greeting },
    })
    .returning();
  console.log(`Created demo baker ${created.businessName} (${slug})`);
  return created;
}

export async function enrichPitchData(): Promise<void> {
  for (const slug of DEMO_SLUGS) {
    const baker = await ensureDemoBaker(slug);
    const profile = DEMO_BAKER_PROFILES[slug];

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(ordersTable)
      .where(eq(ordersTable.bakerId, baker.id));

    if (count < 8) {
      const products = await db
        .select({ id: productsTable.id, name: productsTable.name, basePricePkr: productsTable.basePricePkr })
        .from(productsTable)
        .where(eq(productsTable.bakerId, baker.id))
        .limit(2);

      if (products.length === 0) {
        console.log(`Skip ${baker.businessName}: no products`);
        continue;
      }

      console.log(`Enriching ${baker.businessName} (${count} orders -> adding demo pack)`);
      await seedBakerDemoData({
        id: baker.id,
        businessName: baker.businessName,
        ownerName: baker.ownerName,
        city: baker.city,
        areas: profile.deliveryAreas,
        products,
        phoneBase: profile.phoneBase,
      });
    } else {
      console.log(`${baker.businessName}: already has ${count} orders`);
    }

    const [{ invCount }] = await db
      .select({ invCount: sql<number>`count(*)::int` })
      .from(inventoryItemsTable)
      .where(eq(inventoryItemsTable.bakerId, baker.id));

    if (invCount === 0) {
      console.log(`  Adding feature pack (Khata, notifications, chats...) for ${baker.businessName}`);
      await seedFullFeaturePack({
        id: baker.id,
        businessName: baker.businessName,
        ownerName: baker.ownerName,
        phoneBase: profile.phoneBase,
        includeWhatsAppChats: profile.channels.wa,
        includeInstagramChats: profile.channels.ig,
      });
    } else {
      console.log(`  Feature pack already present (${invCount} inventory rows)`);
    }

    const indexed = await reindexBakerKnowledge(baker.id);
    console.log(`  RAG: ${indexed.chunks} chunks`);
    await syncBakerStats(baker.id);
  }

  console.log("Pitch enrich complete.");
}

const entrypoint = process.argv[1] ? path.basename(process.argv[1]).toLowerCase() : "";
const isDirectRun = ["seed-enrich.ts", "seed-enrich.js", "seed-enrich.mjs"].includes(entrypoint);

if (isDirectRun) {
  enrichPitchData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Pitch enrich failed:", err);
      process.exit(1);
    });
}
