/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Alte Pfade bleiben erreichbar (Lesezeichen, Links), zeigen aber auf die einzige Seite je Funktion.
  async redirects() {
    return [
      { source: '/squad', destination: '/teammanagement', permanent: false },
      { source: '/tactics', destination: '/teammanagement/tactics', permanent: false },
      { source: '/material', destination: '/organisation/material', permanent: false },
    ];
  },
};

module.exports = nextConfig;
