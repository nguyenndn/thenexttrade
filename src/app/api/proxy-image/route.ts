import { NextResponse } from "next/server";

const MAX_PROXY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_CONTENT_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
]);

function getAllowedAppOrigins(requestUrl: string): Set<string> {
    const origins = new Set<string>();
    const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (configured) {
        try {
            origins.add(new URL(configured).origin);
        } catch {
            // ignore invalid configured URL
        }
    }
    if (origins.size === 0) {
        origins.add("https://thenexttrade.app");
    }
    if (process.env.VERCEL_URL) {
        origins.add(`https://${process.env.VERCEL_URL.trim()}`);
    }
    if (process.env.NODE_ENV !== "production") {
        try {
            origins.add(new URL(requestUrl).origin);
        } catch {
            // ignore
        }
    }
    return origins;
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get("url");

    if (!url) {
        return new NextResponse("Missing url parameter", { status: 400 });
    }

    let parsedUrl: URL;
    try {
        parsedUrl = new URL(url);
    } catch {
        return new NextResponse("Invalid URL", { status: 400 });
    }

    if (
        parsedUrl.protocol !== "https:" ||
        parsedUrl.hostname !== "s3.tradingview.com" ||
        !url.startsWith("https://s3.tradingview.com/")
    ) {
        return new NextResponse(
            "Forbidden - Only TradingView snapshot URLs are permitted",
            { status: 403 }
        );
    }

    try {
        const response = await fetch(url, {
            redirect: "error",
            signal: AbortSignal.timeout(8_000),
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "image/png,image/jpeg,image/webp",
            },
        });

        if (!response.ok) {
            console.error(`Status ${response.status} fetching ${url}`);
            return new NextResponse("Failed to fetch image", {
                status: response.status,
            });
        }

        const contentLength = Number(response.headers.get("content-length") || "0");
        if (Number.isFinite(contentLength) && contentLength > MAX_PROXY_IMAGE_BYTES) {
            return new NextResponse("Payload too large (max 5MB)", {
                status: 413,
            });
        }

        const rawContentType = response.headers.get("content-type") || "";
        const mimeType = rawContentType.split(";")[0].trim().toLowerCase();

        if (!ALLOWED_CONTENT_TYPES.has(mimeType)) {
            return new NextResponse(
                "Forbidden - Unsupported or prohibited image content type",
                { status: 415 }
            );
        }

        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_PROXY_IMAGE_BYTES) {
            return new NextResponse("Payload too large (max 5MB)", {
                status: 413,
            });
        }

        const headers = new Headers();
        headers.set("Content-Type", mimeType);
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("Content-Security-Policy", "default-src 'none'");
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
        const allowedOrigins = getAllowedAppOrigins(request.url);
        const requestOrigin = request.headers.get("origin");
        if (requestOrigin && allowedOrigins.has(requestOrigin)) {
            headers.set("Access-Control-Allow-Origin", requestOrigin);
        }
        headers.set("Vary", "Origin");

        return new NextResponse(arrayBuffer, {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error("Proxy image error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
