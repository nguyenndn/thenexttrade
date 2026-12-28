/** @type {import('next').NextConfig} */
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})
const assetBaseUrl =
  process.env.R2_PUBLIC_URL ||
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  process.env.ASSET_PUBLIC_BASE_URL ||
  '';
let assetHostname = '';
try {
  if (assetBaseUrl) assetHostname = new URL(assetBaseUrl).hostname;
} catch (e) {}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
let supabaseHostname = '';
try {
  if (supabaseUrl) supabaseHostname = new URL(supabaseUrl).hostname;
} catch (e) {}

const customRemotePatterns = [
  supabaseHostname
    ? { protocol: 'https', hostname: supabaseHostname }
    : { protocol: 'https', hostname: '*.supabase.co' },
  { protocol: 'https', hostname: 'images.unsplash.com' },
  { protocol: 'https', hostname: '*.unsplash.com' },
  { protocol: 'https', hostname: 'flagcdn.com' },
  { protocol: 'https', hostname: '*.googleusercontent.com' },
  { protocol: 'https', hostname: '*.gravatar.com' },
  { protocol: 'https', hostname: 'cdn.jsdelivr.net', pathname: '/gh/lipis/flag-icons@7.2.3/**' },
  assetHostname
    ? { protocol: 'https', hostname: assetHostname }
    : { protocol: 'https', hostname: '*.r2.dev' },
  { protocol: 'https', hostname: 'thenexttrade.app' },
  { protocol: 'https', hostname: '*.thenexttrade.app' },
];

const nextConfig = {
  output: 'standalone',
  generateBuildId: async () => {
    return (
      process.env.SOURCE_COMMIT ||
      process.env.COOLIFY_GIT_COMMIT_SHA ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      process.env.GITHUB_SHA ||
      `build-${Date.now()}`
    );
  },
  serverExternalPackages: ['nodemailer'],
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.1.14', '127.0.0.1'],
  experimental: {
    appNavFailHandling: true,
    serverActions: {
      bodySizeLimit: '10mb',
    },
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      'date-fns',
      'lodash',
      'react-icons',
      'framer-motion',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@tiptap/react',
      '@tiptap/starter-kit'
    ],
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  // Exclude large static assets and media from serverless function bundles (Vercel 250MB limit)
  outputFileTracingExcludes: {
    '*': [
      './public/**',
      './content/**',
      './docs/**',
      './scripts/**',
      './node_modules/@swc/core-win32-x64-msvc/**',
      './node_modules/@swc/core-linux-x64-gnu/**',
      './node_modules/@esbuild/**',
      './node_modules/terser/**',
    ],
  },
  compiler: {
    removeConsole:
      process.env.NODE_ENV === 'production'
        ? { exclude: ['error', 'warn'] }
        : false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000, // 30 days
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: customRemotePatterns,
  },
  async headers() {
    // In dev mode: send HSTS max-age=0 to clear any cached HSTS from browser
    if (process.env.NODE_ENV !== 'production') {
      return [
        {
          source: '/:path*',
          headers: [
            {
              key: 'Strict-Transport-Security',
              value: 'max-age=0'
            }
          ]
        }
      ];
    }
    const isHttpsApp = (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://');

    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: isHttpsApp
              ? 'max-age=63072000; includeSubDomains; preload'
              : 'max-age=0'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()'
          }
        ]
      },
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow'
          },
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, private'
          }
        ]
      },

      {
        source: '/icons/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400'
          }
        ]
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400'
          }
        ]
      }
    ]
  },
  async redirects() {
    return [
      {
        source: '/articles',
        destination: '/knowledge',
        permanent: true,
      },
      {
        source: '/tools/risk-calculator',
        destination: '/tools/position-size-calculator',
        permanent: true,
      },
      {
        source: '/admin/ea/:path*',
        destination: '/admin/trading-systems/:path*',
        permanent: true,
      },
    ];
  },
}

module.exports = withBundleAnalyzer(nextConfig);
