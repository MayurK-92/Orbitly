# Orbitly

[Live demo](https://orbitly-ashen.vercel.app) · [API health](https://orbitly-api-ufv1.onrender.com/api/health) · [Mobile screenshot](docs/feed-375.png)

Orbitly is a social feed built by **Mayur Korde**. Anyone can browse, search and share public posts. Sign up to publish text or photos, like posts, leave comments and edit your profile.

![Orbitly on desktop with a post, an open conversation and profile statistics](docs/feed-1440.png)

## Try it

- Search by name, username or post text. Sort by newest, most liked or most commented.
- Share up to 2,000 characters, one JPEG, PNG or WebP image (up to 5 MiB), or both.
- Open the feed in two browsers to see new posts, likes and comments appear without refreshing.
- View your activity on your profile. You can delete your own posts and comments.

The first request may take a minute if the free Render server is asleep.

## Run locally

You need Git, Node.js 24, npm and MongoDB running on `127.0.0.1:27017`. Cloudinary is optional for local development.

### 1. Install dependencies

```sh
git clone https://github.com/MayurK-92/Orbitly.git
cd Orbitly
npm run install:all
```

### 2. Configure the app

Copy these two files in your editor. Keep the originals and skip any copies that already exist.

| Copy from | Save as |
| --- | --- |
| [Backend example](backend/.env.example) | `backend/.env` |
| [Frontend example](frontend/.env.example) | `frontend/.env` |

Generate a random secret:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the output after `JWT_SECRET=` in `backend/.env`. The remaining defaults work with local MongoDB. Without Cloudinary, development uploads go to `backend/.data`.

**Keep secrets in the backend only.** Never commit either `.env` file. Values prefixed with `VITE_` are visible in the browser.

### 3. Start both servers

```sh
npm run dev
```

Open [the app](http://localhost:5173) or check [API health](http://localhost:5000/api/health). A new database has no sample posts. Register, log in and publish the first one.

## Project structure

| Location | Purpose |
| --- | --- |
| [frontend/src](frontend/src) | React interface, React Router, Axios, TanStack Query and CSS. Vite runs and builds the frontend. |
| [backend/src](backend/src) | Node.js and Express API, Mongoose models, Socket.IO events and image handling with Multer, Sharp and Cloudinary. |
| [backend/tests](backend/tests) | API integration tests using Node.js and Supertest. |
| [browser-test.js](browser-test.js) | Playwright tests for two browser sessions and six screen widths. |

MongoDB uses two collections. **users** stores profiles, unique usernames and emails, and bcrypt password hashes. **posts** stores the author reference, text, image details, likes and comments. Embedded interactions count toward MongoDB’s 16 MiB document limit per post.

Socket.IO notifies connected browsers when data changes. They fetch the latest data from the API, including after reconnecting.

## Tests and build

Run these commands from the repository root. Both test suites use temporary local MongoDB databases.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check the frontend and backend with ESLint. |
| `npm test` | Run API integration tests. |
| `node browser-test.js` | Run browser tests and refresh the screenshots in [docs](docs). Requires Edge, or Chrome with `BROWSER_CHANNEL=chrome`. |
| `npm run build` | Create the production frontend in `frontend/dist`. |

## API reference

All routes start with `/api`. For example, [GET /api/posts](https://orbitly-api-ufv1.onrender.com/api/posts) returns the public feed.

Login sets a signed JWT in an HTTP-only cookie. Include the cookie on authenticated requests and send `X-Orbitly: 1` on every write, including registration and login. Use JSON for text and `multipart/form-data` for files.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Check database connectivity |
| POST | `/auth/register` | Send `fullName`, `username`, `email`, `password` and `confirmPassword` |
| POST | `/auth/login`, `/auth/logout` | Sign in with email and password, or sign out |
| GET | `/auth/me` | Get the signed-in user or `null` |
| GET | `/users/:username`, `/users/me/stats` | View a profile and activity totals |
| PATCH | `/users/me` | Update `fullName`, `bio` or `avatar` |
| GET | `/posts`, `/users/:username/posts` | Browse all posts or one user’s posts |
| POST | `/posts` | Publish `content`, an `image` or both |
| GET, DELETE | `/posts/:id` | Read a post or delete your own |
| PUT, DELETE | `/posts/:id/like` | Like or unlike a post |
| GET | `/posts/:id/likes` | List users who liked a post |
| GET, POST | `/posts/:id/comments` | Read comments or add `text` (up to 500 characters) |
| DELETE | `/posts/:id/comments/:commentId` | Delete your own comment |

**Pagination:** The feed loads 10 posts at a time. Use `limit` (1–50), `search`, `author` and `sort` (`latest`, `likes` or `comments`). For the next page, pass `data.nextCursor` as `cursor` with the same filters. Stop when it is `null`.

## Deploy your own copy

1. **MongoDB Atlas:** Give a database user read/write access to `orbitly`. Add the Render service’s outbound IP ranges to the Atlas IP access list.
2. **Cloudinary:** Create an API key that can upload and delete images in the `orbitly` folder.
3. **Render:** Use [render.yaml](render.yaml) or set the root to `backend`, build command to `npm ci`, start command to `npm start` and health path to `/api/health`. Set `NODE_ENV=production`, the Atlas `MONGODB_URI`, a fresh `JWT_SECRET`, the three Cloudinary values from the [backend example](backend/.env.example) and your frontend’s HTTPS `CLIENT_URL`. Render supplies `PORT`.
4. **Vercel:** The checked-in proxy points to the original Orbitly API. Before deploying your copy, run `node frontend/configure-proxy.js YOUR_RENDER_HTTPS_ORIGIN` from the repository root and commit [vercel.json](frontend/vercel.json). Use the `frontend` root, Vite preset, `npm run build` and `dist`. Set `VITE_API_URL=/api` and `VITE_SOCKET_URL` to your Render origin.
5. **Verify:** Set Render’s `CLIENT_URL` to the final Vercel origin **without a trailing slash** and redeploy. Check login after refresh, upload a photo and open its post link in another browser.
