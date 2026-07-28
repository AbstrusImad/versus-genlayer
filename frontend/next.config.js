/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  basePath: '/versus-genlayer',
  trailingSlash: true,
}
module.exports = nextConfig
