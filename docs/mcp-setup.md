# Connect TU Class Check to ChatGPT or Codex

TU Class Check serves a Streamable HTTP MCP endpoint at `/api/mcp`. A verified student can give an AI client read access to their own synced plan and degree progress, and grant separate permission to edit the plan. The tools use the app's existing catalog, conflict checker, and Study Report rules. A plan saved only in the browser is unavailable to the connection.

| Try asking | What TU Class Check provides |
| --- | --- |
| “Tell me about TU100 in 2569/2 at Rangsit.” | Published section details, credit values, known class and exam times, and registration notes. |
| “What should I register for next based on my timetable?” | A shortlist from named unmet curriculum requirements for the requested academic term, with checks against saved times in the selected planner slot. |
| “How many credits do I still need? I can add 6 this term.” | Degree credits and requirement gaps from Study Report, plus individual course options within the stated budget. Suggestions are not a combined schedule. |
| “Add TU100 section 01 from 2569/1 at Rangsit to year 1, term 1.” | Saves the exact catalog section and reports known conflicts. |
| “Switch TU100 to section 02 in my year 1, term 1 plan.” | Changes one saved section. You can also ask to move a course to a different slot. |
| “Remove TU100 from year 1, term 1.” | Removes that entry from the synced plan. |

The assistant asks for an academic year and semester when needed. The saved planner slot is a study year and term, which can contain sections copied from different academic years. Conflict checks are limited to comparable, known times. Curriculum progress and suggestions follow Study Report's Rangsit Campus coverage; course lookup and timetable reads also work for the other campuses. A degree credit gap, a semester credit ceiling, and a section's registration quota are different. The tools do not determine live seats, official credit limits, prerequisite eligibility, or registration approval.

## Enable on a test deployment first

1. Use an Appwrite Cloud test project with a verified test account, synced plan, and selected curriculum. The browser and server Appwrite project IDs must match. Keep the browser Appwrite endpoint on the existing same-site custom domain if needed for session cookies. For shared rate limits and schedule reads, complete the existing [security setup](security.md) for that environment.
2. In **Appwrite Console → Auth → OAuth2 server**, enable the [OAuth2 server](https://appwrite.io/docs/products/auth/oauth-server/quick-start). Set its **Authorization URL** to `https://YOUR-SITE/connect/ai`, add the custom scopes `tucc.schedule.read` and `tucc.schedule.write`, and require PKCE for confidential clients if using one. Do not add write access to the project's default scopes. If the project already hosts an OAuth consent page, coordinate that change first: this consent page only handles TU Class Check's MCP resource.
3. From the project's discovery document, copy its exact `issuer` value. It may use the regional Appwrite host even if the browser SDK uses a custom domain. Create a separate server-only API key with the `oauth2.introspect` scope. The existing runtime key still needs the app's usual schedule permissions and `users.read` to verify accounts.
4. Add the following environment values on the test deployment. The endpoint and consent route remain unavailable until all three are set. Use the exact public URL that clients will add, with no trailing slash. The browser-facing consent page may use a separate protected hostname that testers can open.

   ```dotenv
   TUCC_MCP_URL=https://YOUR-SITE/api/mcp
   TUCC_MCP_ISSUER=https://sgp.cloud.appwrite.io/v1/oauth2/YOUR-PROJECT-ID
   TUCC_MCP_INTROSPECTION_KEY=
   ```

5. Deploy to the intended environment. Check that an unauthenticated POST to `/api/mcp` returns `401` with the protected resource metadata URL and that the metadata lists the expected issuer and exact resource URL. ChatGPT web needs a reachable HTTPS server or a [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/custom-mcp-server). A deployment login page in front of the endpoint or metadata will prevent discovery.

For the Vercel `dev` branch, `tuclasscheck-mcp-dev.vercel.app` is reserved for MCP. The app rejects other routes on that hostname, including account and catalog APIs. Keep the normal preview behind Vercel Authentication and point Appwrite's Authorization URL at its `/connect/ai` page. Scope all three MCP variables to Preview → `dev`. The same configuration also publishes the editing resource at `https://tuclasscheck-mcp-dev.vercel.app/api/mcp/edit`. It requires `tucc.schedule.write` even when listing tools, and tokens issued to `/api/mcp` cannot be used there.

## Connect a client

- **ChatGPT web:** Open [ChatGPT Plugins](https://chatgpt.com/plugins), select **+ → Add custom MCP server**, and choose **OAuth**. For editing in dev, use `https://tuclasscheck-mcp-dev.vercel.app/api/mcp/edit` and a distinct name such as **TU Class Check Dev Web** so ChatGPT starts a new authorization. Choose dynamic client registration if offered. The TU Class Check consent should say **Read and edit access**. Install the resulting plugin, start a new Chat or Work conversation, and select it with `@`. A plugin that bundles an MCP server for Codex can require desktop even if its server is remote. Use the connection registered in ChatGPT Plugins for cloud chats. [OpenAI's custom MCP guide](https://developers.openai.com/api/docs/guides/custom-mcp-server) · [ChatGPT MCP documentation](https://learn.chatgpt.com/docs/extend/mcp)
- **ChatGPT mobile:** Set up the connection on the web first. On iOS or Android, use the same ChatGPT account and workspace, start a new Chat or Work conversation, and select the installed plugin with `@`. If the plugin or its edit tools aren’t available, use ChatGPT on the web. Custom connections and write tools are subject to ChatGPT plan and workspace settings. [ChatGPT plugin availability](https://learn.chatgpt.com/docs/plugins)
- **Codex:** In Settings → MCP servers, add the deployed URL as **Streamable HTTP**, then authenticate. For the CLI, run the commands below. [Codex MCP setup](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

```sh
codex mcp add tu-class-check --url https://YOUR-SITE/api/mcp --oauth-client-registration dcr --oauth-resource https://YOUR-SITE/api/mcp
codex mcp login tu-class-check --scopes tucc.schedule.read,tucc.schedule.write --oauth-client-registration dcr
```

For read-only access in Codex, pass only `--scopes tucc.schedule.read`. Sign in to TU Class Check when prompted, confirm the account and app, and approve the requested plan access. If you needed to sign in in a new tab, return to the consent tab and select **Continue**. To revoke access, open **Connect to AI** from Study Report or go to `/connect/ai` and disconnect the app. Revocation stops future access; it does not undo saved edits or delete content already shared in a chat.

If the consent page says the request is for a different account, a previous Appwrite session started it. Open a private browser window, sign into ChatGPT and TU Class Check there, and start a new connection. The consent page only reviews and approves requests owned by the verified TU Class Check account shown on the page. An expired request needs a fresh connection from the AI app.

Before enabling production, try the sample prompts with a test account. Confirm that a second account sees only its own plan, a read-only token cannot change a plan, the planner can read the saved edits, and disconnecting causes the old credential to be rejected. Test both ChatGPT and Codex against that deployment; local automated tests exercise the MCP transport and mock Appwrite OAuth.

## Limits and data handling

- Write tools affect one course at a time and require `tucc.schedule.write`, which grants read and edit access. ChatGPT can request this scope by itself when upgrading an existing connection. Tokens with only `tucc.schedule.read` cannot change the plan. Edits affect only the signed-in account's synced planner. They do not enroll or drop classes at TU, change exemptions, or change account settings. Each write respects the planner's per-slot credit limit. A move across semesters needs a section published for the destination semester. Reload the planner to see edits if realtime sync is off.
- Tools return only the fields needed to plan courses, without account identifiers, Appwrite keys, or seat-availability counts. The MCP server validates the provider's active access token, issuer, exact audience, expiry, and scope, and derives the account from the token.
- Lookup and suggestions share the normal catalog cache. Lookup asks for at most 21 rows and suggestions ask for at most 49 rows across up to eight course codes. An extra list row indicates truncation. There are no scans or automatic retries across prior academic terms. These reads share a cap of 60 calls per day (at most 2,940 requested course rows before caching). Writes have a separate cap of 120 exact section lookups per day, one row each. Per-user limits and the cost of rate-limit counters also apply.
- No database or deployment configuration is changed by enabling the source code. To turn off the integration, unset `TUCC_MCP_URL` and redeploy. This leaves the existing planner and account login intact. Revoke existing app consents in Appwrite before reusing an issuer or endpoint for a new rollout.
