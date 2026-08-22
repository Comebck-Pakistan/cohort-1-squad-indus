import { Router } from "express";
import { db, reviewsTable } from "@workspace/db";
import { CreateReviewBody } from "@workspace/api-zod";
import { rateLimit } from "../middlewares/rate-limiter.js";

const router = Router();

// POST /reviews — unauthenticated (any marketplace visitor can leave a
// review), so it's rate-limited to slow down rating-bomb / spam abuse.
router.post("/reviews", rateLimit(5, 15 * 60 * 1000), async (req, res): Promise<void> => {
  const parsed = CreateReviewBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (parsed.data.rating < 1 || parsed.data.rating > 5) {
    res.status(400).json({ error: "Rating must be between 1 and 5." });
    return;
  }
  const [review] = await db.insert(reviewsTable).values(parsed.data).returning();
  res.status(201).json(review);
});

export default router;
