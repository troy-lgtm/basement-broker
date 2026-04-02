/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    serverComponentsExternalPackages: ['better-sqlite3', 'pdfkit'],
    instrumentationHook: true,
  },
};

module.exports = nextConfig;
