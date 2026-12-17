-- Rate-limit counters for rate-limiter-flexible's RateLimiterPostgres (X-08: no Redis).
-- The column layout is the library's own; the API passes tableCreated: true so it never
-- runs DDL at runtime. UNLOGGED: no WAL, not replicated, emptied after a crash. Losing
-- counters only resets limits early, which is acceptable for this data.
-- Not part of the Drizzle schema: application code never queries it.
CREATE UNLOGGED TABLE "rate_limits" (
	"key" varchar(255) PRIMARY KEY,
	"points" integer NOT NULL DEFAULT 0,
	"expire" bigint
);
--> statement-breakpoint
-- The limiter deletes expired rows periodically (clearExpiredByTimeout).
CREATE INDEX "rate_limits_expire_idx" ON "rate_limits" ("expire");
