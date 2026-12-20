# TodoShare — Video script

Target length: about 20 minutes. Webcam visible the whole time.
Order: **introduction → code walkthrough → live demo of every user story → conclusion.**

How to read this script:
- Normal text: what you **say**.
- `[SHOW]`: the file to open in VS Code. Highlight the lines you talk about with the mouse.
- `[DO]`: what you click in the browser.

Before recording:

```bash
cd ~/delivery/ITS/framework/final_project && docker compose up -d
cd api && pnpm prisma db seed && pnpm start:dev     # terminal 1
cd web && pnpm dev                                  # terminal 2
```

Open <http://localhost:5173> (logged out) and <http://localhost:8025> (Mailpit, click "Delete all").
Have ready: a small PNG, a PDF, a `.txt` file, and an image bigger than 2 MB.

---

# Part 1 — Introduction (about 1 min)

`[SHOW]` The project folder in VS Code.

Hello, my name is Mikal Zheng, and this is my final project for Framework Programming.

I chose the todo list project. I called it TodoShare. Each user can create tasks, organise them into categories, attach files to them, and make some tasks public so that other users can read them. The application also sends reminder emails.

In this video, I will first explain the source code, feature by feature. Then, at the end, I will do a live demonstration of every user story.

The project has two parts. The `api` folder is the backend, written with NestJS, Prisma and PostgreSQL. The `web` folder is the frontend, written with React and Vite. And this `docker-compose.yml` file starts three services: the development database, a second database used only by the tests, and Mailpit, which is a fake mail server with a web inbox, so I can see the emails without sending real ones.

---

# Part 2 — Code walkthrough (about 14 min)

## 2.1 Database and application setup (about 1.5 min)

`[SHOW]` `api/prisma/schema.prisma`

Here is the database schema. There are only four tables. A user has categories and tasks. A task has a title, an optional description, a priority, an optional due date, and two booleans: is it completed, and is it public. A task can belong to a category, and it can have attachments.

All the IDs are UUIDs, so nobody can guess the id of another task. When a user is deleted, their tasks are deleted too, with `onDelete: Cascade`. But when a category is deleted, its tasks are kept: `onDelete: SetNull` just removes the link.

`[SHOW]` `api/src/main.ts`, then `api/src/app.setup.ts`

`main.ts` creates the application and calls `configureApp`. This function sets the `/api` prefix, allows CORS only from the frontend, serves the uploaded files, and adds a global validation pipe. With `whitelist` and `forbidNonWhitelisted`, any field that is not declared in a DTO is rejected with a 400 error. The tests call the same function, so they run with exactly the same configuration as the real server.

`[SHOW]` `api/src/app.module.ts`, then the `api/src/tasks/` folder

The app module lists all the modules. Every feature follows the same NestJS structure: a module that connects everything, a controller that handles HTTP, a service that contains the logic, and DTOs that describe and validate the data.

## 2.2 Authentication (about 3 min)

`[SHOW]` `api/src/auth/dto/register.dto.ts`

This is the DTO for registration: the shape of the data the API accepts. Each field has validation decorators from class-validator. The email must be a valid email. The password needs at least eight characters, and this regular expression requires a lowercase letter, an uppercase letter and a digit. The name is required. The `Transform` decorators remove extra spaces, and put the email in lowercase.

`[SHOW]` `api/src/auth/auth.controller.ts`

The controller has four routes: register, login, refresh, and "me", which returns the logged-in user. It only receives the request and calls the service.

`[SHOW]` `api/src/auth/auth.service.ts` → `register()`

In the service, `register` first checks that the email is not already used, otherwise it returns 409 Conflict. Then the password is hashed with bcrypt, so it is never stored in plain text. The `select` makes sure the password hash is never sent back in the response.

`[SHOW]` same file → `login()` and `generateTokens()`

`login` finds the user and compares the password with bcrypt. If the email does not exist or the password is wrong, I return the same message: "Invalid email or password". This way, nobody can find out which emails are registered.

Then `generateTokens` creates two JSON Web Tokens. The access token lasts fifteen minutes and is sent with every request. The refresh token lasts seven days and is only used to get new tokens. They are signed with two different secrets, so an access token can never be used as a refresh token.

`[SHOW]` same file → `refresh()`

The refresh method verifies the refresh token with its secret. If it is valid, it returns a new pair of tokens. Otherwise, 401.

`[SHOW]` `api/src/auth/auth.guard.ts`

This guard protects the routes. It reads the `Authorization` header, which must look like "Bearer" followed by the token. It verifies the token with the access secret. If anything is wrong, it throws 401 Unauthorized. If the token is valid, it puts the user id and email on the request, and the controllers read them with my `CurrentUser` decorator. I apply this guard with `@UseGuards(AuthGuard)` on every protected controller.

`[SHOW]` `web/src/api.ts` → `apiRequest()`

On the frontend, every API call goes through this function. It adds the access token to the headers. The tokens are stored in local storage. If the API answers 401, because the access token expired, the function calls the refresh endpoint once and replays the same request. If the refresh also fails, the user is logged out and sent to the login page.

`[SHOW]` `web/src/auth.tsx` → `RequireAuth`

`AuthProvider` keeps the logged-in user for the whole React app, and `RequireAuth` protects the pages: if nobody is logged in, it redirects to the login page.

To keep things simple, I store the tokens in local storage. The limit is that a refresh token cannot be cancelled before it expires. A safer version would keep it in an httpOnly cookie and store it in the database.

## 2.3 Creating tasks and uploading files (about 2.5 min)

`[SHOW]` `api/src/tasks/dto/create-task.dto.ts`

The create task DTO has validation decorators on each field. Only the title is required. The priority must be one of the values of the `Priority` enum: low, medium or high. The due date must be a valid date, and the category id must be a UUID. The update DTO is the same with every field optional, thanks to `PartialType`.

`[SHOW]` `api/src/tasks/tasks.controller.ts`

The tasks controller has the six routes of the CRUD: list, read one, create, update, toggle, and delete. `ParseUUIDPipe` checks that the id in the URL is a valid UUID, otherwise 400.

`[SHOW]` `api/src/tasks/tasks.service.ts` → `create()`

In the service, if a category is given, I check that it belongs to the current user. Otherwise, someone could put a task in another user's category. Then I create the task with Prisma. The small function `toDueDate` converts the date text into a `Date` object.

`[SHOW]` `api/src/tasks/upload-options.ts`

For the upload I use Multer, which is included in NestJS. These are its options. `diskStorage` saves the file in the uploads folder, with a random UUID as its name, so two files can never overwrite each other. `limits.fileSize` is two megabytes: above that, NestJS automatically answers 413 Payload Too Large. And `fileFilter` checks the file type: if it is not JPEG, PNG or PDF, I return a 400 Bad Request.

`[SHOW]` `api/src/tasks/attachments.controller.ts`, then `attachments.service.ts` → `add()`

The controller uses `FileInterceptor` with these options. In the service, I first check that I am the owner of the task. If I am not, I delete the file that Multer already saved, and the error is sent back. If everything is fine, I save the attachment in the database, with its original name, type and size.

## 2.4 Listing, searching and filtering (about 2 min)

`[SHOW]` `api/src/tasks/dto/task-query.dto.ts`

This DTO describes the query parameters of the list. All the filters are optional, and they are validated: the priority must exist, the status is "todo" or "done", and the dates must be real dates. It extends `PaginationQueryDto`, which adds `page` and `limit`, with a maximum of fifty per page.

`[SHOW]` `api/src/tasks/tasks.service.ts` → `buildWhere()`

`buildWhere` builds the Prisma filter. It always starts with my user id, so I can only see my own tasks. Then it adds one condition for each filter that was given. For the search, `contains` with `mode: 'insensitive'` ignores upper and lower case. Prisma always uses parameterised queries, so this is safe from SQL injection.

`[SHOW]` same file → `findAll()`, then `api/src/common/paginate.ts`

`findAll` runs two queries in one transaction: one to get the tasks of the current page, with `skip` and `take`, and one to count all the matching tasks. Then `toPage` returns the data with the page number, the limit, the total and the number of pages. Every list in my API uses this same format.

`[SHOW]` `web/src/pages/TasksPage.tsx` → `setFilter()` and the `useEffect`

On the frontend, the filters are stored in the URL with `useSearchParams`. When I change a filter, `setFilter` updates the URL and goes back to page one. The `useEffect` depends on the URL, so every time it changes, the list is loaded again. A nice side effect: a filtered list can be shared with a link.

## 2.5 Ownership: complete, edit, delete (about 1.5 min)

`[SHOW]` `api/src/tasks/tasks.service.ts` → `findTaskOrFail()`

This is the most important method for security. It applies one rule everywhere. If the task does not exist: 404 Not Found. If the task belongs to another user: 403 Forbidden. There is one exception: when I only want to read a task, and that task is public, I am allowed to see it.

`[SHOW]` same file → `update()`, `toggle()`, `remove()`

`update`, `toggle` and `remove` all start by calling `findTaskOrFail`, so only the owner can change a task. `toggle` simply inverts `isCompleted`. `remove` first deletes the attached files from the disk, then deletes the task. The attachment rows are deleted automatically by the cascade.

## 2.6 Categories (about 1 min)

`[SHOW]` `api/src/categories/categories.service.ts`

In the categories service, every query contains the user id. `findOwnedOrFail` searches with both the category id and my user id, so a category of another user looks like it does not exist, and I return 404. Before creating or renaming, `assertNameIsFree` checks that I don't already have a category with this name, otherwise 409 Conflict. And because of `onDelete: SetNull` in the schema, deleting a category keeps its tasks.

## 2.7 Other users' public tasks (about 1 min)

`[SHOW]` `api/src/users/users.service.ts` → `findAll()`, then `findPublicTasks()`

The users list excludes myself, and searches the name or the email. It uses a `select`, so only the id, the name and the number of public tasks are returned. The email and the password hash are never sent.

The tasks of another user always have `isPublic: true` in the filter, so private tasks are never returned. And there is no route to modify them. Even if someone calls the task API directly, `findTaskOrFail` returns 403.

## 2.8 Email reminders (about 1.5 min)

`[SHOW]` `api/src/reminders/reminders.service.ts`

The method `runDailyEmails` has the `@Cron` decorator from the NestJS schedule module: it runs every day at 8 AM, and calls two methods.

`sendDueTomorrowReminders` finds the tasks that are not completed and whose due date is tomorrow. "Tomorrow" means between midnight tomorrow and midnight the day after, in UTC. It sends one email per task.

`sendDailySummaries` finds the users who still have pending tasks, and sends each of them one email with the list.

Both methods take an optional user id. The cron does not give one, so Prisma ignores this filter and the emails go to everybody.

`[SHOW]` `api/src/reminders/reminders.controller.ts`

This route, "send now", calls the same two methods with my id, so only I receive the emails. I added it to be able to show the emails in the demo without waiting until 8 AM.

`[SHOW]` `api/src/mail/mail.service.ts`

The mail service is a small wrapper around Nodemailer. It connects to the SMTP server, which is Mailpit on my computer, and sends a plain text email.

## 2.9 Tests (about 2 min)

`[SHOW]` `api/test/utils.ts`

The backend is tested with end-to-end tests, using Jest and Supertest. They start the real application and send real HTTP requests, connected to a separate test database.

This file has three helpers. `createTestApp` builds the application with `@nestjs/testing` and the same `configureApp` as the real server. It replaces the mail service with a mock, so no email is really sent, and I can check who would receive which email. `resetDatabase` empties all the tables and the upload folder. And `registerAndLogin` creates a user and returns its tokens.

`[SHOW]` `api/test/tasks.e2e-spec.ts` → the top of the file, then the test "returns 403 when updating as non-owner"

Every test file follows the same structure. In `beforeAll`, I create the application once. In `beforeEach`, I empty the database and create two users, Alice and Bob, with their tokens, so every test starts from a clean state. In `afterAll`, I clean up and close the application. The tests are grouped by endpoint with `describe`, and each test follows the pattern Arrange, Act, Assert.

For example, this test checks the ownership rule: Alice creates a task, Bob tries to update it, and he gets 403.

`[SHOW]` `api/test/attachments.e2e-spec.ts` → the 400 and 413 tests

Here I check that a text file returns 400, and that a file one byte over the limit returns 413.

`[SHOW]` `api/test/user-flow.e2e-spec.ts`

And this test is a complete user flow: register, log in, create a category, create a public task, upload a file, read the task back, mark it as done, and check that another user can see it but cannot modify it.

`[DO]` In a terminal: `cd api && pnpm test:cov`

Let me run the tests with coverage. The project requires at least seventy percent, and Jest is configured to fail below that. All the tests pass, and the coverage is about ninety-nine percent of the lines and eighty-one percent of the branches.

---

# Part 3 — Live demo (about 5 min)

`[DO]` Switch to the browser, on <http://localhost:5173>.

Now that I have explained the code, let me show the application working, user story by user story.

## 3.1 Register and log in

`[DO]` Click "Create one". Fill in a name and an email, password `abc` → submit → error message.

First, authentication. I create an account. If I type a weak password, the API refuses it: this is the validation of the register DTO.

`[DO]` Type `Password123!` → submit → you arrive on an empty task list. Click "Log out".

With a valid password, the account is created and I am logged in directly. Now I log out.

`[DO]` Type `localhost:5173/tasks` in the address bar → redirected to the login page.

If I try to open the tasks page without being logged in, I am sent back to the login page.

`[DO]` Log in as `alice@todoshare.local` / `Password123!`.

For the rest of the demo I log in as Alice, a demo user created by the seed script.

## 3.2 User story 1 — Create a task, with files

`[DO]` Click "New task". Title "Prepare the final presentation", a description, priority High, a due date, category Work, tick "Make this task public" → "Create task".

User story one: create a task. I enter a title, a description, a priority, a due date and a category, and I make it public.

`[DO]` On the task page, upload the PNG, then the PDF.

On the task page, I attach an image and a PDF document.

`[DO]` Upload the `.txt` file → error. Upload the big image → error.

A text file is refused, because only JPEG, PNG and PDF are allowed. And an image bigger than two megabytes is refused too: these are the 400 and 413 errors from the upload options.

## 3.3 User story 2 — View my tasks

`[DO]` Click "My tasks". Go to the next page and back. Open a task, come back.

User story two: my task list. It shows ten tasks per page, sorted by due date, and a late task is shown in red. I can open a task to see its details.

## 3.4 User story 3 — Search and filter

`[DO]` Search "report". Then choose priority High, category Work, status To do, and a due date range.

User story three: I search by title, without caring about upper or lower case. Then I filter by priority, category, status and due date. The filters can be combined.

`[DO]` Copy the URL, open it in a new tab. Then click "Clear filters".

Because the filters are in the URL, this link opens exactly the same list.

## 3.5 User story 4 — Mark as done

`[DO]` Tick a task, untick it. Then filter status "Done", and clear the filters.

User story four: I tick a task to mark it as done, and it is crossed out. I untick it to mark it as not done again.

## 3.6 User story 5 — Edit and delete

`[DO]` Click "Edit" on a task, change the priority → "Save changes". Go back, click "Delete" on another task → confirm.

User story five: I edit a task and change its priority. And I delete another task: after the confirmation, it disappears.

## 3.7 User story 6 — Categories

`[DO]` Click "Categories". Add "Sport". Add "Sport" again → error. Rename it. Delete "Shopping" → confirm → go to "My tasks": its tasks are still there, without a category.

User story six: categories. I create a category called Sport. A second one with the same name is refused. I can rename it. And when I delete the Shopping category, its tasks are kept, without a category.

## 3.8 User story 7 — Other users' tasks

`[DO]` Click "Users". Search "bob". Open Bob → his public tasks. Open one of them.

User story seven: I search for other users. Here is Bob, with only his public tasks. There are no checkboxes and no buttons: it is read-only. If I open one of his tasks, the page tells me it is shared by Bob, and I cannot change it.

## 3.9 User story 8 — Email reminders

`[DO]` Go to "My tasks", click "Send reminders now". Switch to the Mailpit tab, open the reminder email, then the summary email.

User story eight: email reminders. Normally they are sent every morning at eight. This button runs the same code now for my account. In Mailpit, I received a reminder for the task due tomorrow, and a daily summary with all my pending tasks.

---

# Part 4 — Conclusion (about 30 s)

To conclude, TodoShare covers the eight user stories of the todo list: authentication with JWT and refresh tokens, task management with categories, file upload, search with filters and pagination, sharing public tasks, and email reminders, all tested end to end.

My main goal was to keep the code simple, so that every part is easy to understand. If I continued the project, I would move the refresh token into an httpOnly cookie, deploy the application online, and add notifications inside the app.

Thank you for watching.
