-- Reconcile live broker accounts synced via Cloud Sync that were previously
-- misclassified as DEMO before Mt5NativeRunner extracted native AccountRecord flags.
UPDATE "trading_accounts"
SET "account_type" = 'REAL', "updatedAt" = NOW()
WHERE "sync_source" IN ('CLOUD_WORKER', 'CLOUD_SYNC')
  AND UPPER(COALESCE("account_type", '')) = 'DEMO'
  AND "server" IS NOT NULL
  AND TRIM("server") <> ''
  AND LOWER("server") NOT LIKE ALL (ARRAY['%demo%', '%trial%', '%contest%', '%practice%', '%evaluation%', '%paper%'])
  AND LOWER(COALESCE("broker", '')) NOT LIKE ALL (ARRAY['%demo%', '%trial%', '%contest%', '%practice%', '%evaluation%', '%paper%']);
