# rajveersanghvi86-afk.github.io

My portfolio, live at https://rajveersanghvi86-afk.github.io

It's an installable web app (PWA): open it in Chrome on your phone, then tap **Install app** (or menu > **Add to Home screen**).

- `index.html`: the page and all the project text
- `style.css`: colours and layout
- `app.js`: the interactive eye in the header and the install button
- `sw.js`, `manifest.webmanifest`, `icons/`: what makes it installable

When you change the site, bump `CACHE` in `sw.js` (for example `rajveer-v2`) so installed copies update.
