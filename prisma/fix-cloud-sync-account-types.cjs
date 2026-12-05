const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

for (const envFile of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), envFile);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
        if (!m || process.env[m[1]] !== undefined) continue;
        let val = m[2].trim();
        if (
            (val.startsWith('"') && val.endsWith('"')) ||
            (val.startsWith("'") && val.endsWith("'"))
        ) {
            val = val.slice(1, -1);
        }
        process.env[m[1]] = val;
    }
}

const NON_LIVE_MARKERS = [
    "demo",
    "trial",
    "contest",
    "practice",
    "evaluation",
    "paper",
];

function isNonLiveText(val) {
    const lower = String(val || "").toLowerCase();
    return NON_LIVE_MARKERS.some((marker) => lower.includes(marker));
}

async function main() {
    const dryRun = process.argv.includes("--dry-run");
    const prisma = new PrismaClient();
    try {
        const candidates = await prisma.tradingAccount.findMany({
            where: {
                syncSource: { in: ["CLOUD_WORKER", "CLOUD_SYNC"] },
                accountType: "DEMO",
                server: { not: null },
            },
            select: {
                id: true,
                accountNumber: true,
                broker: true,
                server: true,
                accountType: true,
                syncSource: true,
            },
        });

        const toFix = candidates.filter(
            (acc) =>
                acc.server &&
                acc.server.trim().length > 0 &&
                !isNonLiveText(acc.server) &&
                !isNonLiveText(acc.broker)
        );

        console.log(
            `Found ${candidates.length} CLOUD_WORKER/CLOUD_SYNC DEMO account(s); ${toFix.length} misclassified non-demo server(s).`
        );
        for (const acc of toFix) {
            console.log(
                ` - ${acc.id} (#${acc.accountNumber}) | ${acc.broker || "?"} | ${acc.server}`
            );
        }

        if (dryRun || toFix.length === 0) {
            console.log(dryRun ? "Dry-run complete (no rows modified)." : "No rows needed updating.");
            return;
        }

        const updated = await prisma.tradingAccount.updateMany({
            where: {
                id: { in: toFix.map((acc) => acc.id) },
            },
            data: {
                accountType: "REAL",
            },
        });

        console.log(`Updated ${updated.count} trading_accounts row(s) to REAL.`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error("Failed fixing cloud-sync account types:", err);
    process.exit(1);
});
