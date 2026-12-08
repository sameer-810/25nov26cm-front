# Google Play publishing checklist

Nothing here has been submitted. Work down the list; items marked **You** need the academy's own accounts, keys or decisions.

## 1. Before building

- [x] App name is "Akbar Academy IT" in the listing and on the phone (`expo-app/app.json` → `name`).
- [ ] **You** Confirm the package name `com.nfskills.portal`. It can never be changed after the first upload.
- [ ] **You** Confirm the address the app opens. It is `https://portals.nfskills.com` unless the `EXPO_PUBLIC_WEB_URL` build variable says otherwise.
- [x] App icon, adaptive icon and splash use the supplied logo (`expo-app/assets/icon.png`, `adaptive-icon.png`, `splash-icon.png`).
- [x] `npx expo config` reads the configuration without errors; `npm run typecheck` passes.
- [x] `eas.json` keeps both profiles: `preview` (installable APK) and `production` (AAB for Play, version code raised automatically).

## 2. Build

Run inside `expo-app/`, signed in to the Expo account that owns the project (`timetime77783s-team`):

```
npx eas-cli build --platform android --profile preview      # APK to test on a phone
npx eas-cli build --platform android --profile production   # AAB for Play
```

- [ ] **You** Install the preview APK on a real phone and check: sign-in, attendance with location, a proctored test with the camera, a file download (Excel/PDF), the back button.
- [ ] **You** Keep the upload keystore that EAS creates (or the one already used). Never commit it. `keystore.jks` in the repository root is already ignored by git; keep it that way and keep a backup somewhere safe.

## 3. Play Console setup

- [ ] **You** Create the app in Play Console (one-time US$25 developer account).
- [ ] Main store listing: paste the text from `play-store-description.md`; upload `android/icon-512.png`, `android/feature-graphic.png` and 2 to 8 phone screenshots.
- [ ] **You** Publish `privacy-policy.md` at a public web address and enter that address.
- [ ] App access: the app needs a sign-in. Give Google's reviewers a working test username and password (create a test student; do not use a real person's account).
- [ ] Ads: **No**, the app contains no ads.
- [ ] Content rating: fill in the questionnaire (education app, no user-to-user chat with strangers, no violence, no gambling).
- [ ] Target audience: choose the ages of the academy's students. If under 13 is included, Play's Families policy applies.
- [ ] Data safety: use the table below.
- [ ] **You** New personal developer accounts must run a closed test with at least 12 testers for 14 days before production access. Start with the Internal testing track (`eas.json` already submits there as a draft).

## 4. Data safety form (draft answers to confirm)

Does the app collect or share user data? **Yes.** Is all data encrypted in transit? **Yes.** Can users ask for deletion? **Yes**, by contacting the academy.

| Data type | Collected | Shared with third parties | Required | Purpose |
|---|---|---|---|---|
| Name | Yes | No | Required | App functionality, account management |
| Email address | Yes | No | Required | App functionality, account management |
| Phone number | Yes | No | Required | App functionality |
| Address | Yes | No | Optional | App functionality |
| User IDs (username, student ID) | Yes | No | Required | App functionality, account management |
| Approximate and precise location | Yes | No | Optional (only when marking attendance) | App functionality |
| Photos | Yes | No | Optional (proctored tests, attachments) | App functionality |
| Files and documents | Yes | No | Optional | App functionality |
| Purchase history (fee records) | Yes | No | Required | App functionality |
| Other user-generated content (test answers, tickets, assistant questions) | Yes | No | Required | App functionality |
| App interactions / sign-in activity | Yes | No | Required | Security |

"Shared" in Play's form excludes service providers working on the academy's behalf (hosting, file storage, Google Gemini for assistant answers). If the academy sends data to anyone else, change the answer.

Not collected: contacts, messages, calendar, health, financial account or card numbers, audio, browsing history, advertising ID.

## 5. Permissions declared by the app

| Permission | Why |
|---|---|
| Camera | Proctored MCQ tests; attaching a photo |
| Fine and coarse location | Checked once when attendance is marked, if the academy requires it |
| Microphone | **Blocked** in `app.json`; the app does not record audio |

The app does not use push notifications or deep links.

## 6. Release

- [ ] Upload the AAB to Internal testing, add testers, install from Play and re-check the phone tests above.
- [ ] Promote to Closed testing, then Production, when Play allows it.
- [ ] For later releases, build again with the `production` profile; the version code goes up by itself. Raise `version` in `app.json` when the release is a visible update.
