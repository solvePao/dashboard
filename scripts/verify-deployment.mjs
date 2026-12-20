const apiUrl = 'https://dashboard-api.solvepao.com';
const sites = ['https://homehub.solvepao.com', 'https://nest.solvepao.com'];

export class DeploymentVerifier {
  constructor({ allowEdgeBlock = false } = {}) {
    this.allowEdgeBlock = allowEdgeBlock;
    this.unverified = [];
  }

  async isExpectedEdgeBlock(response) {
    if (!this.allowEdgeBlock || response.status !== 403 || !response.headers.get('cf-ray')) return false;
    const body = await response.clone().text();
    return /\berror\s*(?:code\s*)?1020\b|sorry, you have been blocked/i.test(body);
  }

  async deferBlockedCheck(response, url) {
    if (!await this.isExpectedEdgeBlock(response)) return false;
    this.unverified.push(url);
    console.warn(`::warning::Cloudflare blocked the verification runner for ${url}. Live verification must run from an allowed location.`);
    return true;
  }

  async request(url, options = {}) {
    // Allow time for a newly attached domain's certificate and routing to activate.
    for (let attempt = 1; attempt <= 12; attempt++) {
      try {
        const response = await fetch(url, {
          ...options,
          headers: {
            'User-Agent': 'dashboard-deployment-verifier/1.0',
            ...options.headers,
          },
          signal: AbortSignal.timeout(15_000),
          redirect: 'error',
        });
        if (response.status < 500 || attempt === 12) return response;
      } catch (error) {
        if (attempt === 12) throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 5_000));
    }
  }

  require(condition, message) {
    if (!condition) throw new Error(message);
  }

  async verifyApi() {
    const auth = await this.request(`${apiUrl}/api/auth/me`);
    if (await this.deferBlockedCheck(auth, apiUrl)) return;
    this.require(auth.status === 401,
      `API authentication expected 401, got ${auth.status} ` +
      `(content-type: ${auth.headers.get('content-type') ?? 'unknown'}, ` +
      `Cloudflare ray: ${auth.headers.get('cf-ray') ?? 'unavailable'})`);
    for (const origin of [...sites, 'https://unrelated.example']) {
      const response = await this.request(`${apiUrl}/api/auth/google`, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type,authorization',
        },
      });
      const expected = sites.includes(origin) ? origin : null;
      this.require(response.status === 204, `CORS preflight failed for ${origin}`);
      this.require(response.headers.get('access-control-allow-origin') === expected,
        `Unexpected CORS allow-origin for ${origin}`);
    }
    console.log(`Verified API authentication and CORS: ${apiUrl}`);
  }

  async verifySites() {
    for (const site of sites) {
      for (const path of ['/', '/deployment-spa-check']) {
        const response = await this.request(`${site}${path}`);
        if (path === '/' && await this.deferBlockedCheck(response, site)) break;
        this.require(response.status === 200, `${site}${path} returned ${response.status}`);
        this.require(response.headers.get('content-type')?.includes('text/html'),
          `${site}${path} did not serve HTML`);
        this.require((await response.text()).includes('id="app"'), `${site}${path} is missing the Vue app`);
      }
      if (!this.unverified.includes(site)) console.log(`Verified HTTPS and SPA routing: ${site}`);
    }
  }
}

if (import.meta.main) {
  const verifier = new DeploymentVerifier({ allowEdgeBlock: process.argv.includes('--allow-edge-block') });
  await verifier.verifyApi();
  if (!process.argv.includes('--api-only')) await verifier.verifySites();
  if (verifier.unverified.length) {
    console.warn(`::warning::Live checks deferred for ${verifier.unverified.join(', ')}. Run verification from an allowed location.`);
  }
}
