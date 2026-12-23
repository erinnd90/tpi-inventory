# tpiOS

The Pool Initiative's team app (team messaging with the H2Bro assistant, plus Fleet for trucks and inspections and Supply for inventory; techs see the two as one Fleet & Supply tab). This repository holds only the app's screens (`index.html`), served by GitHub Pages. All data, users and passwords live in a private Google Sheet behind a Google Apps Script web app.

The site is published from the `gh-pages` branch, which `.github/workflows/publish.yml` rebuilds from `main` on every merge. Don't edit that branch by hand.
