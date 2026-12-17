# tpiOS

The Pool Initiative's team app (team messaging with the H2Bro assistant, plus Fleet & Supply for inventory, trucks and inspections). This repository holds only the app's screens (`index.html`), served by GitHub Pages. All data, users and passwords live in a private Google Sheet behind a Google Apps Script web app.

## Test copy

Every change can be tried on a test copy before it reaches the team:

- **Live app:** https://erinnd90.github.io/tpi-inventory/ (always the `main` branch)
- **Test copy:** https://erinnd90.github.io/tpi-inventory/test/ (the newest pull request into `main`)

Opening or updating a pull request puts it on the test copy automatically (see `.github/workflows/publish.yml`). Merging the pull request is what pushes it to the live app. To show something else on the test copy, open Actions > "Publish live app and test copy" > Run workflow and type a PR number or branch name.

The test copy has an orange TEST tag at the top (red when it is using live data), keeps its sign-in and settings apart from the live app on the same phone, installs as its own "tpiOS Test" app, and has phone alerts turned off. It talks to the test server set in `.github/test-site.json`; while that is blank it uses the live server and live data.

The site is published from the `gh-pages` branch, which the workflow rebuilds. Don't edit that branch by hand.
