# Datepop

Datepop is a mobile-first React app for picking dates, planning a day and saving restaurants and cafés. It runs in a browser and can be installed as a progressive web app.

See the [user stories and acceptance criteria](docs/user-stories.md) and [mobile review](docs/mobile-review.md) for the workflows and release checks.

## Run locally

Use Node.js 24 and npm. From this directory, run `npm ci` and then `npm run dev` for development.

For the installable version, run `npm run build` followed by `npm run preview`. Both Vite commands include the account API and use `~/.datepop/development.sqlite` by default. Open the site online once and choose **Add to Home Screen** or **Install app** in the browser.

## Accounts

Choose a username, a password of at least 12 characters and one of 20 animal avatars. On first login, choose **Use 300 ideas** or **Start empty**. If this browser has data from the earlier version, check the import option to move it to your account. Choosing the starter list also imports your saved and deleted choices for that list. Datepop then offers to connect your partner and enable notifications. Both steps are optional.

Select your avatar in the header to manage sharing, sync or log out. To switch portraits while online, select **Change avatar**, choose a new one and select **Save avatar**. Your avatar appears alongside your username in partner invitations and Explore comments. Each partner has their own avatar. Existing accounts receive a random avatar once when the updated server first opens the database.

Use the bell to open your inbox or change device notifications.

## Connect a partner

Select your avatar in the top-right corner, enter your partner’s username and select **Send invitation**. They open their own account menu and choose **Accept & share**. Both accounts must finish setup first. Invitations expire after 24 hours. You can have one connected partner at a time.

Accepting combines both accounts’ existing ideas, picker history, plans, checklists, restaurants, cafés, saved Explore places and calendar events. Dates entered for your own birthday take priority over a partner’s entry. If you both set an anniversary, the person accepting the invitation keeps theirs. Each person can see and edit the combined data. If either account chose the 300 ideas, the shared pool includes the list once. A **Will do** choice takes priority over a deletion when the two accounts have different choices for the same idea. Both choices remain in the history.

Either person can choose **Disconnect partner**. Each keeps a copy of everything shared up to that point. Future edits are private, including changes sent by an offline device after disconnection. Connecting to a new partner later will share the retained data with that person.

## Use the app

- **Date picker** draws uniformly from the remaining ideas in the selected category or the entire pool. Skip keeps an idea eligible. Open **Idea pool** to save or delete an idea without spinning. Undo restores the latest deletion while the pool is open. Search the pool by name, category, notes or planning tags. In **Will do**, select **Plan** to open a prefilled plan, check off ideas you’ve tried or return them to the pool. Checkmarks sync with the planner’s Will do list and stay separate from scheduled plans. **History** shows spins, choices, who made them and when. Previously stored choices have no timestamp and appear as earlier choices.
- **Date planner** shows a single local day. Click or tap for a one-hour plan, drag to select a range in 15-minute steps, or use Add plan for exact times. On touchscreens, hold briefly before dragging. Tap an existing plan to edit it. Overlapping plans share the timeline in separate columns. The end time 00:00 means the end of the selected day. Split overnight plans across two dates.
- **Restaurants & cafés** lists places with their descriptions. Search names and notes or filter by type to narrow the random pick. **Pick again** chooses a different matching place. On smaller screens the tab is labeled Places.
- **Calendar** lists each date with plans once. Select a green-marked day or its date under **Plans this month** to open that day’s schedule in Planner. Use **Plan this day** to open an empty day in Planner. Tap the month heading or the planner’s date to jump to a different month, year and day. Select **Add event** to choose an event date, or open a listed event to edit it. All-day events can repeat annually.
- **Special dates** opens automatically for the first person to visit Calendar online. Either partner can reopen it to update birthdays and the anniversary. Hearts mark those dates, Valentine’s Day, New Year’s Eve and New Year’s Day. February 29 repeats on February 28 in shorter years.
- **Explore** searches published names, types and descriptions. Filter by type or **Saved**. Hearts save places for the couple, including when a partner connects later. Votes are individual and can be changed or removed. Signed-in users can read comments and see the author’s username. Your own entries in **Places** stay separate.

## Publish places

Register and finish setting up the intended account. From the API host, run `node server/admin.js grant USERNAME` with the same `DATEPOP_DB` as the server. With that variable unset the command uses the default development database. Use `node server/admin.js revoke USERNAME` to remove access. No account receives admin access automatically. Admin rights are never shared with a partner.

In **Admin**, select **Add place** or open a published place to edit it. Provide a name, type and description. Restaurants and cafés require 1–5 HTTPS menu links. An HTTPS location and Instagram page are optional. Upload up to eight photos and choose the cover. Datepop resizes uploads in the browser and stores the JPEG files in SQLite. The catalog starts empty.

## Reminders and messages

Open the bell and select **I miss you** to send one of 20 messages to your connected partner. Messages stay in their inbox for 30 days. The inbox shows the last 50 active alerts. Device notifications require a separate opt-in for each signed-in browser session. Log out to stop delivery to that session.

The API checks every 30 seconds and after schedule edits. A reminder appears once in the 24 hours before an unfinished plan starts or before local midnight on an event day. Scheduled reminders leave the inbox at the start time or when the item is removed or completed. Each person sees plans in their own local time, using the time zone last synced by their browser. The inbox works even if device notifications are blocked. Enabling push, publishing, browsing the catalog and sending messages require a connection.

## Storage

The app reads the numbered ideas, categories and planning tags from `date.txt` at build time. Keep existing idea numbers stable when updating that file. Each number identifies the user's saved or deleted choice.

The API stores each user's starter choice, custom ideas, decisions, picker history, plans and places in SQLite. For connected accounts each edit updates both copies in one transaction. Edits to different records are combined. For competing edits to one record, the last edit received by the server wins.

The browser caches the active account and queues offline edits. An open, visible tab checks for updates every four seconds while online. Reconnecting, returning to the tab or selecting **Sync now** also syncs changes. Log out while online to flush edits and clear the account cache before sharing a device. Sessions last 30 days.

## Production

Serve `dist/` at the HTTPS root. Run `node server/index.js` with Node.js 24, `DATEPOP_ORIGIN` set to the HTTPS origin without a trailing slash and `DATEPOP_DB` set to an absolute, writable SQLite path outside both the web root and the release directory. Install the locked production dependencies with `npm ci --omit=dev` on the API host. Keep `package.json`, `package-lock.json`, `server/` and the shared `.js` modules in `src/` together. Keep the API running to deliver reminders when the app is closed. The server generates and persists its VAPID key pair in SQLite. Keep that database private and include it in backups. Set `DATEPOP_PUSH_SUBJECT` to a contact URL or a `mailto:` URI if the HTTPS origin is unsuitable. Allow outbound HTTPS to the supported push services for Chrome, Firefox and Safari. Serve the built service worker and `/push.js` from the web root. Proxy `/api/` to loopback port 3187 (or `PORT`), preserving the full path and overwriting `X-Real-IP` with the client address. Allow request bodies up to 5 MB.

## Verify

- `npm test` checks SQLite persistence and isolation, partner invitations, data merging and disconnection, source ideas, link validation, time selection, overlapping plans, calendar recurrence, reminder timing, catalog privileges and partner-only messaging.
- `npx playwright install chromium` installs the browser for the end-to-end tests.
- `npm run test:e2e` builds the app and runs Chromium against a temporary SQLite file shared with the admin CLI on port 4189. Close an existing Vite preview for this project first.
