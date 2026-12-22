export type Release = {
  date: string; // YYYY-MM-DD — used to track "last seen" in localStorage
  label: string; // e.g. "June 2026 update"
  features: string[];
};

// Add new entries at the TOP. The first entry is always treated as the latest.
export const CHANGELOG: Release[] = [
  {
    date: "2026-12-22",
    label: "December 2026 update",
    features: [
      "The Trips page opens faster: it shows your latest 30 trips and loads more as you scroll down, instead of loading your whole log at once. The chart and totals still count every trip",
      "One place for maintenance: the separate Components page is now part of Maintenance. Tap TOTAL (or Overdue, Due soon, Healthy) to see the full component list, filter by system, and on desktop sort the table by any column",
      "The NautIQ logo in the header and desktop sidebar is now crisp on every screen",
      "Wherever you pick a component (logging maintenance, adding a watch item, linking a spare and more), the list is now in A–Z order",
    ],
  },
  {
    date: "2026-12-21",
    label: "December 2026 update",
    features: [
      "Engine hours, trip times and hours since service now show in whole hours, rounded to the nearest hour, like your engine's hour meter (e.g. 1,240h)",
      "Inventory import now brings in every item on your own inventory list, including installed equipment like radios, chartplotters and switch panels, with the make, model and serial number filled in. Anything it leaves out is listed with the reason",
      "Editing is now the same everywhere: components and inventory items open their edit form in a pop-up with a close ✕, like trips, watch items and boats. Tap the pencil on a list row, or Edit at the top of an item's page. Adding a component is a pop-up too",
      "New Coming up timeline on Home, under Needs attention: maintenance, parts to order, watch list items and expiry dates for the next six months, in four lanes. Scroll right to load the next six months, tap anything to see the details, open it or log the job. Turn it off in Settings → Appearance",
      "New desktop layout — on a computer or large screen NautIQ now has a navy sidebar with your boat picker, Home, Trips, Maintain, Inventory, Costs, Health and Help. Phones and small screens look exactly the same as before",
      "On desktop, NautIQ FirstMate stays open in a column on the right of every page — Home, Trips, Maintain, Inventory, Costs, Health and Help — and your conversation carries on as you move between pages",
      "On desktop, forms open in a panel on the right instead of sliding up from the bottom",
      "Keyboard shortcuts on desktop — T to log a trip, M to log maintenance, / to ask FirstMate, Esc to close a panel",
      "FirstMate's summary now counts every open watch list item, not just the ones open for more than a week",
      "On desktop, your boat's photo now shows next to its name in the boat chooser at the top of the sidebar",
      "On desktop, tap the pencil next to your boat's name in the sidebar to edit the boat's details",
      "The Cost tracker now uses the full width of a desktop screen, with maintenance and parts costs side by side",
      "Ask FirstMate about a specific item — \"how many lifejackets do I have?\", \"where are the flares?\", \"when did I last change the impeller?\" — and it answers directly, showing just the matching items or jobs instead of your whole list",
      "The green Healthy tile on Home now opens the list of your healthy components",
      "Meet NautIQ FirstMate — the AI assistant now has a name and a new sailboat icon. On desktop, FirstMate's daily summary sits at the top of the FirstMate column",
    ],
  },
  {
    date: "2026-12-20",
    label: "December 2026 update",
    features: [
      "Inventory fix — when you tap Update to add, use or set stock, the new amount and status now show straight away without reloading the page",
      "Add item now has an optional Cost field — what you paid goes straight into the Cost tracker as a parts cost",
      "Home page Needs attention list now shows the most urgent items first — overdue, then due soon, ordered by how far past their service interval they are",
      "The floating Top button now hides when you reach the bottom of a page, so it no longer covers the last item's buttons",
    ],
  },
  {
    date: "2026-12-19",
    label: "December 2026 update",
    features: [
      "Bigger logo — the NautIQ logo at the top of the app is now larger and easier to see",
      "Notification emails now always go to the email you sign in with, so they can't be redirected to someone else's inbox",
      "Security update — tighter protection for your boats, photos, inventory and invite links, plus the latest app framework fixes. Nothing changes in how you use NautIQ",
      "Faster pages — NautIQ now runs right next to your boat data, so pages open noticeably quicker",
    ],
  },
  {
    date: "2026-12-18",
    label: "December 2026 update",
    features: [
      "Import inventory from files — on the Inventory page tap Import, add your inventory spreadsheet (Excel or CSV), documents that came with the boat (PDF or Word) or photos of a list, and the AI finds each item. Check and edit the list, untick anything you don't want, then import them all at once. Items you already have are flagged",
    ],
  },
  {
    date: "2026-12-17",
    label: "December 2026 update",
    features: [
      "Scanning fix — the quantity box on the scan screen is full size again, so you can see the number you type next to the unit",
      "Crew and POB on trips — when logging or editing a trip, tap names of people who've sailed with you before or type a first name to add someone new (they'll be offered next time). Add a POB (people on board) count too; it fills in as crew + you unless you change it",
      "Watch list sorted by target — items for This week come first, then This month, Soon and Future, with untargeted items last",
      "See your words as you speak — when you use the microphone in the AI chat or in notes boxes, the text appears as it's heard so you can check what's been captured. In chat it sends when you stop talking",
      "Auto-save when editing — changes to inventory items, components, watch list items, boat details and notification settings now save by themselves a moment after you stop typing, with a small \"Saved\" note. Tap Done to save straight away and close",
      "Add watch list items from chat — say things like \"add a watch list item to replace the woolies on the mainsail soon\" and the assistant drafts a watch list item for you to check and add. Maintenance records are only drafted for work you've already done",
      "Voice input fixed — the microphone button in the AI chat works again, and Start Trip can capture your GPS location. If the microphone is blocked you'll now see a message explaining how to allow it",
      "Easier tapping — edit, delete and confirm buttons in lists are bigger with more space between them, so they're easier to hit on a phone",
      "Hours shown as days, hours and minutes — engine hours, trip times and hours since service now read like 14h 54m or 1d 6h 30m instead of long decimals, across the app, reports and alert emails",
      "Tap a status tile to focus — on Maintenance and Inventory, tapping a tile like Overdue or Low shows just those items; tap Show all (or the tile again) to reset",
      "Inventory search — type in the search box above your inventory list to filter items instantly by name, category, location, part number or component",
      "Inventory sections — critical items are now grouped under a Critical heading, with everything else under General",
      "Swipe to edit or delete — on your phone, swipe a row right to edit it or left to delete it (always with a confirmation). Works on trips, watch list, inventory, components, the maintenance timeline, your boats, systems and co-owners",
      "Consistent edit and delete buttons — every list now shows a pencil to edit and a bin to delete (where you're allowed to), including components and inventory items, which can now be deleted straight from the list",
    ],
  },
  {
    date: "2026-12-16",
    label: "December 2026 update",
    features: [
      "Watch list target periods — set a priority when adding or editing a watch item: This week, This month, Soon, or Future, shown as a badge on each card",
      "Watch List tile on home dashboard — the new Watch List tile shows your open watch item count and links directly to the watch list in Maintenance",
      "Navigation loading spinner — a spinning icon now appears when navigating between main pages so you always know the app is working",
      "Watch list items are now editable — tap Edit on any watch item to update its title, component, or notes",
      "Watch list item photos — you can now add, view and remove photos when editing a watch item",
      "Smoother navigation — the page header and bottom bar no longer flicker when moving between pages",
      "Active tab highlighting — the selected tab now updates immediately when you tap a navigation icon",
      "Log races from NautIQ-Race — after a race, tap NAUTIQ in the race app to save it as a trip with crew, distance, result and a sketch of your track",
    ],
  },
  {
    date: "2026-12-14",
    label: "December 2026 update",
    features: [
      "Boat photo now shows as a circle next to your boat name in the app header",
      "Refreshed NautIQ branding — cleaner logo throughout the app with updated brand colours",
      "Spinning logo icon now shows while pages are loading",
      "Payment success page now shows the NautIQ header in brand navy",
      "Faster navigation — all bottom-nav pages now prefetch so taps feel instant",
      "Further speed improvements — inventory and other pages now fetch data in parallel",
      "All notification emails now use consistent branding — logo, fonts, colours and a clear heading with date and time in every email",
      "Inventory items — photo upload now appears at the top of the edit form, right below the name field",
    ],
  },
  {
    date: "2026-11-13",
    label: "November 2026 update",
    features: [
      "Bulk add inventory — tap 'Add' then 'Switch to bulk add' to enter multiple items at once in a spreadsheet-style table",
      "Last checked date on inventory items — record when you last physically inspected an item; a stale badge appears in the inventory list when critical items haven't been checked in 90 days (or 12 months for non-critical)",
    ],
  },
  {
    date: "2026-10-27",
    label: "October 2026 update",
    features: [
      "Subscribe or manage your plan directly from the Settings page",
      "A trial countdown banner reminds you how many days are left in your free trial",
      "App layout now uses a centred column on wide screens with a navy surround for a polished desktop experience",
      "Subscription success page now shows the NautIQ logo and on-brand design",
      "Email verification now uses a 6-digit OTP code instead of a magic link — enter the code on screen to activate your account",
      "Onboarding now includes a Fuel inventory item (Diesel, Petrol, or Fuel based on your propulsion) selected by default and marked as your primary fuel source",
    ],
  },
  {
    date: "2026-10-28",
    label: "October 2026 update",
    features: [
      "NautIQ is now a paid app — 30-day free trial for all new signups, then monthly or annual plans",
      "Early adopters get a special locked-in price for life",
      "Your data is always safe — if a subscription lapses you can still view all your history",
    ],
  },
  {
    date: "2026-10-27",
    label: "October 2026 update",
    features: [
      "When adding a component, you can now type a new system name — NautIQ will add it to your boat and warn you if it looks similar to one that already exists",
      "Engine hours on a trip can now be entered two ways — \"Hours on trip\" (how long you ran the engine) or \"Engine meter\" (enter your current meter reading and NautIQ calculates the hours automatically)",
      "Set your engine meter reading in boat settings — NautIQ uses it as the starting point for cumulative engine hours so trip hours and fuel estimates are always accurate",
      "Engine meter reading is now captured during onboarding so new users start tracking from the correct baseline straight away",
      "A nudge appears when logging a trip if your engine meter starting point hasn't been set yet — so nothing slips through",
      "When logging or editing maintenance, tick \"Do not reset service interval\" to record a minor or informational entry without changing when the next service is due",
    ],
  },
  {
    date: "2026-10-24",
    label: "October 2026 update",
    features: [
      "Unsubscribe from all NautIQ emails at any time in Settings → Notifications — just tick \"Unsubscribe from all emails\" and save",
      "NautIQ logo now appears in all system emails",
      "NautIQ works offline — watch items, inventory and maintenance entries are saved locally and sync automatically when you reconnect; AI assistant is paused while offline; previously visited pages load from cache so you stay in the app",
      "When offline, the home screen now shows a clear offline state with quick-tap buttons to add a watch item, log maintenance, log a visit, or log a trip — no guessing what still works",
      "Onboarding now includes fuel tank capacity, fuel consumption rate, current engine hours, and email notification preferences — so the app is ready to go from day one",
      "Password reset now uses a 6-digit code emailed to you — enter the code and your new password on one screen, no magic link required",
    ],
  },
  {
    date: "2026-10-20",
    label: "October 2026 update",
    features: [
      "Home screen now prompts you to set your tank capacity and fuel consumption rate if you've tagged a fuel source but haven't configured them yet",
      "Hiding the Personal Boat Assistant in Settings now also hides the setup reminder cards (missing components, fuel setup, etc.)",
      "Settings page simplified — your boats are now a clean list; tap Edit on any boat to update its name, specs, fuel settings, photo, crew, and systems all in one place",
      "New \"Log visit\" shortcut on the Home screen — tap it to quickly record a marina or anchorage visit without typing it into the assistant",
      "Share feedback directly from the app — tap the \"Feedback\" button on the Home screen or Profile → Share feedback to rate NautIQ (1–10) and leave a comment",
      "Unsubscribe from all NautIQ emails at any time in Settings → Notifications — just tick \"Unsubscribe from all emails\" and save",
    ],
  },
  {
    date: "2026-10-19",
    label: "October 2026 update",
    features: [
      "Photos now work when selecting multiple HEIC images from your iPhone gallery",
      "Photo uploads now show a progress bar — helpful for larger images on slower connections",
    ],
  },
  {
    date: "2026-10-18",
    label: "October 2026 update",
    features: [
      "Sort any table column — click once for ascending, again for descending, again to reset",
    ],
  },
  {
    date: "2026-10-17",
    label: "October 2026 update",
    features: [
      "Email a purchase receipt or parts order to log@nautiq.cloud and NautIQ will prompt you to add or update the items in your inventory",
      "Tag an inventory item as your primary fuel source so the fuel gauge always tracks the right item",
      "Home screen reminds you to tag a fuel source if you haven't done so yet",
    ],
  },
  {
    date: "2026-10-11",
    label: "October 2026 update",
    features: [
      "Add inventory — expiry date and a multi-line notes field are now available when adding a new item, matching the edit form",
    ],
  },
  {
    date: "2026-10-08",
    label: "October 2026 update",
    features: [
      "Fuel ring — the fuel level is now shown as a subtle outer ring on the health gauge, visible everywhere the health score appears: Boat Health page, home screen, emails, and the PDF report",
      "Trip photos — add up to 3 photos when logging a trip; tap any thumbnail to view full size with a lightbox",
    ],
  },
  {
    date: "2026-09-29",
    label: "September 2026 update",
    features: [
      "Inventory items now support up to 3 photos — upload from your device or take a photo with your camera, tap a thumbnail to view full size",
      "New Watch List on the Maintenance page — add anything to keep an eye on (wear and tear, things to sort later) with photos and notes; when you're ready, tap Mark done to convert it straight into a maintenance log entry",
      "Unresolved watch items now affect your boat health score — items left unattended for 7+ days start reducing the score, encouraging you to act on them",
      "Fixed: co-owners can now log visits and view the full crew list in boat settings",
    ],
  },
  {
    date: "2026-09-22",
    label: "September 2026 update",
    features: [
      "Test your notification emails instantly — tap 'Send test email' in Settings to trigger an email based on your current boat status",
      "Health summary emails can now be sent on a fixed daily or weekly schedule, even when everything is OK — choose 'always' in notification settings",
      "Boat co-ownership: share a link with crewmates so they can log trips, maintenance, and inventory under the same boat",
      "Design system consistency improvements across all screens",
      "Faster page loads — parallel data fetching and reduced redundant queries",
      "Various reliability and security fixes",
    ],
  },
  {
    date: "2026-09-09",
    label: "September 2026 update",
    features: [
      "Health score now correctly drops when a critical spare is missing or out of stock, even if that item isn't linked to a specific component",
    ],
  },
  {
    date: "2026-09-08",
    label: "September 2026 update",
    features: [
      "Inactivity penalty now always has a meaningful impact — the health score drops noticeably if you haven't visited, used, or serviced the boat in 30+ days, regardless of how many healthy components you have",
      "Health page now explains why your score is what it is — including inactivity, overdue maintenance, and inventory issues",
      "Ask the AI 'explain my health score' for a full breakdown of every factor",
    ],
  },
  {
    date: "2026-08-30",
    label: "August 2026 update",
    features: [
      "Log a boat visit — use Quick Actions → Log Visit to record when you check on your boat, even without a trip. Keeps your health score accurate and your boat ready to go",
      "Health score now accounts for inactivity — if your boat hasn't been visited, used, or serviced in 30+ days, the health score drops as a reminder to check in",
      "Home screen shows how long since your last visit in the health panel",
    ],
  },
  {
    date: "2026-08-27",
    label: "August 2026 update",
    features: [
      "Tap the Home icon to instantly clear the chat and return to the home screen",
      "App layout is now capped at 1040 px on desktop for a more focused, readable experience",
    ],
  },
  {
    date: "2026-08-26",
    label: "August 2026 update",
    features: [
      "Fresh new look — the app has been redesigned with a cleaner, bolder visual style: clearer status colours, sharper typography, and a tidier layout throughout",
      "Redesigned home screen — health gauge and daily greeting now sit in a navy hero panel at the top of the home screen, with bold status tiles below",
    ],
  },
  {
    date: "2026-08-21",
    label: "August 2026 update",
    features: [
      "Getting started tips — if you haven't logged a trip or added spare parts yet, the home screen now shows friendly prompt cards to help you get the most out of NautIQ",
    ],
  },
  {
    date: "2026-08-16",
    label: "August 2026 update",
    features: [
      "Smarter health dashboard — the Home screen now shows critical inventory shortfalls (e.g. low diesel, missing spares) as warning tiles alongside overdue maintenance, so any issue affecting your boat's health score is visible at a glance",
      "Fuel used display — trip forms and trip history now correctly label fuel as 'Fuel used' and inventory history shows deductions as '− Used' rather than '+ Added'",
      "Faster page loads — pages now fetch data in parallel and show animated skeletons while loading instead of a blank screen",
    ],
  },
  {
    date: "2026-08-13",
    label: "August 2026 update",
    features: [
      "Edit trips, maintenance records, and inventory items — tap the pencil icon next to any row to update details in a quick-edit form",
      "Hide the Personal Boat Assistant greeting card — go to Settings → Appearance to turn it off if you prefer a cleaner Home screen",
      "Hide the What's New card — go to Settings → Appearance to stop release notes appearing on the Home page",
      "Automatic fuel estimation — set a fuel consumption rate (litres/hour) on your boat in Settings, and fuel used will be calculated and deducted from inventory automatically when you log a trip without entering fuel manually",
    ],
  },
  {
    date: "2026-08-12",
    label: "August 2026 update",
    features: [
      "Log maintenance by chat — just tell the AI what you did (\"I did an oil change\") and a pre-filled maintenance record appears for you to review and save",
      "Personalised welcome greeting — your PBA greets you each time you open the app with a summary of recent activity, maintenance encouragement, and reminders",
      "Cost tracking — log what you spend on maintenance and parts, then see your total cost of ownership by year in the new Cost tracker (Profile → Cost tracker)",
      "Inventory improvements — creating a new item now captures minimum stock level and critical-safety flag; vendor is now saved when logging maintenance via chat",
    ],
  },
  {
    date: "2026-08-10",
    label: "August 2026 update",
    features: [
      "Dark mode — switch between Light and Dark in Settings → Appearance for comfortable use at night or in low light",
    ],
  },
  {
    date: "2026-08-07",
    label: "August 2026 update",
    features: [
      "Privacy Policy and Terms of Service now accessible from the Profile sheet and sign-in screens",
      "Improved error handling — unexpected errors are caught gracefully and reported automatically",
      "Reset your password directly from Settings → Account",
      "Log trips by email — send trip details to log@nautiq.cloud and a draft appears in the chat to review and save",
    ],
  },
  {
    date: "2026-08-06",
    label: "August 2026 update",
    features: [
      "Email your maintenance logs to log@nautiq.cloud — NautIQ reads the email, extracts the details, and has a pre-filled maintenance record ready when you next open the app",
      "Boat Report PDF now includes a full Maintenance History section (last 50 records)",
      "What's New release notes now available in the Profile sheet — tap your avatar to see the full history",
    ],
  },
  {
    date: "2026-08-05",
    label: "August 2026 update",
    features: [
      "Attach photos to maintenance records — use your camera or choose from your library (up to 3 photos per entry)",
      "Photos appear as thumbnails in the maintenance history and can be tapped to view full size",
      "Delete maintenance records directly from the component page — with a confirm step to avoid accidents",
      "Boat health score now degrades faster the longer a component is overdue — a component 2× past its service interval hurts the score significantly more than one just past due",
      "Delete trips from the Trips page with inline confirmation",
    ],
  },
  {
    date: "2026-07-29",
    label: "July 2026 update",
    features: [
      "Tap any inventory stat tile (Low stock, Critical missing, Stocked, Expiring soon) to instantly filter the list — tap again to clear",
      "Scan any item with your camera — AI identifies it, matches it to your existing inventory, and lets you add to the count or create a new item in one step",
      "Fixed an issue on some desktop browsers where menus and quick-action buttons weren't responding to clicks",
    ],
  },
  {
    date: "2026-07-10",
    label: "July 2026 update",
    features: [
      "Email notifications — get a daily or weekly boat health summary and instant alerts when a component becomes overdue (configure in Settings → Notifications)",
      "Tap the health score (in the header or on the Home screen) to see a full breakdown of why your score is what it is, with specific recommendations to restore it to 100",
      "Expiry dates on inventory items — get warned in-line when items are expired or expiring within 90 days",
      "Expiring soon tile on the Inventory page shows how many items need attention at a glance",
      "Critical low-stock and expired items now carry higher penalties in the boat health score",
    ],
  },
  {
    date: "2026-07-01",
    label: "July 2026 update",
    features: [
      "Boat specs — capture propulsion, hull design, and hull material during setup and in Settings",
      "Component suggestions now tailored to your boat's propulsion and hull material (e.g. electric motor checks for electric boats, wood hull caulking for wooden vessels)",
      "Dimensions (length, beam, draft) can now be saved against each boat in Settings",
      "Delete a boat and all its data from the Danger Zone in Settings — requires typing the boat name to confirm",
      "Boat description field in Settings — describe your boat in plain English and the AI will use it to suggest the right components and give better maintenance advice",
    ],
  },
  {
    date: "2026-06-27",
    label: "June 2026 update",
    features: [
      "Download a full Boat Report as a PDF — from the Profile tab or by asking the AI",
      "Start/Stop trip timer is now on the Home screen, next to Log Maintenance",
      "Smooth toggle switch to filter low-stock items on the Inventory page",
      "Spinning NautIQ logo while the AI is thinking, scanning, or saving",
      "Reset chat button (↺) to clear the conversation and start fresh",
      "Scroll-to-top button appears on any long page after scrolling down",
      "Components table removed from Maintenance Overview — use the All Components button instead",
      "All primary buttons now use a consistent ocean-blue gradient",
      "AI assistant now stays focused on your boat — off-topic questions are politely declined",
      "Friendlier error message if something goes wrong in the chat",
      "Maintenance gap suggestions on the Home screen — see what components are missing for your boat type",
      "Home screen simplified — quick actions moved to a hamburger menu (☰) to give more space to the chat",
      "Hamburger menu (☰) now works on every page, not just the home screen",
      "Scan item now lets you choose between taking a photo or picking from your device",
      "Stay signed in option on the login page — keeps you logged in on your device securely",
      "GPS location captured automatically when you start and stop a trip — tap coordinates to view on a map",
    ],
  },
];

export const LATEST_RELEASE = CHANGELOG[0];
export const SEEN_KEY = "nautiq_seen_release";
