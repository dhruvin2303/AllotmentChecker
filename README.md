# IPO Bar

The Expo app tracks public Indian IPOs and keeps a separate result log for each applicant.

## Data and deployment

The native app reads [Groww’s public IPO calendar](https://groww.in/ipo) directly. The web app uses the same parser through the Expo Router endpoint `GET /ipos`. Deploy web with Expo server output and the API route enabled. Static file hosting alone cannot refresh the calendar.

The adapter reads embedded page data. Changes to Groww’s HTML or field names can interrupt refreshes. It fetches up to ten detail pages for open or recently closed offers and matches their symbols before accepting dates or registrar information. The web server caches responses for five minutes. The app refreshes on launch, on returning to the foreground, every fifteen minutes while active, and on demand. The timestamp records retrieval time. Subscription figures can lag the market.

Missing values remain unavailable. Minimum amounts use the upper offer price times the published minimum bid quantity. A closed offer remains awaiting until the source reports an announcement or listing. The calendar does not provide GMP. Local reminders use 9 AM India time on the expected date and depend on device permissions. There is no background market polling.

## Personal data

The default Angel One view supports manual records from [IPO Orders](https://www.angelone.in/knowledge-center/ipo/how-to-check-ipo-allotment-status). Automatic Angel One lookup requires an authorized source for application-level outcomes.

**Check my IPO allotment → Upstox** calls the authenticated [Upstox IPO orders API](https://upstox.com/developer/api-documentation/get-ipo-orders/) directly from the device. This personal utility uses [manual token generation](https://upstox.com/developer/api-documentation/authentication/). In Upstox Developer Apps, select your app and generate an access token. Enter it only in your trusted local build. Never commit it, share it in chat, embed it in the app, or include it in screenshots or network logs. For a public multi-user deployment, replace manual token entry with Upstox OAuth and a server-side code exchange.

The lookup only reads the authenticated account's orders. It does not match a saved PAN to a brokerage account. Explicit final application or order statuses determine results. A payment hold, missing order or zero quantity alone cannot determine non-allotment. The app does not persist the broker token or order list. Switching away from the checker clears the session. The manual result log is separate.

The app does not submit PANs to the calendar service. Profiles, results, and the last calendar are stored in unencrypted AsyncStorage. Backups contain sensitive data in plain text. Use synthetic identifiers for testing.

## Local checks

Run these commands from the project root with Node 22.18 or later with TypeScript stripping enabled.

```sh
npx @expo/agent-cli dev --web
node --test tests/*.test.mjs
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
npx @expo/agent-cli smoke --ios
npx @expo/agent-cli smoke --android
```

For a manual cache check, load the calendar once, block the /ipos request in browser developer tools, and reload. The previous records should remain visible with a cached timestamp.
