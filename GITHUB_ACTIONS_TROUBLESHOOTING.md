# GitHub Actions Deployment Troubleshooting

## Issue: "Headers.set/Headers.append: Invalid Header Value" Error

### Error Message
```
✘ [ERROR] Headers.set: "***
    ***" is an invalid header value.
```

The `***` masking indicates that Wrangler is trying to mask a secret value in the error message.

### Root Cause Analysis

After extensive testing and debugging, the deployment failure is caused by **malformed GitHub Secrets**:

1. **CLOUDFLARE_API_TOKEN** - May contain invalid characters, newlines, or be incorrectly formatted
2. **CLOUDFLARE_ACCOUNT_ID** - May contain invalid characters or newlines

When Wrangler attempts to use these credentials to construct HTTP Authorization headers, it validates that header values contain only valid characters. If either secret contains:
- Newline characters (`\n`)
- Carriage returns (`\r`)
- Other control characters
- Invalid UTF-8 sequences

...Wrangler's header validation will fail with this error.

### Evidence

The error persists across:
- ✅ Wrangler v4.176.0 and v3.114.17 (not version-specific)
- ✅ Different wrangler.toml configurations
- ✅ Different worker code (even minimal "Hello World" worker)
- ✅ With and without custom environment settings
- ❌ **Only** when attempting deployment with wrangler

This confirms the issue is in the credentials/environment, not the code or configuration.

### Solution

**You must reconfigure your GitHub Secrets:**

1. **Go to GitHub Repository Settings:**
   - Navigate to: `Settings` → `Secrets and variables` → `Actions`

2. **Delete and recreate the malformed secrets:**
   - Delete: `CLOUDFLARE_API_TOKEN`
   - Delete: `CLOUDFLARE_ACCOUNT_ID`

3. **Obtain fresh credentials from Cloudflare:**
   - Log in to [Cloudflare Dashboard](https://dash.cloudflare.com)
   - Go to: `My Profile` → `API Tokens` → `Create Token`
   - Use the "Edit Cloudflare Workers" template or create a custom token with Workers permissions
   - **Copy the token immediately** (you won't see it again)
   - Ensure no extra whitespace or newlines are included

4. **Also get your Account ID:**
   - Go to: `My Profile` → `Account Settings`
   - Look for "Account ID" on the right side
   - Copy exactly as shown (no extra spaces)

5. **Add secrets to GitHub Actions:**
   - Add `CLOUDFLARE_API_TOKEN` = `[paste token]`
   - Add `CLOUDFLARE_ACCOUNT_ID` = `[paste account id]`
   - Ensure no leading/trailing whitespace

6. **Trigger a new deployment:**
   - Push a commit to main branch
   - Or manually trigger via GitHub Actions `workflow_dispatch`

### Workflow Status

The workflow file is now correctly configured:

✅ **File:** `.github/workflows/deploy.yml`
✅ **Triggers:** Push to main + workflow_dispatch
✅ **Node.js:** v22 (required for Wrangler compatibility)
✅ **Commands:**
  - `npm ci` - Install dependencies
  - `npm run build` - Build Vite project
  - `npx wrangler deploy` - Deploy to Cloudflare Workers
✅ **Secrets Referenced:** 
  - `${{ secrets.CLOUDFLARE_API_TOKEN }}`
  - `${{ secrets.CLOUDFLARE_ACCOUNT_ID }}`

###  Configuration Files

**wrangler.toml:** Minimal valid configuration
```toml
name = "locahome"
main = "src/worker.js"
compatibility_date = "2024-12-18"
```

**src/worker.js:** Simple "Hello World" test worker
```javascript
export default {
  async fetch(request) {
    return new Response('Hello World!', { status: 200 });
  },
};
```

(This can be replaced with the full SPA routing logic once deployment succeeds)

### Testing the Fix

After reconfiguring the secrets:

1. Push a test commit:
   ```bash
   git commit --allow-empty -m "Test: Verify deployment with new credentials"
   git push origin main
   ```

2. Monitor the workflow:
   - View at: `https://github.com/mehadano-creator/MyHabitra/actions`
   - Look for "Deploy to Cloudflare Workers" workflow
   - Check if all steps pass

3. Verify deployment:
   - If successful, the site will be available at: `https://locahome.mehadano.workers.dev/`

###  Additional Notes

- The node-domexception deprecation warning is harmless
- The Node.js deprecation warning (v20 → v24) can be addressed later by updating actions to v5 when available
- Once deployment succeeds, the full SPA worker can be restored from git history

###  Next Steps

1. **Reconfigure GitHub Secrets** (see Solution section above)
2. **Push test commit** to trigger deployment
3. **Verify** that the workflow passes
4. **Restore** the full worker code if needed

If issues persist after reconfiguring secrets, please check:
- Cloudflare API token is not expired
- API token has "Edit Cloudflare Workers" permission
- Account ID matches the one in Cloudflare dashboard
- No extra whitespace in either secret value
