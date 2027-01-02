# URBORR team tasks

Website for the Urborr team task app: https://freelanceromarr.github.io/urborr-app/

GitHub Pages publishes the `main` branch by itself, about 1 to 2 minutes after each push.

- `index.html`, `css/`, `js/`: the website
- `js/config.js`: public addresses only. Never put passwords or secret keys in this repository.
- After changing a file in `js/` or `css/`, raise the `?v=` number in `index.html` so browsers load the new version.

The backend (rules, emails, saving to the sheet) is not here. It runs in Google Apps Script, attached to the URBORR_MASTER sheet.

The Farm section (`js/farm.js`) uses a second private sheet, Urbor Farm Finance - Crop Cycles. Renaming its tabs or column headings stops that section until the names are put back.
