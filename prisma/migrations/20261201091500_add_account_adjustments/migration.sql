-- CreateTable
CREATE TABLE IF NOT EXISTS "account_adjustments" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "account_id" TEXT NOT NULL,
    "external_ticket" VARCHAR(100) NOT NULL,
    "action_code" INTEGER NOT NULL,
    "type" VARCHAR(40) NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "symbol" VARCHAR(32),
    "comment" TEXT,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL,
    "sync_source" VARCHAR(20) NOT NULL DEFAULT 'CLOUD_WORKER',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "account_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "account_adjustments_account_id_external_ticket_key" ON "account_adjustments"("account_id", "external_ticket");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "account_adjustments_user_id_account_id_occurred_at_idx" ON "account_adjustments"("user_id", "account_id", "occurred_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "account_adjustments_user_id_occurred_at_idx" ON "account_adjustments"("user_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "account_adjustments" ADD CONSTRAINT "account_adjustments_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "trading_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_adjustments" ADD CONSTRAINT "account_adjustments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
