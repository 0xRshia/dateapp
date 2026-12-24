# Datepop user stories

These stories describe the flows available to a couple, a solo user and a catalog administrator. Each row gives the starting context, the goal and a way to check the outcome. Use separate test accounts for sharing and a temporary database for writes.

## Getting started and sharing

| ID | User story | Acceptance criteria |
| --- | --- | --- |
| 01 | As a new visitor, I want to create a recognizable profile so my partner knows who invited them. | Enter a valid username and a password of at least 12 characters. Choose one of 20 portraits by touch or keyboard. Missing choices and invalid credentials prevent submission. Success opens setup. |
| 02 | As a new member, I want to choose how much inspiration to start with so the wheel suits us. | Choose 300 ideas or start empty. The choice persists on another device. Legacy browser data moves only with consent. |
| 03 | As a solo planner, I want to defer partner setup and device alerts so I can start immediately. | Skip both prompts, reach the wheel and reopen either option later from the account or bell. |
| 04 | As a returning member, I want to log in and manage my profile so my saved choices follow me. | Valid credentials restore the correct account. A changed avatar survives reload. Logging out online returns to the sign-in form and clears the active cache. |
| 05 | As an inviter, I want to invite a partner by username so we can share planning. | Show what will be shared before sending. Show a pending invitation with a cancellation action. A cancelled or expired invitation cannot be accepted. |
| 06 | As an invitee, I want control over sharing so I can decide whether to combine our data. | Declining leaves data private. Accepting combines both lists, plans, places and calendar entries. Subsequent edits sync to both accounts. |
| 07 | As a connected member, I want to disconnect safely so future edits stay private. | Explain what is retained and allow cancellation. On confirmation each partner keeps a copy and later edits remain separate. |

## Finding a date

| ID | User story | Acceptance criteria |
| --- | --- | --- |
| 08 | As a couple short on ideas, we want to spin within a category so the suggestion matches our mood. | Select all categories or a single one. Either spin control picks from the eligible pool, prevents simultaneous spins and presents one result. |
| 09 | As a picky planner, I want to skip, save or remove the result so I can shape future picks. | Skip keeps the idea eligible. Will do and Delete remove it from circulation, update counts and offer Undo. |
| 10 | As a member with a personal idea, I want to add it to a new or existing category so it can be drawn. | Blank names and categories are rejected. The idea appears in the pool and can be spun after reload. |
| 11 | As a list browser, I want to search and curate ideas without spinning so I can build a shortlist quickly. | Search by name, category, notes or tag. Save or delete from results. Undo restores the latest deletion. Empty searches explain the outcome. |
| 12 | As a couple, we want to check off ideas separately from plans so we can distinguish tried ideas from scheduled dates. | Will do and Planner show the same completion state. Toggling an idea leaves plan completion unchanged. Returning it to the pool makes it eligible again. |
| 13 | As a partner, I want to review previous choices so I know what we picked and who made the decision. | History identifies the idea, person, outcome and time when available. Older entries can be loaded. |

## Planning and calendar

| ID | User story | Acceptance criteria |
| --- | --- | --- |
| 14 | As a phone user, I want to tap or drag on a day so I can schedule without typing times. | Tap creates a suggested one-hour range where possible. Holding and dragging selects 15-minute increments. An ordinary swipe scrolls. |
| 15 | As a planner, I want to schedule a saved idea so I can turn it into a plan without copying text. | Use Plan in Will do or select an idea in Planner. Review its name and description, choose a date and times, then save. The plan appears on that day and the idea remains in Will do. |
| 16 | As a planner with a busy day, I want to adjust overlapping plans so each remains accessible. | Overlaps appear side by side. Edit or move a plan. Invalid times show an error. Midnight is a valid end of day. Deleting offers Undo. |
| 17 | As a partner on the go, I want to use a daily checklist so I can track progress without scrolling the timeline. | Switch views and mark a plan complete. The count and timeline update. Switching days shows the correct list. |
| 18 | As a calendar user, I want to jump to a day with plans so I can quickly review its schedule. | Browse by month or enter a month and year. Each planned date appears once. Its marker and list link open that day. Today returns to the local date. |
| 19 | As a partner, I want to record birthdays and our anniversary so we remember them every year. | Special dates can be skipped, added, edited and cleared. Hearts mark occurrences. February 29 repeats on February 28 in shorter years. |
| 20 | As an organizer, I want to add and edit all-day events so important dates are visible alongside plans. | Choose a date, name, optional notes and annual recurrence. The calendar shows the event in the intended year. Edits persist and deletion can be undone. |

## Places, communication and connectivity

| ID | User story | Acceptance criteria |
| --- | --- | --- |
| 21 | As a diner, I want a personal list of cafés and restaurants so I can keep notes for us. | Add a name, type, optional description and Instagram link. Reject invalid links. Edit, delete or undo without publishing the place. |
| 22 | As an undecided couple, we want a random place from a filtered list so we can choose where to eat. | Search names and notes and filter by type. Pick only matching places. Pick again chooses a different place when multiple matches exist. No matches prevents a pick. |
| 23 | As an explorer, I want to search published places and save favorites so my partner can review them later. | Search across name, type and description. Filter by type or Saved. Hearts sync to the couple. Personal Places remain separate. |
| 24 | As a visitor comparing venues, I want to inspect photos, menus and comments so I can choose confidently. | Open a place and navigate available photos or external links. Change or remove an individual vote. Show the audience before posting a named comment. |
| 25 | As a catalog administrator, I want to publish and maintain complete listings so others can discover venues. | Only an admin sees publishing controls. Validate required fields and HTTPS menus. Choose a cover when uploading photos. Saved changes appear in Explore. |
| 26 | As a connected partner, I want to send a private note so my partner sees it in their inbox. | Only connected accounts can send. Show confirmation, unread state and a way to mark alerts as read. |
| 27 | As a mobile user, I want to control reminders per device so I can still use the inbox without push permission. | Enable or disable push where supported. Explain blocked or unavailable permissions. Upcoming reminders expire when due, completed or removed. |
| 28 | As a returning user with intermittent connectivity, I want to keep planning so I do not lose edits. | Open the installed or previously cached app offline. Show sync state, allow local edits, disable online-only actions and flush queued changes on reconnect. |
