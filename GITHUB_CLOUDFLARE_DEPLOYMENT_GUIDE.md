# GitHub to Cloudflare Workers Deployment Configuration

## Overview
Automatic deployment from GitHub main branch to Cloudflare Workers is now configured via GitHub Actions. The workflow will automatically run when you push to the main branch.

## Prerequisites
You need two Cloudflare secrets to authenticate deployments:
1. **CLOUDFLARE_API_TOKEN** - Your Cloudflare API token with Workers permissions
2. **CLOUDFLARE_ACCOUNT_ID** - Your Cloudflare account ID

## Step-by-Step Configuration

### 1. Get Your Cloudflare Account ID
- Go to: https://dash.cloudflare.com/
- In the bottom left, copy your **Account ID**
- It looks like: `1234567890abcdef1234567890abcdef`

### 2. Create a Cloudflare API Token
- Go to: https://dash.cloudflare.com/profile/api-tokens
- Click **Create Token**
- Use template: **Edit Cloudflare Workers**
- This creates a token with Worker deployment permissions
- Copy the token (it starts with `v1.0-`)

### 3. Add GitHub Secrets
- Go to your GitHub repository: https://github.com/mehadano-creator/MyHabitra
- Navigate to **Settings** → **Secrets and variables** → **Actions**
- Click **New repository secret**

**Add two secrets:**

**Secret 1: CLOUDFLARE_ACCOUNT_ID**
- Name: `CLOUDFLARE_ACCOUNT_ID`
- Value: (paste your Cloudflare Account ID)
- Click **Add secret**

**Secret 2: CLOUDFLARE_API_TOKEN**
- Name: `CLOUDFLARE_API_TOKEN`
- Value: (paste your Cloudflare API token)
- Click **Add secret**

### 4. Trigger Deployment
After adding the secrets, any push to the main branch will automatically:
1. Checkout code
2. Install dependencies
3. Run `npm run build`
4. Run `npx wrangler deploy` to deploy to Cloudflare Workers
5. Verify the Google verification meta tag is present

**To manually trigger a deployment:**
- Go to **Actions** tab in GitHub
- Click **Deploy to Cloudflare Workers**
- Click **Run workflow**

### 5. Verify Deployment
After deployment completes, check that the Google verification meta tag is live:

```bash
curl -s https://locahome.mehadano.workers.dev/ | grep "google-site-verification"
```

Expected output:
```html
<meta name="google-site-verification" content="ZZnyif89H8o70C4Vcr377NSrGFoKLmbmvRne6wCiYf8" />
```

## Files Changed
- `.github/workflows/deploy.yml` - GitHub Actions workflow configuration
- `src/worker.js` - Cloudflare Worker entry point (serves dist/ as SPA)
- `wrangler.toml` - Updated for Cloudflare Workers (not Pages)

## Workflow Details
The GitHub Actions workflow (`.github/workflows/deploy.yml`):
- **Trigger:** Pushes to main branch OR manual dispatch
- **Build:** Runs `npm run build` to generate dist/
- **Deploy:** Runs `npx wrangler deploy` with Cloudflare credentials
- **Verify:** Checks production URL for Google verification meta tag

## Troubleshooting

If deployment fails:
1. Check **Actions** tab in GitHub for error logs
2. Verify CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID secrets are set correctly
3. Ensure the token has "Edit Cloudflare Workers" permissions
4. Check that your Cloudflare account owns the locahome.mehadano.workers.dev domain

## Security Notes
- API tokens are stored securely as GitHub secrets
- Tokens are never logged or exposed in workflow output
- Tokens are only used by GitHub Actions for deployment
- Each workflow run uses fresh credentials authentication

## Next Steps
1. Add the two Cloudflare secrets to your GitHub repository
2. Push a change to main branch (or manually trigger the workflow)
3. Monitor the Actions tab for deployment progress
4. Verify the live production URL has the Google verification meta tag
