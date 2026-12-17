# Instagram Bridge 5.2 for Render Free

This is source code for a single on-demand web service. It needs deployment and an owner-managed login for authenticated use. Only use it for authorized collection. No Instagram developer token or direct Instagram API request is used. Chromium loads Instagram normally and the V4.4 parser reads matching website data. Instagram may challenge the session, block cloud addresses or omit counts.

## Upgrade from V5.1
Deploy the server first. It also handles old /job requests. Wait for /health to show 5.2 and for pending work to finish. In the existing PRIVATE project, retain the three configuration lines and replace the rest with the code starting at function install51 in Private.gs. Save. Do not run install51 again during an upgrade. The installed work51 trigger and encrypted state stay in place. To roll back, restore the old private code while idle. Keep the server on 5.2 or revert it after reverting the script.

The Bridge 5.2 sheet shows queue counts and an estimated rolling runtime budget. The script counts its own elapsed time in hourly buckets for the last 24 hours plus the current partial hour, with a small overhead allowance. At 72 estimated minutes work waits for older usage to expire. Other scripts, actual Google quota accounting, Render traffic and Instagram restrictions are outside this estimate. The dashboard updates on queue changes and five-minute usage increments. A verification or access STOP pauses all work. Only resume51 after resolving it. Repaste stopped rows in fresh rows if needed. Use only the Free instance without a payment method. Watch the Render workspace usage page for monthly outbound traffic.

## Owner setup

1. Keep the existing V4.4 sheet and its bound onEdit function. Stop old host workers. Use the Instagram Extractor tab, column A. Code.gs is only the legacy reference used in tests. Do not redeploy it or change the old sheet. Limit editor access to people you trust to request metrics using your account.
2. Create a private Git repository containing the extracted source files at the root, before running setup. Do not commit credentials, browser profiles or any generated owner files. On Render choose a new Docker Web Service from that repository with Free compute, one instance, no disks, databases or paid add-ons. The included render.yaml is an alternative Blueprint. Stay on a free workspace without payment details. If asked for a card or charged resources, stop. No uptime pings are required.
3. On your trusted computer with Node 24 and Edge on Windows or Chrome on macOS/Linux, open a terminal in this folder. Run npm ci --ignore-scripts, npm test, then npm run setup. The setup command generates two random keys inside a private folder outside this project. It waits for your Render URL.
4. In Render set the two environment variables from that folder's render.env, using the exact names STATE_KEY and WAKE_KEY. Keep them private. Deploy on Free. Confirm https://YOUR-SERVICE.onrender.com/health shows version 5.2. Enter the base URL without /health into the waiting terminal.
5. Choose public-only with Enter, or type YES for your own dedicated Instagram session. Use an account authorized for this purpose. Sign in directly on Instagram in the fresh browser window and complete verification yourself. Return to the terminal and press Enter when the feed is visible. The setup utility never uses your regular profile. It encrypts the dedicated browser state locally. Anyone who controls the running service or its code can potentially act as that account. Protect the repository, Google and Render accounts. Never send the generated files to anyone.
6. Create a new private standalone project at https://script.google.com/home under an account with edit access to the original sheet. Copy the generated Owner.gs into its editor. Never use the shared sheet's bound editor for this. Save, select install51, run once and authorize. Do not publish this private project as a web app. The template Private.gs is not ready to paste until setup replaces its placeholders.
7. Close the setup computer. On a phone, paste https://www.instagram.com/p/DgOX_ajsBu4/ in an unused row of column A on Instagram Extractor. Check I for PENDING, PROCESSING and the final status. Column J is UTC. Recheck in a fresh row after at least 20 minutes with no traffic. Do not open /health during that period. Compare both rows to confirm real sleep recovery. A signed-out public result alone does not demonstrate a valid Instagram session.

## Operation

The private work51 trigger checks once a minute. Each batch groups up to 100 rows and 12 distinct shortcodes. Processing is serial in one browser. Results appear on the next poll, including partial progress. There is no cross-batch cache. A missing batch is requeued. After three consecutive lost batches the queue pauses. No pending or active jobs means no network request to Render. Allow extra time for a cold start. A stale claim becomes eligible after 15 minutes. Use a fresh row to retry. Editing an existing URL clears the old outputs through the V4.4 onEdit function. Disable old queue workers before switching over.

The wake request contains stripped Instagram links and an encrypted snapshot. The separate decryption key stays in Render settings and your private local setup file. The service uses one temporary browser context. It filters website state to Instagram and returns a fresh AES-256-GCM encrypted snapshot when possible. The standalone project alternates two sets of properties so interrupted writes leave the previous set intact. The shared sheet contains no 5.1 login state. The owner script contains the initial encrypted snapshot and a wake credential. Do not share it.

Only play_count is accepted for plays. Rounded labels and views are excluded. Photo and carousel plays are N/A. A partial row lists missing fields. Blank does not mean zero. STOP pauses the queue. Respect verification and rate limits. Run resume51 only after resolving the cause. For expired sessions rerun setup, replace both Render keys and the private owner script, then run install51. Reinstalling resets stored state to the original snapshot. Run stop51 before rotation or shutdown. To retire the service revoke the dedicated session on Instagram, remove the private script and keys, remove private setup files and delete the Render service.

## Verification and limits

public-result.json holds the direct signed-out HTML test. Run node public.js to repeat it. npm test uses synthetic metrics and login state. For a container test run docker build -t ig51 . then docker run --rm ig51 node probe.js. The probe uses the same URL signed out and never writes a row. The full signed-in, post-sleep test requires a deployed service. Render's free memory, bandwidth, build limits, free instance hours and Apps Script quotas apply. No guaranteed availability or exact counts.

https://render.com/docs/free
https://render.com/hosting/docker
https://playwright.dev/docs/auth


