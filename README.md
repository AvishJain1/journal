<div align="center">

<img src="icons/icon.svg" width="88" alt="Nightjar icon">

# Nightjar

**A private journal, encrypted on your device with a passphrase only you know.**

Free, works offline, installs to your home screen, and needs no account.

[**Open Nightjar →**](https://avishjain1.github.io/journal/)

<img src="docs/screenshots/home.png" width="760" alt="Today: tonight's moon and a question">

</div>

## Why

A journal is only honest if nobody else can read it. Plenty of apps put a PIN screen over plain text. Nightjar encrypts every entry and photo before it's stored, so without your passphrase there's nothing to read.

## Features

- **A real lock.** AES-256-GCM, with a key made from your passphrase. It locks itself after a few minutes, or straight away with `L`.
- **An easy start.** A new question each day, or a blank page. Entries save as you type.
- **The moon you wrote under.** Each entry shows that night's moon, worked out from the date. The sky on the front page follows the time of day.
- **Your year as a night sky.** Every day you wrote is a star, joined into a constellation for each month. Longer entries shine brighter and colour shows your mood.
- **A calendar.** See the month at a glance, with the mood of each day. Press an empty day to fill it in.
- **Mood trends.** How each month went, which weekdays are brightest, and how you feel around each tag.
- **Looking back.** What you wrote on this date a year ago, or six, three or one month ago.
- **Photos,** encrypted too. Location and camera details are removed when you add them.
- **Search** through everything, and filter by mood or tag. Tags are encrypted with the rest.
- **Yours.** Encrypted backup and restore, a plain Markdown export, light and dark, offline. No account and no server.

New here? A guided tour starts the first time you open it, and lives in Settings after that.

## Screenshots

<img src="docs/screenshots/year.png" width="49%" alt="A year of entries as constellations">
<img src="docs/screenshots/calendar.png" width="49%" alt="A month in the calendar">
<img src="docs/screenshots/mood.png" width="49%" alt="Mood by month, weekday and tag">
<img src="docs/screenshots/entries.png" width="49%" alt="Search">
<img src="docs/screenshots/dark.png" width="49%" alt="Dark theme">
<img src="docs/screenshots/setup.png" width="49%" alt="Choosing a passphrase">
<img src="docs/screenshots/phone.png" width="24%" alt="Today on a phone">
<img src="docs/screenshots/phone-calendar.png" width="24%" alt="The calendar on a phone">
<img src="docs/screenshots/phone-year.png" width="24%" alt="The year on a phone">

## How the lock works

```
passphrase ── PBKDF2-SHA-256, 600,000 rounds ──▶ wrapping key ── AES-GCM ──▶ data key ── AES-GCM ──▶ each entry and photo
```

- The data key is random. Changing your passphrase re-wraps that one key, so nothing else needs rewriting.
- Every save uses a fresh random IV. A record's name is authenticated with its contents, so records can't be altered or swapped without being noticed.
- Keys are held in memory as non-extractable and dropped, along with the decrypted text, when the journal locks.
- It's all in `js/vault.js`, about 90 lines on top of the browser's own WebCrypto.

What it doesn't hide: how many entries and photos there are, and roughly how big. It can't protect you from someone who can watch your screen or keyboard, from malicious browser extensions, or from a weak passphrase. **It hasn't been independently audited.**

**If you forget the passphrase, your journal can't be recovered.** Keep a backup and remember the passphrase that goes with it.

## The rest

- `js/moon.js` finds the moon's phase from the main terms of its orbit. The tests compare it with five known new and full moons, including the eclipses of April 2024 and August 2026.
- `js/journal.js` does search, looking back, the constellations and the Markdown export.

## Limits

- Encryption needs a secure page: `https://` or `localhost`.
- There's no sync. To move to another device, back up here and restore there.
- Clearing the browser's site data deletes the journal, so back up now and then.

## Run it locally

```bash
git clone https://github.com/AvishJain1/journal.git
cd journal
npm start   # serves http://localhost:8080 (needs Python 3)
npm test    # runs the logic tests (Node 20+)
```

There is nothing to install or build. If you change a file, bump `VERSION` in `sw.js` so installed copies update.

Fonts are bundled under the SIL Open Font License; the licence texts are in `fonts/`.
