// Runs before `npm run build`. On Vercel it stops the build if vercel.json still has the placeholder,
// because the site would deploy fine but every /api call would fail.
import { readFileSync } from 'node:fs';

if (process.env.VERCEL) {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const dest = config.rewrites?.[0]?.destination ?? '';
  if (dest.includes('YOUR-RENDER-SERVICE') || !dest.startsWith('https://')) {
    console.error('\nvercel.json still points at the placeholder (or a non-HTTPS) API address.');
    console.error('Edit client/vercel.json: replace YOUR-RENDER-SERVICE with your Render service name,');
    console.error('commit, and redeploy. (See DEPLOYMENT.md, step 4.)\n');
    process.exit(1);
  }
}

