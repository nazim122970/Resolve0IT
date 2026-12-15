# ResolveIT: Publish steps

What can go where:

| Part | GitHub | Vercel | Installer file |
|---|---|---|---|
| Source code of everything | Yes | - | - |
| Student web app | static page only | Yes | - |
| Backend API | code only | Yes (needs cloud MySQL) | - |
| MySQL database | SQL file only | No (use a cloud MySQL) | - |
| Desktop app (Electron) | code + Releases | No | Yes (.exe) |

Do Part 0 first. If it does not run on your computer, do not publish.

## Part 0. Run it on your computer
1. Install Node.js (LTS), MySQL and Git.
2. Follow README.md (schema, `backend/.env`, `npm install`, `npm run seed`, `npm start`).
3. Open http://localhost:3000, register a student, then run the desktop app (`cd desktop`, `npm install`, `npm start`).
4. Do the quick test in README.md.

## Part 1. GitHub
1. github.com > New repository > name `ResolveIT` > do NOT add a README > Create.
2. In a terminal inside the `resolveit` folder:
   ```
   git init
   git add .
   git commit -m "ResolveIT first version"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/ResolveIT.git
   git push -u origin main
   ```
3. Check on GitHub: there must be NO `.env` file and NO `node_modules` folder.
4. Settings > Collaborators: add your team.

## Part 2. Cloud MySQL (needed for Vercel)
Vercel cannot run MySQL. Make a MySQL database on a cloud service that has a free plan (for example TiDB Cloud, Aiven or Railway). Free plans and limits change, so check their sites.
1. Create the database and note: host, port, user, password, database name.
2. Run `database/schema.sql` on it (if the service already gives you a database name, delete the first two lines `CREATE DATABASE ...` and `USE ...` from the file first, and use that database name).
3. On your computer, edit `backend/.env`: put the cloud host, port, user, password, database name, and set `DB_SSL=true`.
4. Run `npm run seed` inside `backend` once. This creates the first admin and technician in the cloud database.

## Part 3. Vercel (student web app + API)
1. vercel.com > sign in with GitHub > Add New > Project > pick `ResolveIT`.
2. Framework Preset: Other. Root Directory: leave as the repository root (do not pick a subfolder). It reads `vercel.json`.
3. Environment Variables (add all): `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL` = `true`, `JWT_SECRET` (a long random text).
4. Click Deploy. You get a link like `https://resolveit-xxxx.vercel.app`.
5. Open the link and register a student. If sign in fails, open the project on Vercel > Logs to read the error.
Note: this Vercel setup was prepared but not tested on Vercel itself.

## Part 4. Desktop app installer
1. Point the desktop app to your live API. In `desktop/renderer/js/api.js` change `http://localhost:3000/api` to `https://YOUR-VERCEL-LINK/api`. In `desktop/renderer/index.html` change `connect-src http://localhost:3000` to `connect-src https://YOUR-VERCEL-LINK`.
2. In `desktop` run `npm install` then `npm run build`. The installer is in `desktop/dist/` (build on Windows for a .exe).
3. GitHub > Releases > Create a new release > tag `v1.0.0` > drag the installer in > Publish release.

## For class
- GitHub link (code + README), Vercel link (student web app), Releases link (desktop installer).
- If the Vercel part fails, show everything running on localhost. That is enough for a course project.

## Do not forget
- Change the seed passwords (`Admin@123`, `Tech@123`) after the first sign in.
- Never upload `.env`.
