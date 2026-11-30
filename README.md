# COMP 3810SEF Group Project - Campus Second-hand Market

## 1. Project Info

- **Project name:** Campus Second-hand Market
- **Module:** COMP 3810SEF
- **Group:** Group 12
- **Application type:** Server-side web application
- **Purpose:** The system provides a campus marketplace where university students can publish, browse, search, update, mark as sold, and delete second-hand items. It also provides account registration, email verification, login/logout, password recovery, and RESTful JSON APIs.
- **Example items:** Textbooks, electronics, furniture, clothing, and other used items.

### System Story Background

University students may need to buy or sell used learning materials and daily necessities. This application acts as a small campus marketplace:

1. A student registers and verifies an account.
2. The student signs in and publishes an item.
3. Other students browse the marketplace or search for items by title, category, and price.
4. The seller edits the item, marks it as sold or available again, or deletes it.
5. An administrator can also manage listings.

### Main Features

- User registration and six-digit email verification
- Login/logout using `express-session`
- Scrypt password hashing
- Forgot-password and one-hour reset links
- English/Chinese marketplace interface
- Listing search by title, category, minimum price, and maximum price
- Web create, read, update, delete, and sale-status operations
- RESTful JSON CRUD operations
- Admin edit and delete permissions
- Photo upload for every listing (up to 5 images per item)
- Optional contact information on every listing so interested buyers can reach the seller
- An **Admin** button in the market navigation for administrators (links to `/admin`)
- Separate administrator console: manage accounts (username / email / role / password / delete) and all listings
- Account table in the console shows every registered username, email, role, verification state, listing count, registration time, last login and last online time

## 2. Group Info

### Group 12

| Member | Student ID (SID) | Workload Division |
|---|---:|---|
| Fong Ka Yan | 14043152 | Project Manager and Backend. Responsible for `server.js`, RESTful APIs and overall integration. |
| DuDixi | 13388549 | Database Management. Responsible for Mongoose models and data seeding. |
| CHEN Degao | 14240946 | Authentication and Security. Responsible for MongoDB connection, EJS templates, login/logout, sessions, verification, and password recovery. |
| WANG Mengyu | 13398402 |  UI/UX Frontend. Responsible for marketplace presentation HTML. |
| Tong Tsam Ying | 14614205 | Responsible for setting up Ubuntu/cloud environments, conducting cURL/API testing and troubleshooting/fixing issues. Edit the content of readme.md |
| ZHOU KEYU | 13235951 | Web CRUD Interaction. Responsible for connecting forms and UI actions to database operations. |

## 3. Project File Intro

### `server.js`

`server.js` is the main application entry point. It:

- Loads environment variables.
- Configures Express and EJS.
- Parses JSON and URL-encoded form data.
- Creates login sessions.
- Connects to MongoDB through Mongoose.
- Mounts authentication and marketplace routes.
- Implements `/api/items` RESTful CRUD endpoints.
- Starts the HTTP server after the database connects.

### `package.json`

`package.json` contains the project metadata and npm scripts:

- `npm start` - start the server
- `npm run dev` - start with Nodemon
- `npm run seed` - reset and seed the database
- `npm run test:db` - test the MongoDB connection
- `npm run test:e2e` - run the end-to-end regression suite (uses a separate `csm_test` database)

Dependencies include:

| Package | Purpose |
|---|---|
| `express` | Web server and routing |
| `express-session` | Session-based login state |
| `express-formidable` | Form-data support |
| `mongoose` / `mongodb` | MongoDB and Mongoose access |
| `ejs` | Server-rendered EJS templates |
| `dotenv` | Environment configuration |
| `nodemailer` | Verification and password-reset emails |
| `passport` / `passport-facebook` | Passport authentication support |
| `nodemon` | Development server restart |

### `public` Folder

The `public` folder contains static files.

- `preview.html` - standalone UI prototype for visual reference

Express serves this folder through `express.static`.

### `views` Folder

The `views` folder contains the application's EJS pages:

| File | Purpose |
|---|---|
| `login.ejs` | Login form and login messages |
| `register.ejs` | Account registration form |
| `verify.ejs` | Six-digit email verification form |
| `forgot-password.ejs` | Password-reset request form |
| `reset-password.ejs` | New-password form |
| `market.ejs` | Marketplace, search, listing cards, and create/edit UI |
| `admin.ejs` | Administrator console: account table and listing table, rendered by `GET /admin` (administrators only) |

### `models` Folder

| File | Purpose |
|---|---|
| `User.js` | Defines the user schema, scrypt password hashing, verification fields, reset fields, roles, and the `lastLoginAt` / `lastSeenAt` activity stamps |
| `Item.js` | Defines listing fields and the `searchItems()` multi-condition search method |
| `seed.js` | Clears existing demo users/items and creates demo account data |

### `routes` Folder

| File | Purpose |
|---|---|
| `auth.js` | Registration, verification, login, logout, forgot-password, and reset-password routes |
| `items.js` | Authenticated web marketplace and listing CRUD routes |
| `admin.js` | Administrator console routes: `GET /admin`, account update and account delete |

### `middleware` Folder

- `auth.js` - `requireLogin` checks whether `req.session.user` exists and redirects unauthenticated users to `/login`; `requireAdmin` only lets administrators continue (403 otherwise).
- `upload.js` - multer image upload for listings: files are stored in `public/uploads`, at most 5 photos per listing, 5 MB each, JPG / PNG / WEBP / GIF only.

## 4. Operation Guides

### Setup and Installation

1. Open fodle 'models' --> go to 'seed.js'. Copy your MongoDB URL in 'process.env.MONGODB_URI=...'.
2. On Ubuntu, open a terminal and enter the project folder:
   ```bash
   cd <project-folder>
   cd ~/comp3810sef_group12-main
   ```
3. Run the prepared demo seed script:
   ```bash
   node models/seed.js
   ```
4. Start the prepared application:
   ```bash
   npm ci
   npm start
   ```
5. Wait until the terminal displays the server address and MongoDB connection message.
6. Open `http://localhost:3000/login` in a browser on the same machine.

The MongoDB database and demo seed script have already been prepared. Run the demo seed script above before starting the application; do not recreate the `.env` file or run `npm run seed`.

### Use of Login/Logout Pages

The final default account is:

| Username | Password | Role |
|---|---|---|
| `admin` | `123123` | Administrator |

Login steps:

1. Open `http://localhost:3000/login`.
2. Enter username `admin`.
3. Enter password `123123`.
4. Click **Login**.
5. The system redirects to `/list`.

Logout steps:

1. Click **Logout** in the navigation bar.
2. Or open `http://localhost:3000/logout`.
3. The session is destroyed and the system returns to `/login`.

For new accounts:

1. Open `/register`.
2. Enter a unique username, password, and email address.
3. Open `/verify` and enter the six-digit code.
4. If SMTP is not configured, the verification code is printed in the server console.
5. Login is blocked until email verification is complete.

Forgot password:

1. Open `/forgot-password`.
2. Enter the registered email address.
3. Open the emailed link or the console fallback link.
4. Enter and confirm a new password at `/reset-password/<token>`.
5. Reset links expire after one hour.

### Use of CRUD Web Pages

Sign in before using listing operations.

| Operation | Where to click/use | Route |
|---|---|---|
| **Create** | Click **Publish / Add Item**, enter title, description, price, category, and optional condition, then click **Publish Listing** | `GET/POST /add` |
| **Read** | Open `/list` or click **Marketplace** to view item cards. Use title, category, and price filters to search | `GET /list` |
| **Read my listings** | Click **My Listings** | `GET /list?view=mine` |
| **Update** | Open **My Listings**, click **Edit**, change fields, and click **Save** | `GET/POST /edit/:id` |
| **Mark sold/relist** | Open **My Listings**, then click **Mark Sold** or **Relist** | `POST /items/:id/status` |
| **Delete** | Open **My Listings** or an allowed listing card, click **Delete**, and confirm | `POST /delete-item/:id` |
| **Admin page** | Sign in as `admin`, then open `/admin` | `GET /admin` |
| **Manage accounts** | Open `/admin`: see every registered username, email, role, listing count, registration time, last login and last online time; edit username / email / role / verification / password, or delete the account with all its listings | `GET /admin` · `POST /admin/users/:id/update` · `POST /admin/users/:id/delete` |
| **Upload photos** | On **Add Item** or **Edit Item**, choose up to 5 images in the **Photos** field | `POST /add` · `POST /edit/:id` |
| **Contact the seller** | Fill in **Contact** (phone / WeChat / email) when publishing; it is shown on the listing card under the seller name | `POST /add` · `POST /edit/:id` |

Validation rules:

- Title is required and limited to 60 characters.
- Description is required and limited to 300 characters.
- Price must be a non-negative number.
- Category is required.
- Condition is optional.
- A listing may carry at most 5 photos (5 MB each, JPG / PNG / WEBP / GIF).
- Contact information is optional and limited to 120 characters. The REST API accepts a `contact` field as well.
- Normal users may manage only their own listings.
- An administrator may edit or delete listings.
- An administrator cannot delete his own account or drop his own administrator role.
- `lastLoginAt` is written on every successful login; `lastSeenAt` is refreshed at most once every 5 minutes by `requireLogin`, and an account counts as **online** when it was active within the last 5 minutes.

### Use of RESTful CRUD Services

The `/api/items` API is JSON-only and does not require a login session.

| Operation | HTTP Method | URI | Purpose |
|---|---|---|---|
| List/search | `GET` | `/api/items` | List or search all items |
| Read one | `GET` | `/api/items/:id` | Read one item |
| Create | `POST` | `/api/items` | Create an item |
| Update | `PUT` | `/api/items/:id` | Update selected fields |
| Delete | `DELETE` | `/api/items/:id` | Delete an item |

#### List and Search

```bash
curl "http://localhost:3000/api/items"
curl "http://localhost:3000/api/items?category=Books"
curl "http://localhost:3000/api/items?title=textbook&minPrice=50&maxPrice=200"
```

Search parameters:

- `title=<text>` - partial, case-insensitive title match
- `category=<name>` - exact category match
- `minPrice=<number>` - minimum price
- `maxPrice=<number>` - maximum price

#### Read One Item

```bash
curl "http://localhost:3000/api/items/<ITEM_ID>"
```

- `200` - item returned
- `400` - invalid MongoDB ObjectId
- `404` - item not found

#### Create an Item

```bash
curl -X POST "http://localhost:3000/api/items" \
  -H "Content-Type: application/json" \
  -d '{"title":"Test Book","description":"Good condition","price":50,"category":"Books","condition":"Good"}'
```

- `201` - item created
- `400` - required field missing or validation failed

The response includes a `Location` header such as `/api/items/<ITEM_ID>`.

The seller of a listing created through the API is always taken from the login session (`connect.sid` cookie), never from the request body. A request without a session creates a listing that has no seller, and such a listing can only be edited or deleted by an administrator.

#### Update an Item

```bash
curl -X PUT "http://localhost:3000/api/items/<ITEM_ID>" \
  -H "Content-Type: application/json" \
  -d '{"price":40,"status":"Sold"}'
```

- `200` - item updated
- `400` - no update field or invalid ObjectId/value
- `404` - item not found

#### Delete an Item

```bash
curl -X DELETE "http://localhost:3000/api/items/<ITEM_ID>"
```

Successful response:

```json
{
  "success": true,
  "message": "Item deleted",
  "deletedId": "<ITEM_ID>"
}
```

To test all CRUD operations:

1. Run `GET /api/items` and copy an existing `_id`, or create a test item with `POST`.
2. Test `GET /api/items/<ITEM_ID>` with that `_id`.
3. Test `PUT /api/items/<ITEM_ID>` with JSON update fields.
4. Test `DELETE /api/items/<ITEM_ID>`.
5. Run `GET /api/items` again to confirm the item list changed.
