# Google Play listing text

Paste each block into Play Console → Grow → Store presence → Main store listing.

## App name (30 characters max)

```
Akbar Academy IT
```

16 characters. It matches the app's label on the phone (`expo-app/app.json` → `name`).

## Short description (80 characters max)

```
Courses, batches, lectures, attendance, tests and fees for students and staff.
```

78 characters.

## Full description (4,000 characters max)

```
Akbar Academy IT is the academy's own portal for students, teachers and office staff. Sign in with the account the academy gives you and everything about your course is in one place.

FOR STUDENTS
• See your courses, your batches and who teaches them
• Check this week's lectures and what each one covers
• Mark your attendance and see your attendance record
• Take MCQ tests and see your results
• View your fees, payments and receipts
• Raise a support ticket when you need help

FOR TEACHERS
• See your batches and the students in each
• Schedule lectures ahead of time and share them with the batch
• Mark lecture attendance and record make-up classes
• Track each student's progress through the syllabus
• Set and review MCQ tests

FOR THE ACADEMY OFFICE
• Admissions: take an application through to enrolment
• Courses and batches: plan upcoming batches, assign teachers and students before the start date
• Student records: each student's courses, batches, teacher, dates and a full history of changes
• Move a student between batches without losing their attendance
• Fees: invoices, payments and receipts
• Leads and enquiries, staff attendance, leave and expense claims
• Reports you can download as Excel or PDF
• A built-in assistant that answers questions from the academy's own guide

ACCOUNTS
This app is for people who already have an account with the academy. There is no public sign-up: ask the academy office for your username.

PERMISSIONS
• Camera: only during proctored tests, and when you choose to attach a photo
• Location: only when you mark attendance, if the academy asks for it
• Photos and files: only the ones you choose to attach
```

## Feature highlights

1. One sign-in for students, teachers and office staff
2. Batches planned and filled before they start
3. Lectures scheduled ahead, with attendance per lecture
4. Every student's courses, batches and history on one screen
5. Fees, receipts and reports on the phone

## Category and contact

| Field | Value |
|---|---|
| App category | Education |
| Tags | Education, Productivity |
| Email | the academy's support address (required by Play) |
| Website | https://portals.nfskills.com |
| Privacy policy URL | the public address where `privacy-policy.md` is published (required) |

## Graphics

| Asset | File | Size |
|---|---|---|
| App icon | `android/icon-512.png` | 512 × 512, 32-bit PNG |
| Feature graphic | `android/feature-graphic.png` | 1024 × 500, PNG without transparency |
| Phone screenshots | `android/screenshots/01` to `08` | 1080 × 1920 (9:16) |
| Captioned screenshots | `android/promotional/01` to `08` | 1080 × 1920 (9:16) |

Play takes 2 to 8 phone screenshots. Upload either the plain set or the captioned set, not both. All of them are real screens of the app showing sample data (invented names).

To rebuild the icons and graphics after a logo change, run from the repository root:

```
python store-assets/make-assets.py store-assets/logo-source.png
```
