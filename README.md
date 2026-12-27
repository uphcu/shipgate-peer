# ShipGate Desk

**Companion Open Agentic Website** demonstrating true **cross-origin, consent-gated multi-agent interoperability** with **[LeastPriv Desk](https://uphcu.github.io/leastpriv-desk/)**.

- **Live URL (Cloudflare Workers Static Assets):** https://shipgate-peer.a45687974.workers.dev/
- **Network URL:** `https://shipgate-peer.a45687974.workers.dev/shipgate_desk`

## What It Does
- Evaluates local release readiness gates (`CI`, `rollback`, `backup`, and `peerAuditCleared`) for 3 realistic production release candidates (`payments-api-v2.4`, `oci-analytics-node`, `hardened-edge-proxy`).
- Enforces an irreversible **GO / HOLD / NO-GO** sign-off policy (`record_release_decision`) with explicit browser confirmation, `expectedVersion` staleness guard, and SHA-256 signed records.
- Blocks `GO` whenever critical blockers remain (such as unverified peer audit clearance, risk score > 25, or CRITICAL findings > 0).
- Exposes a stateless read-only `get_gate_catalog` rubric to peer callers via `bridge/bridge-actions.js` (`callerOrigins: ["*"]`).

## Linked Site (Cross-Origin Peer Integration)
- **Partner network URL:** `https://uphcu.github.io/leastpriv-desk/leastpriv_desk`
- **Partner web page:** https://uphcu.github.io/leastpriv-desk/
- **Consent card:** Before fetching LeastPriv Desk's manifest, network, or action bridge, the browser pauses and displays a consent card naming **LeastPriv Desk**, its host (`uphcu.github.io`), and the first 140 characters of the request. Selecting **Always allow** skips the card for `uphcu.github.io` until the page is reloaded.
- **Request contents:** Short sanitized config summaries (< 140 chars) with no personal data, emails, API keys, or approver names. The assistant is instructed never to include sensitive values, though the runtime does not filter the request, so always review the consent card before clicking Allow.
- **Execution & cost:** LeastPriv Desk's network runs inside the visitor's browser on the visitor's LLM key, using only the stateless read-only actions shared by its bridge (`audit_snippet`, `lookup_rule`). A peer call costs more than the card's request-only token estimate.
- **Hosting requirement:** Deploy this companion site on a **different origin** from `uphcu.github.io` (for example Cloudflare Pages `https://shipgate-peer.pages.dev/` or Netlify) so browsers enforce real cross-origin CORS and display the consent card.

## Run Locally (Cross-Origin Check)
From `/home/ubuntu/things/20261223_open_agentic_web/`:

```bash
node ref-agentic-web/skills/agentify-website/scripts/serve_site.mjs shipgate-peer --port 8081 --open-as localhost
```

Open `http://localhost:8081/`. *(Using `localhost` keeps it cross-origin relative to `127.0.0.1` local checks.)* When finished testing with an API key, select **Delete setup** under **Advanced settings (optional)** and close the tab.

## Verify
```bash
node ref-agentic-web/skills/agentify-website/scripts/build_network.mjs \
  shipgate-peer/shipgate_desk.hocon \
  --manifest shipgate-peer/agent-manifest.json --check

node --test "shipgate-peer/tests/*.test.mjs"

node ref-agentic-web/conformance/check_site.mjs http://localhost:8081/ --local-site
```

## Static Hosting Headers
`_headers` sets `Access-Control-Allow-Origin: *` on `agent-manifest.json`, `shipgate_desk.network.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, and `.well-known/nsdeploy-agent.json`, plus the strict CSP on `runtime/sandbox-worker.js`.
