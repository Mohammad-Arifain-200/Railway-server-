# Railway-server-

Express + MongoDB/Mongoose + Vercel Serverless backend API for the Bangladesh Railway reservation and operations platform.

## Dedicated Auth Endpoints
- **Client / Passenger**: `POST /api/auth/register`, `POST /api/auth/login` (Passenger role only)
- **Google OAuth (First-Party Bridge)**: `GET /api/auth/google/start`, `GET /api/auth/ba/callback/google`, `GET /api/auth/google/complete`, `POST /api/auth/oauth/exchange`
- **Staff Operations**: `POST /api/staff/auth/register`, `POST /api/staff/auth/login`
- **System Admin**: `POST /api/admin/auth/register`, `POST /api/admin/auth/login`

## Local Development
```bash
npm install
cp .env.example .env
npm run dev
```

## Vercel Deployment
1. Import this repository into Vercel (Framework Preset: `Other`).
2. Add Environment Variables: `MONGODB_URI` (percent-encode special characters like `@` -> `%40` in password), `SESSION_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (`https://<your-server>.vercel.app`), `CLIENT_URL` (`https://<your-client>.vercel.app`), `ADMIN_EMAIL`, `ADMIN_PASSCODE`, `STAFF_EMAIL`, `STAFF_PASSCODE`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
3. In Google Cloud Console, add `https://<your-server>.vercel.app/api/auth/ba/callback/google` to Authorized Redirect URIs.
4. Allow Network Access `0.0.0.0/0` in MongoDB Atlas so Vercel serverless functions can connect.
