# Orbitly

A mobile-first MERN community feed by **Mayur Korde**. Browse without signing in, publish text or photos, and see likes and conversations update across open browsers.

**[Open Orbitly](https://orbitly-ashen.vercel.app)** · [Render API health](https://orbitly-api-ufv1.onrender.com/api/health) · [Public feed API](https://orbitly-api-ufv1.onrender.com/api/posts)

![Desktop feed](docs/feed-1440.png)

<img src="docs/feed-375.png" alt="Mobile feed with an open conversation" width="320">

Screenshots show disposable browser-test accounts. No seed data is loaded in the application.

## Run locally

Use Node.js 24 LTS, npm and a running MongoDB server on 127.0.0.1:27017. From the repository root in PowerShell:

```powershell
npm run install:all
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
node -e "const fs=require('fs'),p='backend/.env'; fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('crypto').randomBytes(48).toString('hex')))"
npm run dev
```

Run the copy and secret generation steps only on fresh setup. Open [Orbitly](http://localhost:5173) and [health](http://localhost:5000/api/health). Use localhost for both, not a mixture of localhost and IP addresses. Register, log in, then open a private window to try a second account.

## Structure and configuration

- [frontend/src](frontend/src): React, Vite, React Router, Axios, Context, TanStack Query, Lucide, React Hot Toast, Inter and responsive CSS. The only browser storage preference is the theme.
- [backend/src](backend/src): Express, routes, controllers, middleware, Mongoose, Socket.IO, Multer, Sharp and Cloudinary. [Integration tests](backend/tests) use Node Test and Supertest.
- [Backend environment](backend/.env.example): PORT, NODE_ENV, MONGODB_URI (include database name orbitly), JWT_SECRET (random, at least 32 characters), JWT_EXPIRES_IN, CLIENT_URL (exact origin without trailing slash). For permanent photos set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET from Cloudinary Console → API Keys. Without a cloud name development writes to ignored backend/.data; production refuses to start without Cloudinary.
- [Frontend environment](frontend/.env.example): VITE_API_URL includes /api; VITE_SOCKET_URL is the server origin. Both are public. Never put secrets in Vite variables.

## Behavior and storage

**users** holds unique lowercase email and username, bcrypt password hash, name, bio and avatar. Passwords and emails are excluded from public results. **posts** references the author and stores optional content and photo, timestamps, embedded likes and comments with user references, usernames and timestamps, plus counts. Conditional single-document writes update arrays and counters together. Only these two collections are required.

Public posts support text (2,000 characters), one image, or both. JPEG, PNG and WebP up to 5 MiB are decoded, rotated, resized and re-encoded to WebP before storage. Comments allow 500 characters. Only owners can delete their posts or comments. Profiles show aggregate activity, posts and editable details.

Feed responses omit interaction arrays. Indexed sorts use descending score when applicable, then creation time and ID. Pass nextCursor back unchanged with the same filters. Pages default to 10 and cap at 50. IntersectionObserver loads more with a manual fallback. All Posts and Latest both show newest first. Search matches content, display names and handles. Client deduplication and refetching reconcile changing rankings. Socket.IO emits a change signal, not private data; clients refresh active queries on events and reconnect. Likes and outgoing comments display optimistically and reconcile on failure.

## HTTP API

Base path: /api. Responses contain success, message and (on success) data. Send cookies and the header **X-Orbitly: 1** on writes. Browser origins must match CLIENT_URL. Registration and login are public; other writes require an HTTP-only signed JWT cookie. Production uses Secure and SameSite=Lax through a same-origin proxy. Helmet, CORS, express-validator and rate limits apply.

| Method | Endpoint | Input or result |
| --- | --- | --- |
| GET | /health | MongoDB readiness |
| POST | /auth/register | fullName, username, email, password, confirmPassword |
| POST | /auth/login | email, password; sets session |
| POST | /auth/logout | clears cookie |
| GET | /auth/me | current user or null |
| GET | /users/me/stats, /users/:username | user and aggregate stats |
| PATCH | /users/me | fullName, bio, multipart avatar |
| GET | /posts, /users/:username/posts | cursor, limit, sort (latest/likes/comments), search, author (username) |
| POST | /posts | content and/or multipart image |
| GET, DELETE | /posts/:id | public detail or owner deletion |
| PUT, DELETE | /posts/:id/like | like or unlike |
| GET | /posts/:id/likes, /posts/:id/comments | cursor, limit |
| POST | /posts/:id/comments | text |
| DELETE | /posts/:id/comments/:commentId | remove own comment |

## Verification

```sh
npm run lint
npm test
npm run build
node browser-test.js
```

Tests use randomly named local MongoDB databases and drop only those test databases. The browser script uses installed Edge (or set BROWSER_CHANNEL=chrome), ports 5019 and 5179 and refreshes the screenshots. It verifies two independent sessions, real-time interactions, search, paging, share links, profile changes, logout and widths 320/375/425/768/1024/1440. Use a clean local environment, not production credentials.

## Deployment order

1. In Atlas create a free cluster, give a dedicated user readWrite on orbitly and allow the required client and Render outbound IPs. Use the Drivers connection string with encoded credentials and /orbitly. Verify access and the two collections.
2. Configure Cloudinary and test an upload, refresh and deletion against the intended cloud. Never commit .env files.
3. Connect Render to this repository using [render.yaml](render.yaml). Use backend as root, npm ci, npm start, /api/health and free plan. Set the secret variables in Render and an HTTPS CLIENT_URL. Confirm the actual health URL returns healthy.
4. The proxy is configured for the current Render service. If the backend origin changes, run **node frontend/configure-proxy.js YOUR_RENDER_HTTPS_ORIGIN** using the verified backend origin. Commit the generated [vercel.json](frontend/vercel.json). This adds the external API rewrite before the SPA fallback. Import frontend as Vite with npm run build and dist. Set VITE_API_URL=/api and VITE_SOCKET_URL to the Render HTTPS origin.
5. Set CLIENT_URL in Render to the final Vercel origin, redeploy and retest login after refresh, direct profile and post routes, Socket.IO across two browsers, Cloudinary persistence, pagination, mobile views and logout. Record verified URLs here.

## Limits

MongoDB documents are limited to 16 MiB, so embedded interactions suit a small community, not unbounded viral threads. Substring search can scan records. Rate limits and socket broadcasts assume one server instance; free hosting may cold-start. Logout clears the browser cookie rather than revoking a copied token. Remote image cleanup is best effort. Cloud services require separate live verification.
