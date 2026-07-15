# Push notifications setup

Push notifications for chat messages and announcements are wired into the code already (migration, server-side sending logic, mobile client). Nothing will actually send until the steps below are done - each one needs an account/credential only you have access to.

Since Supabase here is **self-hosted** (no Edge Functions available), the actual FCM/APNs sending code lives in the main app itself (`src/lib/server/push/dispatch.ts`), reachable at `/api/internal/push-dispatch`. A Postgres trigger calls that endpoint whenever a chat message is inserted (see step 4) - this is the same thing Supabase's hosted "Database Webhooks" dashboard feature would do, just authored directly as a migration since that dashboard feature isn't part of the self-hosted stack.

## 1. Firebase project (Android push via FCM)

1. Go to the [Firebase console](https://console.firebase.google.com/) and create a project (or use an existing one).
2. Add an Android app with package name `com.sessionpilotops.mobile` (matches `mobile/src-tauri/tauri.conf.json`'s `identifier`).
3. Download `google-services.json` from the Firebase console and place it at `mobile/src-tauri/gen/android/app/google-services.json`. Once that file exists, the Gradle wiring already in place (`mobile/src-tauri/gen/android/build.gradle.kts` and `.../app/build.gradle.kts`) activates automatically - no code changes needed.
4. In the Firebase console: Project settings → Service accounts → "Generate new private key". This downloads a JSON file - its full contents become the `FCM_SERVICE_ACCOUNT_JSON` env var in step 3 below. Keep it out of git.

## 2. Apple Push Notification key (iOS push via APNs)

1. In the [Apple Developer portal](https://developer.apple.com/account/resources/authkeys/list), create a new key with the "Apple Push Notifications service (APNs)" capability enabled. Note the **Key ID** shown, and download the `.p8` file (you can only download it once).
2. Your **Team ID** is already known: `CH42K47UU8` (from `mobile/src-tauri/tauri.conf.json`).
3. In Xcode (open the project via `cd mobile && npx tauri ios open` at least once after the plugin is installed), select the app target → Signing & Capabilities → "+ Capability" → add "Push Notifications". This regenerates your provisioning profile against the App ID server-side - it can't be done from the command line.
4. The `.p8` file's contents become the `APNS_PRIVATE_KEY` env var below.

## 3. Environment variables for the main app

Add to your root `.env` (and wherever the app is actually deployed - its Vercel project's environment variables, since that's where this runs in production):

```
PUSH_WEBHOOK_SECRET=<a random string - e.g. output of `openssl rand -hex 32`. Don't reuse this value anywhere else>
FCM_SERVICE_ACCOUNT_JSON=<the full JSON from Firebase step 1.4, as one line>
APNS_KEY_ID=<from Apple step 2.1>
APNS_TEAM_ID=CH42K47UU8
APNS_PRIVATE_KEY=<the contents of the .p8 file from Apple step 2.1 - keep the \n line breaks, or use \\n if your env var format needs a single line>
APNS_BUNDLE_ID=com.sessionpilotops.mobile
APNS_PRODUCTION=false
```

Flip `APNS_PRODUCTION` to `true` once you're sending from TestFlight/App Store builds rather than local dev builds - APNs uses a different endpoint for each and a token from one won't work against the other.

## 4. Postgres trigger for chat messages

Chat messages are inserted directly by the web and mobile apps (no server API in the middle), so the only reliable point to catch "a message was sent" is the database itself. `supabase/migrations/0042_chat_push_webhook.sql` already creates the trigger (uses `pg_net`, which ships with self-hosted Supabase's Postgres image) - paste it into the SQL editor like any other migration in this repo.

That trigger reads its target URL and secret from **Supabase Vault**, **not** from the migration file itself (so nothing sensitive is committed to git). Vault is a direct table read, not a session-scoped Postgres setting - unlike an `alter database ... set ...` approach, it doesn't require a fresh connection to take effect, which matters because Supabase Studio's SQL editor doesn't reliably give you one per query. Run this once per environment, in the SQL editor, after the migration:

```sql
select vault.create_secret('https://your-actual-domain/api/internal/push-dispatch', 'push_dispatch_url');
select vault.create_secret('<the same PUSH_WEBHOOK_SECRET value from step 3>', 'push_webhook_secret');
```

To check what's currently stored (without revealing the secret value itself), run `select name, created_at from vault.secrets;` - you should see both `push_dispatch_url` and `push_webhook_secret` listed. If you need to change a value later, use `select vault.update_secret(id, new_value)` (look up the `id` from `vault.secrets` first) rather than creating a duplicate.

Announcements don't need this trigger - `src/lib/server/announcements.ts` already calls the dispatch logic directly (in-process) after creating one, since that path already goes through the server.

## Verifying it works

1. Confirm `push_tokens` has rows: log into the mobile app on a real device or simulator (push registration is a no-op on desktop/plain browsers) and check `select * from push_tokens` in the Supabase SQL editor.
2. Post an announcement, or send a chat message from a second account, and confirm a push arrives on a device that isn't in the foreground.
3. Tap the notification and confirm it opens the right chat thread / the announcements screen.
4. If nothing arrives: check your app server's logs for `[push]`-prefixed lines (the dispatch code logs failures there, not in Postgres) - most failures at this stage are a misconfigured secret or an APNs environment mismatch (sandbox vs production, see `APNS_PRODUCTION` above). You can also confirm the trigger itself is firing by checking `select * from net._http_response order by created desc limit 5;` in the SQL editor (pg_net logs every request/response it makes there).
