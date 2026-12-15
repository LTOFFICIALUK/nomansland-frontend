/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  async rewrites() { return [{ source: '/favicon.ico', destination: '/icon.svg' }]; },
};
export default nextConfig;
