# Team Store Dashboard

A product management dashboard for the SYNOVATIVE developer assignment, **Task 2 (Frontend)**.
Built with semantic HTML, Tailwind CSS and vanilla JavaScript ES modules, against the public
[DummyJSON](https://dummyjson.com) API. No React, no build-time framework.

**Live site:** https://kkrishna11.github.io/synovative-store-dashboard/

## What it does

- Sign in with a DummyJSON account. Bad credentials get an inline error, the button shows a
  loading state, and the access token is sent as a `Bearer` header on every request.
- The profile is loaded from `/auth/me` after login, and the interface is built from the role
  that endpoint returns, not from anything stored in the browser.
- Products: list, search (debounced), pagination, add, edit, delete, with loading skeletons,
  empty states, error states with a retry, and a confirmation before delete.
- Users: an admin-only table of everyone with access and their role.
- Dark mode, remembered across visits, and a layout that works from a 360px phone to a wide desktop.

## Test logins

These are real accounts in the DummyJSON user list. The password convention is the username plus
`pass`.

| Role | Username | Password | What the role can do |
| --- | --- | --- | --- |
| Admin | `emilys` | `emilyspass` | Everything: add, edit, delete, view users |
| Moderator | `oliviaw` | `oliviawpass` | Add and edit products, view products and users list is hidden |
| User | `averyp` | `averyppass` | View, search and filter products only |

Signing in as each of the three is the quickest way to see the permission table in action.

## Run it locally

```bash
# 1. install the Tailwind CLI (only needed to rebuild the CSS)
npm install

# 2. build the stylesheet (already committed at assets/css/styles.css)
npm run build:css

# 3. serve the folder - any static server works, the app is plain files
python3 -m http.server 4173
# then open http://localhost:4173
```

It has to be served over HTTP rather than opened as a `file://` path, because the JavaScript is
loaded as ES modules.

Deploying is a copy of the folder: no server, no environment variables, no secrets. It is already
published with GitHub Pages from the `main` branch.

## How it is put together

```
index.html                 login screen
dashboard.html             app shell: top bar, sidebar, mobile nav, view container
assets/css/tailwind.css    Tailwind entry point plus the hand written component classes
assets/css/styles.css      compiled and minified output (committed so Pages needs no build)
assets/js/api.js           the single shared API function: bearer token, refresh on 401, ApiError
assets/js/auth.js          session guard, role permission table, sign out
assets/js/ui.js            DOM helpers, toasts, modal, confirm dialog, theme, badges
assets/js/login.js         login form: validation, loading state, error handling
assets/js/products.js      products screen: list, search, pagination, create, edit, delete
assets/js/app.js           dashboard bootstrap: profile, navigation, users screen
```

Two details worth pointing at in the walkthrough:

1. **One function for API calls.** Every request goes through `request()` in `api.js`. It adds the
   bearer token, and on a `401` it calls `/auth/refresh` once with the stored refresh token and
   replays the original request. Concurrent 401s share a single refresh. If the refresh fails the
   session is cleared and the visitor lands back on the login page with a message.
2. **The permission table is data, not scattered `if`s.** `ROLE_PERMISSIONS` in `auth.js` maps each
   role to five capabilities, and both the screens and the buttons read from it, so a role change
   is one edit.

## Known gaps

- **DummyJSON simulates writes.** `POST /products/add`, `PUT /products/:id` and `DELETE /products/:id`
  return a success payload but do not persist, so a reload shows the original catalogue. To keep the
  screen honest about what was just submitted, the app merges the response into the current page and
  flashes the row. This is a limitation of the practice API, not of the interface.
- **The role checks are only cosmetic, by design of this task.** They decide which buttons and pages
  appear. A real deployment must repeat every check on the server, because anything in the browser
  can be edited: the role in local storage, the JavaScript itself, or a request replayed with curl.
  Hiding a button is not authorisation. In a real app the API would reject a `DELETE /products/:id`
  from a moderator with a `403` regardless of what the UI showed.
- **Tokens live in `localStorage`.** That is the simplest way to demonstrate the bearer flow, but it
  is readable by any script on the page. A production app should keep the access token in memory and
  the refresh token in an `HttpOnly`, `Secure`, `SameSite` cookie, which is the approach the full
  stack task describes.
- **Search and pagination call the API separately.** `GET /products/search?q=` ignores `limit`/`skip`
  in some DummyJSON versions, so the paging controls can look short while a search is active.
- No automated tests. The permission table is pure data and would be the first thing to cover with a
  unit test, followed by the refresh-and-replay path in `api.js`.

## Screenshots

| Login | Products (admin) | Add product |
| --- | --- | --- |
| ![Login](screenshots/01-login.png) | ![Products](screenshots/02-products-admin.png) | ![Add product](screenshots/03-add-product.png) |

| Dark mode | Users (admin) | Mobile |
| --- | --- | --- |
| ![Dark mode](screenshots/04-dark-mode.png) | ![Users](screenshots/05-users.png) | ![Mobile](screenshots/06-mobile.png) |

## Why Task 2

The brief asks for at least one task. Task 2 was completed in full, including all three bonus items
(dark mode, debounced search, deployment to GitHub Pages). Task 1 (HelpDesk Mini) is a larger full
stack build that needs a hosted PostgreSQL instance and a server deployment; it is not included here
rather than shipped half finished.
