# TodoShare

Final project for **Framework Programming** (ITS) — 🟢 Beginner-Friendly project: *Todo list*.

TodoShare is a todo list where each user manages their own tasks, organises them into categories, attaches files, and can share some tasks publicly with other users. Every morning, the app emails a reminder for tasks due the next day and a summary of pending tasks.

The main goal was **simplicity**: the simplest solution that meets each requirement, with as few libraries as possible, so that every line can be explained.

## User stories

1. **Create a task** — title, description, priority (low / medium / high), due date, category, and file attachments (JPEG, PNG, PDF).
2. **View my tasks** — paginated list and task details.
3. **Search and filter** — search by title; filter by priority, category, status and due date range.
4. **Mark as complete / incomplete** — one click toggle.
5. **Edit or delete my tasks.**
6. **Organise into categories** — create, rename, delete my categories and assign tasks to them.
7. **View other users' todo lists** — search users and read their public tasks (read-only).
8. **Email reminders** — one day before the due date, plus a daily summary of pending tasks.

## Stack

| Part | Technologies |
|---|---|
| API | NestJS 11, Prisma 6, PostgreSQL, `@nestjs/jwt`, bcrypt, class-validator, Multer, `@nestjs/schedule`, Nodemailer |
| Web | React 19, Vite, React Router, `fetch` |
| Tests | Jest, Supertest, `@nestjs/testing` |
| Local infra | Docker Compose: PostgreSQL (dev), PostgreSQL (tests), Mailpit (fake SMTP server with a web inbox) |

## Database schema

```mermaid
erDiagram
  User ||--o{ Category : owns
  User ||--o{ Task : owns
  Category |o--o{ Task : groups
  Task ||--o{ Attachment : has

  User {
    uuid id PK
    string email UK
    string passwordHash
    string name
    datetime createdAt
  }
  Category {
    uuid id PK
    string name "unique per user"
    uuid userId FK
    datetime createdAt
  }
  Task {
    uuid id PK
    string title
    string description "optional"
    enum priority "LOW | MEDIUM | HIGH"
    datetime dueDate "optional, midnight UTC"
    boolean isCompleted
    boolean isPublic
    uuid userId FK
    uuid categoryId FK "optional"
    datetime createdAt
    datetime updatedAt
  }
  Attachment {
    uuid id PK
    string storedName
    string originalName
    string mimeType
    int size
    uuid taskId FK
    datetime createdAt
  }
```

- Deleting a user deletes their categories and tasks (cascade).
- Deleting a category keeps its tasks; their `categoryId` becomes `null` (`SetNull`).
- Deleting a task deletes its attachments, both the rows and the files on disk.

## API

All routes are prefixed with `/api`. Every route needs `Authorization: Bearer <accessToken>`, except register, login and refresh.

| Method | Route | Description |
|---|---|---|
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Get an access token (15 min) and a refresh token (7 days) |
| POST | `/auth/refresh` | Exchange a refresh token for a new pair of tokens |
| GET | `/auth/me` | Current user |
| GET | `/categories` | My categories, with their number of tasks |
| POST / PATCH / DELETE | `/categories`, `/categories/:id` | Create, rename, delete a category |
| GET | `/tasks?search=&priority=&categoryId=&status=todo\|done&dueFrom=&dueTo=&page=&limit=` | My tasks, filtered and paginated |
| GET | `/tasks/:id` | One task: mine, or another user's public task |
| POST | `/tasks` | Create a task |
| PATCH | `/tasks/:id` | Edit a task |
| PATCH | `/tasks/:id/toggle` | Mark as done / not done |
| DELETE | `/tasks/:id` | Delete a task and its files |
| POST | `/tasks/:id/attachments` | Upload one file (multipart field `file`) |
| DELETE | `/tasks/:id/attachments/:attachmentId` | Remove an attachment |
| GET | `/users?search=&page=` | Other users, with their number of public tasks |
| GET | `/users/:id` | A user's name |
| GET | `/users/:id/tasks?page=` | A user's public tasks |
| POST | `/reminders/send-now` | Send my reminder and summary emails now (demo) |

Lists always return `{ data, meta: { page, limit, total, totalPages } }`.

### Access rules

| Situation | Status |
|---|---|
| Missing, invalid or expired access token | 401 |
| Invalid body or query (unknown field, wrong type, weak password…) | 400 |
| Edit, toggle or delete someone else's task; read their private task | 403 |
| Resource not found (or another user's category) | 404 |
| Email or category name already used | 409 |
| Uploaded file bigger than 2 MB | 413 |

## Getting started

Requirements: Node.js 22+, pnpm, Docker.

```bash
# 1. Databases and mail server
docker compose up -d

# 2. API (http://localhost:3000/api)
cd api
pnpm install
cp .env.example .env          # then change the two JWT secrets
pnpm prisma migrate dev
pnpm prisma db seed           # Alice and Bob, password Password123!
pnpm start:dev

# 3. Web (http://localhost:5173)
cd ../web
pnpm install
cp .env.example .env
pnpm dev
```

- Mailpit inbox: <http://localhost:8025>
- Demo accounts: `alice@todoshare.local` and `bob@todoshare.local`, password `Password123!`

## Tests

The tests are end-to-end: they start the real NestJS application with the same setup as `main.ts`, send HTTP requests with Supertest, and use a separate PostgreSQL database (port 5433, settings in `api/.env.test`). The mail service is mocked.

```bash
cd api
cp .env.test.example .env.test
pnpm test:e2e
pnpm test:cov                 # fails below 70 % coverage
```

Current result: **83 tests in 8 suites**, coverage **99 % lines, 81 % branches, 97 % functions**.

| File | What it covers |
|---|---|
| `auth.e2e-spec.ts` | Register validation, login, `/auth/me`, refresh tokens |
| `categories.e2e-spec.ts` | Category CRUD, duplicates, other users' categories |
| `tasks.e2e-spec.ts` | Task CRUD, owner checks (403), search, filters, pagination |
| `attachments.e2e-spec.ts` | Upload 201 / 400 / 401 / 403 / 404 / 413, file served, deletion |
| `users.e2e-spec.ts` | User search, public tasks only, no email leaked |
| `reminders.e2e-spec.ts` | Due-tomorrow reminders, daily summaries, `send-now` |
| `user-flow.e2e-spec.ts` | Register → login → category → task → upload → read → toggle → shared read-only |

## Simplicity choices and their limits

| Choice | Why | Limit / next step |
|---|---|---|
| Refresh token is a JWT, stored in `localStorage` | No database table, very little code | It cannot be revoked before it expires; an httpOnly cookie plus a token table would be safer |
| One user type, no roles | The project does not need several user types | — |
| `AuthGuard` written by hand, no Passport | One short class to read and explain | — |
| File type checked with the MIME type sent by the browser | Simple Multer `fileFilter` | A renamed file could pass; checking the file's first bytes would be stricter |
| Emails as plain text built with template strings | No template engine | No HTML formatting |
| Files stored on the local disk | Required by the project | Not suitable for several servers |

## Project files

- `PLAN.md` — project plan (in French)
- `TASKS.md` — implementation checklist (in French)
- `VIDEO_SCRIPT.md`, `presentation/` — video plan, slides and script
- `youtube.link` — link to the unlisted presentation video
