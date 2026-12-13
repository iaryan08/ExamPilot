import type { NextConfig } from 'next';

const config: NextConfig = {
  // Dev mode prints server action arguments, which include passwords and API keys.
  logging: { serverFunctions: false },
};

export default config;
