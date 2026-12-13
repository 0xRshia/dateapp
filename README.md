# Datepop

Datepop is a mobile-first React app for picking dates, planning a day and saving restaurants and cafés. It runs in a browser and can be installed as a progressive web app.

## Run locally

Use Node.js 24 and npm. From this directory, run `npm ci` and then `npm run dev` for development.

For the installable version, run `npm run build` followed by `npm run preview`. Both Vite commands include the account API and use `~/.datepop/development.sqlite` by default. Open the site online once and choose **Add to Home Screen** or **Install app** in the browser.

## Accounts

Create a username and a password of at least 12 characters. On first login, choose **Use 300 ideas** or **Start empty**. If this browser has data from the earlier version, check the import option to move it to your account. Choosing the starter list also imports your saved and deleted choices for that list. Select the initial in the header to sync or log out.

## Connect a partner

Select your initial in the top-right corner, enter your partner’s username and select **Send invitation**. They open their own account menu and choose **Accept & share**. Both accounts must finish setup first. Invitations expire after 24 hours. You can have one connected partner at a time.

Accepting combines both accounts’ existing ideas, picker history, plans, checklists, restaurants and cafés. Each person can see and edit the combined data. If either account chose the 300 ideas, the shared pool includes the list once. A **Will do** choice takes priority over a deletion when the two accounts have different choices for the same idea. Both choices remain in the history.

Either person can choose **Disconnect partner**. Each keeps a copy of everything shared up to that point. Future edits are private, including changes sent by an offline device after disconnection. Connecting to a new partner later will share the retained data with that person.

## Use the app

- **Date picker** draws uniformly from the remaining ideas in the selected category or the entire pool. Skip keeps an idea eligible. Will do saves it for later. Delete removes it from the pool. Open Will do to return an idea to the pool. **History** shows spins, choices, who made them and when. Previously stored choices have no timestamp and appear as earlier choices.
- **Date planner** shows a single local day. Click or tap for a one-hour plan, drag to select a range in 15-minute steps, or use Add plan for exact times. On touchscreens, hold briefly before dragging. Tap an existing plan to edit it. Overlapping plans share the timeline in separate columns. The end time 00:00 means the end of the selected day. Split overnight plans across two dates.
- **Restaurants & cafés** lists places with their descriptions. Filter by type to narrow the random pick. On phones the tab is labeled Places.

## Storage

The app reads the numbered ideas, categories and planning tags from `date.txt` at build time. Keep existing idea numbers stable when updating that file. Each number identifies the user's saved or deleted choice.

The API stores each user's starter choice, custom ideas, decisions, picker history, plans and places in SQLite. For connected accounts each edit updates both copies in one transaction. Edits to different records are combined. For competing edits to one record, the last edit received by the server wins.

The browser caches the active account and queues offline edits. An open, visible tab checks for updates every four seconds while online. Reconnecting, returning to the tab or selecting **Sync now** also syncs changes. Log out while online to flush edits and clear the account cache before sharing a device. Sessions last 30 days.

## Production

Serve `dist/` at the HTTPS root. Run `node server/index.js` with Node.js 24, `DATEPOP_ORIGIN` set to the HTTPS origin without a trailing slash and `DATEPOP_DB` set to an absolute, writable SQLite path outside both the web root and the release directory. Keep `package.json`, `server/`, `src/ideas.js` and `src/changes.js` together for the API. Proxy `/api/` to loopback port 3187 (or `PORT`), preserving the full path and overwriting `X-Real-IP` with the client address. Allow request bodies up to 5 MB.

## Verify

- `npm test` checks SQLite persistence and isolation, partner invitations, data merging and disconnection, source ideas, link validation, time selection and overlapping plans.
- `npx playwright install chromium` installs the browser for the end-to-end tests.
- `npm run test:e2e` builds the app and runs Chromium against a temporary in-memory database on port 4189. Close an existing Vite preview for this project first.
