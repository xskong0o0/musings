# Musings

**Capture · Revisit · Apply**

A private notebook for thoughts worth keeping—and using.

## Features

- Create, edit, search, and delete notes.
- Automatic date (`YYMMDD`), time (`HHMMSS`), and daily ID (`0001–9999`).
- Reading cards with Edit and Delete in the three-dot menu.
- Manual Revisit and Apply counters. Browsing and autoplay do not count.
- Full-screen playback with shuffle, on-device speech, and adjustable timing.
- Real-time sync across devices using Firebase.
- English-first UI with optional Chinese assistance (CN).
- Self-hosted Lora and Yanone Kaffeesatz fonts.
- JSON backup and import, plus Markdown export.

New notes retain their creation time and time zone. Existing IDs never change.

## Usage

Open a note to read it. Select **Revisit** or **Apply** to record an action. Select **Play** for continuous playback. Playback settings are in the three-dot menu.

Press **N** to create a note, or **Ctrl/⌘ + Enter** to save.

## Deployment

The Firebase web configuration is already included. No framework or build step is required.

1. Enable Email/Password authentication and create your private account.
2. Create the default Firestore database and publish owner-only security rules.
3. Add your GitHub Pages domain to Firebase's authorized domains.
4. Upload the project files to a GitHub repository, preserving the folder structure.
5. Enable GitHub Pages from `main` / root.
6. Sign in with the same account on each device.

Use the browser's **Install app** or **Add to Home Screen** option to install Musings.

## Privacy and offline use

Access is controlled by Firebase Authentication and Firestore Security Rules. Never commit your real UID, password, admin key, or private backups to a public repository. The included rules file is a template.

Cloud data is not end-to-end encrypted. Cloud writes require a connection; drafts stay on the device until saved. Export a backup before clearing browser data or switching from local mode.

Speech uses available on-device voices only. Background and lock-screen playback depend on the browser and operating system.

## Project structure

```text
index.html        Entry point
styles/           UI styles
scripts/          App logic, core rules, playback, language UI
data/             Local storage, Firebase, security rules
assets/           Icons and locally hosted fonts
tests/            Logic and simulated interaction tests
manifest.webmanifest
sw.js             PWA cache
```

## Tests

```sh
node tests/core.test.cjs
node tests/local.test.cjs
node tests/auth-gate.test.cjs
node tests/playback.test.cjs
node tests/ui-flow.test.cjs
node tests/i18n.test.cjs
```

For updates, replace the project files without changing the Firebase project or site URL. Existing cloud notes and counters remain intact.
