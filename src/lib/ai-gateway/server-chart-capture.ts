import { chromium } from "@playwright/test";
import { z } from "zod";

export const ChartCaptureOptionsSchema = z.object({
    symbol: z
        .string()
        .trim()
        .regex(/^[A-Z0-9_.:/-]{1,25}$/, "Invalid chart symbol")
        .default("OANDA:XAUUSD"),
    interval: z
        .enum(["1", "3", "5", "15", "30", "60", "120", "240", "D", "W", "M"])
        .default("60"),
    theme: z.enum(["dark", "light"]).default("dark"),
    width: z.number().int().min(320).max(1920).default(1280),
    height: z.number().int().min(240).max(1200).default(800),
});

export interface ServerChartCaptureOptions {
    symbol?: string;
    interval?: string;
    theme?: "dark" | "light";
    width?: number;
    height?: number;
}

/**
 * Server-side auto snapshot of TradingView Chart using Playwright Chromium.
 * Renders the chart with strictly validated parameters and returns PNG buffer.
 */
export async function captureTradingViewChartServerSide(
    options: ServerChartCaptureOptions = {}
): Promise<Buffer> {
    const validated = ChartCaptureOptionsSchema.parse({
        symbol: options.symbol ?? "OANDA:XAUUSD",
        interval: options.interval ?? "60",
        theme: options.theme ?? "dark",
        width: options.width ?? 1280,
        height: options.height ?? 800,
    });

    const widgetConfigJson = JSON.stringify({
        autosize: true,
        symbol: validated.symbol,
        interval: validated.interval,
        timezone: "Asia/Ho_Chi_Minh",
        theme: validated.theme,
        style: "1",
        locale: "en",
        allow_symbol_change: false,
        hide_top_toolbar: false,
        hide_side_toolbar: false,
        hide_volume: true,
        hide_legend: true,
        calendar: false,
        container_id: "chart_container",
    }).replace(/</g, "\\u003c");

    let browser = null;

    try {
        browser = await chromium.launch({
            headless: true,
            args: ["--no-sandbox", "--disable-setuid-sandbox"],
        });

        const page = await browser.newPage({
            viewport: { width: validated.width, height: validated.height },
        });

        await page.route("**/*", (route) => {
            const url = route.request().url();
            if (url === "about:blank" || url.startsWith("data:")) {
                return route.continue();
            }
            try {
                const parsed = new URL(url);
                const host = parsed.hostname.toLowerCase();
                if (
                    parsed.protocol === "https:" &&
                    (host === "tradingview.com" ||
                        host.endsWith(".tradingview.com"))
                ) {
                    return route.continue();
                }
            } catch {
                /* block invalid URLs */
            }
            return route.abort();
        });

        const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            html, body, #chart_container {
              width: 100%;
              height: 100%;
              margin: 0;
              padding: 0;
              background-color: ${validated.theme === "dark" ? "#111318" : "#ffffff"};
              overflow: hidden;
            }
          </style>
        </head>
        <body>
          <div id="chart_container"></div>
          <script type="text/javascript" src="https://s3.tradingview.com/tv.js"></script>
          <script type="text/javascript">
            new TradingView.widget(${widgetConfigJson});
          </script>
        </body>
        </html>
        `;

        await page.setContent(htmlContent);

        // Wait for iframe rendering and candlestick charts to render stably
        await page.waitForTimeout(3000);

        const screenshotBuffer = await page.screenshot({ type: "png" });
        return screenshotBuffer;
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw error;
        }
        console.error("[ServerChartCapture Error]:", error);
        throw new Error(
            "Failed to auto-capture chart snapshot. Please try again or upload a screenshot."
        );
    } finally {
        if (browser) {
            await browser.close().catch(() => {});
        }
    }
}
