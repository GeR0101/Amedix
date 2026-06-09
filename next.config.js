/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      '@prisma/client',
      'bcryptjs',
      'imapflow',
      'nodemailer',
      'openai',
    ],
  },
  images: {
    remotePatterns: [],
  },
}

module.exports = nextConfig
