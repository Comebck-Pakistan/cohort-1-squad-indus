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
import path from "node:path";

const DEMO_PASSWORDS: Record<string, string> = {
  "sana-sweet-studio": "SanaSweet2026!",
  "fatima-cakery": "FatimaCake2026!",
  "amna-bakes": "AmnaBakes2026!",
};

const DEMO_SLUGS = ["sana-sweet-studio", "fatima-cakery", "amna-bakes"] as const;

const PHONE_BASE: Record<string, string> = {
  "sana-sweet-studio": "+92300123",
  "fatima-cakery": "+92321876",
  "amna-bakes": "+92311555",
};

const AREAS: Record<string, string[]> = {
  "sana-sweet-studio": ["Gulberg", "Model Town", "DHA Phase 1", "Johar Town"],
  "fatima-cakery": ["Clifton", "Defence", "Bahadurabad", "Gulshan-e-Iqbal"],
  "amna-bakes": ["F-7", "F-8", "G-9", "Blue Area"],
};

const CHANNELS: Record<string, { wa: boolean; ig: boolean }> = {
  "sana-sweet-studio": { wa: true, ig: true },
  "fatima-cakery": { wa: true, ig: false },
  "amna-bakes": { wa: false, ig: false },
};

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

      console.log(`Enriching ${baker.businessName} (${count} orders â†’ adding demo pack)`);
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
      console.log(`  Adding feature pack (Khata, notifications, chatsâ€¦) for ${baker.businessName}`);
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
