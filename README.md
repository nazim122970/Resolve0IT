# ResolveIT: IT Helpdesk and Asset Management System

One system, three roles, one login API.

| Role | App | What they do |
|---|---|---|
| Student | Web app (`web/`) | Register with a DIU email, open tickets, track status, comment |
| Technician | Desktop app (`desktop/`) | See assigned tickets, start work, mark solved, comment |
| Admin | Desktop app (`desktop/`) | See all tickets, assign, manage assets and users, reports |

The role is stored in the database and checked by the server on every request.

The login page (same in the web app and the desktop app) has three buttons: Student, Technician and Admin. Each opens its own sign-in form. Only the Student form has "Create a student account". The web app and the desktop app share the same screens, so any role can sign in on either; the usual plan is students on the web and technician/admin on the desktop.

## Tech stack
HTML, CSS, JavaScript (web) | Electron.js (desktop) | Node.js + Express (API) | MySQL (database) | Git + GitHub

## Folders
- `database/schema.sql`: tables (users, tickets, comments, assets)
- `backend/`: Express REST API (JWT login, bcrypt passwords, role checks)
- `web/`: student web app (served by the backend)
- `desktop/`: Electron app for technician and admin

## How to run (Windows, macOS or Linux)
Install Node.js (LTS) and MySQL first.

1. **Database.** Run `database/schema.sql` in MySQL (Workbench or `mysql -u root -p < database/schema.sql`).
2. **Backend.**
   ```
   cd backend
   copy .env.example .env      (macOS/Linux: cp .env.example .env)
   ```
   Open `.env`, put your MySQL password and a long random `JWT_SECRET` (leave `DB_SSL=false` on your own computer). Then:
   ```
   npm install
   npm run seed
   npm start
   ```
   `npm run seed` creates the first accounts:
   - admin: `admin@resolveit.com` / `Admin@123`
   - technician: `karim@resolveit.com` / `Tech@123`
   Change these passwords after the first sign in.
3. **Student web app.** Open http://localhost:3000 and register with a DIU email such as `251-35-058@diu.edu.bd`.
4. **Desktop app** (backend must be running).
   ```
   cd desktop
   npm install
   npm start
   ```
5. **Make an installer** (optional): `npm run build` inside `desktop/`. The installer appears in `desktop/dist/`.

## Quick test
1. Student registers and opens a ticket.
2. Admin signs in on the desktop app, opens the ticket and assigns it to Karim.
3. Technician signs in, opens the ticket, presses Start work, then Mark solved.
4. Student refreshes and sees the new status and comments.
5. Admin opens Reports.

## Security notes
- Passwords are hashed with bcrypt. Tokens (JWT) expire in 8 hours.
- Every protected route checks the role on the server.
- All SQL uses placeholders (no SQL injection).
- Never upload `.env` to GitHub (it is already in `.gitignore`).
- Only Admin can create Technician accounts. Students cannot become Admin.

## Publishing (full steps are in PUBLISH_STEPS.md)
- Push the code to GitHub.
- Put the desktop installer in GitHub Releases so others can download it.
- GitHub Pages can only show static pages, so the backend and database run on your own computer for the demo.
- Vercel can host the student web app and the API (see `vercel.json` and `api/index.js`), but it needs a cloud MySQL database. The Electron desktop app cannot be hosted on Vercel; it is an installer.
