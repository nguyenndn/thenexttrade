import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import {
    getActivePublicTradingSystems,
    isPublicTradingSystemActive,
} from "./public-systems.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        eAProduct: {
            findMany: vi.fn(),
        },
    },
}));

describe("public-systems.server", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("filters out systems marked isActive: false across DB slug aliases", async () => {
        vi.mocked(prisma.eAProduct.findMany).mockResolvedValue([
            { slug: "gsn-trade-manager", isActive: true },
            { slug: "goldscalperninja-ea", isActive: false },
            { slug: "gsn-shadown-matrix", isActive: true },
            { slug: "gsn-snr-system", isActive: false },
        ] as never);

        const active = await getActivePublicTradingSystems();
        expect(active.map((sys) => sys.slug)).toEqual([
            "trade-manager",
            "shadow-matrix",
        ]);
    });

    it("returns an empty array when all DB systems are toggled OFF", async () => {
        vi.mocked(prisma.eAProduct.findMany).mockResolvedValue([
            { slug: "gsn-trade-manager", isActive: false },
            { slug: "goldscalperninja-ea", isActive: false },
            { slug: "gsn-shadown-matrix", isActive: false },
            { slug: "gsn-snr-system", isActive: false },
        ] as never);

        const active = await getActivePublicTradingSystems();
        expect(active).toEqual([]);
    });

    it("returns false from isPublicTradingSystemActive for inactive products and true for active products", async () => {
        vi.mocked(prisma.eAProduct.findMany).mockResolvedValueOnce([
            { isActive: false },
        ] as never);
        expect(await isPublicTradingSystemActive("snr-system")).toBe(false);

        vi.mocked(prisma.eAProduct.findMany).mockResolvedValueOnce([
            { isActive: true },
        ] as never);
        expect(await isPublicTradingSystemActive("trade-manager")).toBe(true);

        vi.mocked(prisma.eAProduct.findMany).mockResolvedValueOnce([] as never);
        expect(await isPublicTradingSystemActive("unknown-ea")).toBe(false);
    });
});
