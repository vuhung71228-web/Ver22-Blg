/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  distDir: process.env.NODE_ENV === 'production' ? '.next' : '.next-dev',
  allowedDevOrigins: ['ais-dev-*.run.app', '*.run.app', 'localhost', '127.0.0.1'],
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true,
  },
  // Performance: compress responses
  compress: true,
  // Reduce bundle size: remove source maps in production
  productionBrowserSourceMaps: false,
  outputFileTracingExcludes: {
    '*': [
      './.next-dev/**/*',
      './.playwright-cli/**/*',
      './public/**/*',
      './src/assets/**/*',
      './supabase/**/*',
      './**/*.test.ts',
    ],
  },
  // Experimental perf: package import optimization + memory cap for 4GB container
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-tabs'],
    webpackMemoryOptimizations: true,
    webpackBuildWorker: true,
    staticGenerationMaxConcurrency: 2,
    staticGenerationMinPagesPerWorker: 100,
  },
}

nextConfig.webpack = (config, { isServer }) => {
  if (!isServer) config.output.globalObject = 'self'
  config.watchOptions = {
    ...config.watchOptions,
    ignored: /node_modules|\.next|\.next-dev|\.playwright-cli/,
  }
  return config
}
export default nextConfig
