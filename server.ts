import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import { toNodeHandler } from 'better-auth/node';
import { z } from 'zod';
import type { ConfirmedBooking, PassengerSeatEntry, PaymentMethod, TrainItem, UserRole } from './src/types.ts';
import { findStopIndex } from './src/data/railwayData.ts';
import {
  buildSessionCookieOptions,
  checkRateLimit,
  getAllowedClientOrigins,
  getCookieValue,
  hashPassword,
  isOriginAllowedForClient,
  isValidBdPhone,
  normalizeBdPhone,
  safeEqualStrings,
  SESSION_COOKIE_NAME,
  signOAuthHandoffToken,
  signSessionToken,
  validateStrongPassword,
  verifyMutationCsrf,
  verifyOAuthHandoffToken,
  verifyPassword,
  verifySessionToken,
  type TokenPayload,
} from './server/auth.ts';
import {
  getBetterAuth,
  getBetterAuthSessionUser,
  isGoogleOAuthConfigured,
} from './server/betterAuth.ts';
import { connectDB, getMongoError, isMongoConnected } from './server/db.ts';
import {
  addStationPersisted,
  addUserCoTraveler,
  appendAuditLog,
  assignTrainToStaff,
  cancelBookingAndRefund,
  countUserActiveSeatsForTrainDate,
  createAdminTrain,
  createPendingBooking,
  createRefundRequest,
  createServiceAlert,
  createShiftNote,
  createUser,
  deleteAdminTrain,
  deleteBookingPersisted,
  deleteRefundRequest,
  deleteServiceAlert,
  deleteShiftNote,
  deleteStationPersisted,
  deleteUserAccount,
  findBookingByPnr,
  findSuccessfulTransactionByBookingId,
  findTransactionByStripeSessionId,
  findUserByEmailOrPhone,
  findUserById,
  getAdminCredentialsConfig,
  getJourneyStatusesMap,
  getOccupiedSeatsForCoach,
  getStaffCredentialsConfig,
  getTrainByIdOrSlug,
  getValidDateBounds,
  initializeDatabaseSeed,
  listAllBookings,
  listAllUsers,
  listAuditLogs,
  listBookingsForPassenger,
  listRefundRequests,
  listServiceAlerts,
  listShiftNotes,
  listTrains,
  listTransactions,
  pushNotification,
  recordFailedTransaction,
  removeUserCoTraveler,
  resolveRefundRequest,
  runtimeState,
  searchBookingsMultiField,
  settleBookingPayment,
  setTrainActiveStatus,
  setUserBlockedStatus,
  syncBetterAuthUser,
  toggleShiftNoteResolved,
  touchUserLogin,
  updateAdminTrain,
  updateServiceAlert,
  updateSystemSettingsPersisted,
  updateTrainJourneyStatus,
  updateUserAdminDetails,
  updateUserPasswordHash,
  updateUserProfile,
  upsertStaffOrAdminPortalUser,
  verifyBookingByStaff,
  type ServerUserRecord,
} from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AuthedRequest extends Request {
  user?: TokenPayload;
}

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

function getRequestBaseUrl(req: Request): string {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function sanitizeUserDto(user: ServerUserRecord, token?: string) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    phone: user.phone,
    division: user.division,
    employeeId: user.employeeId,
    assignedStation: user.assignedStation,
    provider: user.provider,
    role: user.role,
    isBlocked: user.isBlocked,
    coTravelers: user.coTravelers,
    createdAt: user.createdAt,
    ...(token ? { token } : {}),
  };
}

function setSessionCookie(req: Request, res: Response, token: string, ttlHours = 12) {
  res.cookie(SESSION_COOKIE_NAME, token, buildSessionCookieOptions(req, ttlHours * 60 * 60 * 1000));
}

function clearSessionCookie(req: Request, res: Response) {
  const opts = buildSessionCookieOptions(req, 0);
  res.clearCookie(SESSION_COOKIE_NAME, { ...opts, maxAge: 0 });
}

function extractRequestToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return getCookieValue(req, SESSION_COOKIE_NAME);
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const token = extractRequestToken(req);
    const decoded = verifySessionToken(token);
    if (!decoded) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const dbUser = await findUserById(decoded.userId);
    if (!dbUser) {
      clearSessionCookie(req, res);
      res.status(401).json({ error: 'Session expired or user account not found.' });
      return;
    }
    if (dbUser.isBlocked) {
      clearSessionCookie(req, res);
      res.status(403).json({ error: 'Your account has been blocked by Bangladesh Railway administration.' });
      return;
    }

    req.user = {
      ...decoded,
      role: dbUser.role,
      name: dbUser.name,
      email: dbUser.email,
      phone: dbUser.phone,
    };
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication verification failed.' });
  }
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this portal action.' });
      return;
    }
    next();
  };
}

const bdPhoneSchema = z
  .string()
  .trim()
  .refine((val) => isValidBdPhone(val), {
    message: 'Enter a valid Bangladesh mobile number (e.g., 017XXXXXXXX).',
  });

function isWithinDateWindow(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const { minDate, maxDate } = getValidDateBounds();
  return dateStr >= minDate && dateStr <= maxDate;
}

function parseTimeToMinutes(timeStr: string): number {
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 0;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const meridiem = m[3].toUpperCase();
  if (meridiem === 'PM' && hh !== 12) hh += 12;
  if (meridiem === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

function minTrainFare(train: TrainItem): number {
  if (!train.classes.length) return 0;
  return Math.min(...train.classes.map((c) => c.fare));
}

const VALID_COACHES = ['KA', 'KHA', 'GA', 'GHA'] as const;

function validateSeatsAndPassengers(
  coach: string,
  seats: string[],
  passengers?: PassengerSeatEntry[]
): string | null {
  if (!VALID_COACHES.includes(coach as (typeof VALID_COACHES)[number])) {
    return `Invalid coach '${coach}'. Choose one of ${VALID_COACHES.join(', ')}.`;
  }
  const uniqueSeats = new Set(seats);
  if (uniqueSeats.size !== seats.length) {
    return 'Duplicate seat selection is not allowed.';
  }
  const seatPattern = new RegExp(`^${coach}-([1-9]|[12][0-9]|3[0-2])$`);
  for (const s of seats) {
    if (!seatPattern.test(s)) {
      return `Invalid seat '${s}' for coach ${coach}. Valid range is ${coach}-1 through ${coach}-32.`;
    }
  }
  if (passengers) {
    if (passengers.length !== seats.length) {
      return `Passenger count (${passengers.length}) must match selected seat count (${seats.length}).`;
    }
    const assignedSeats = new Set(passengers.map((p) => p.seat));
    if (assignedSeats.size !== seats.length || seats.some((s) => !assignedSeats.has(s))) {
      return 'Every selected seat must have exactly one corresponding passenger entry.';
    }
  }
  return null;
}

function maskBookingForPublicPnr(booking: ConfirmedBooking): ConfirmedBooking {
  const maskText = (val?: string) => {
    if (!val) return '';
    if (val.length <= 4) return '****';
    return `${val.slice(0, 2)}${'*'.repeat(Math.min(6, val.length - 4))}${val.slice(-2)}`;
  };
  return {
    ...booking,
    passengerPhone: maskText(booking.passengerPhone),
    passengerEmail: '***@protected',
    nidOrPassport: maskText(booking.nidOrPassport),
    passengers: booking.passengers.map((p) => ({
      ...p,
      phone: maskText(p.phone),
    })),
  };
}

const app = express();
app.set('trust proxy', 1);

// 0. CONFIGURABLE CORS FOR SEPARATE CLIENT/SERVER DEPLOYMENTS
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (isOriginAllowedForClient(origin, host)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    }
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// 1. STRIPE SIGNED WEBHOOK (MUST BE MOUNTED WITH RAW BODY BEFORE express.json)
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const sig = req.headers['stripe-signature'];

  if (!stripe || !webhookSecret) {
    res.status(503).json({ error: 'Stripe webhook secret is not configured.' });
    return;
  }
  if (!sig || typeof sig !== 'string') {
    res.status(400).json({ error: 'Missing Stripe signature header.' });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid Stripe webhook signature';
    res.status(400).json({ error: `Webhook signature verification failed: ${message}` });
    return;
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const pnr = session.metadata?.pnr;
      if (pnr) {
        const existingTx = await findTransactionByStripeSessionId(session.id);
        if (!existingTx) {
          const txnId = `TXN-ST-${session.id.slice(-8).toUpperCase()}`;
          const settled = await settleBookingPayment({
            pnr,
            paymentMethod: 'stripe',
            transactionId: txnId,
            stripeSessionId: session.id,
            paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : undefined,
          });
          if (settled.ok && settled.booking.userId) {
            pushNotification(settled.booking.userId, {
              title: `Stripe Payment Verified · ${settled.booking.pnr}`,
              message: `Ticket confirmed via Stripe (${txnId}).`,
              type: 'payment',
            });
            appendAuditLog(
              settled.booking.passengerName,
              'passenger',
              'STRIPE_WEBHOOK_CONFIRMED',
              `${settled.booking.pnr} (${txnId})`
            );
          }
        }
      }
    } else if (event.type === 'checkout.session.expired' || event.type === 'payment_intent.payment_failed') {
      const obj = event.data.object as { metadata?: { pnr?: string }; id?: string };
      const pnr = obj.metadata?.pnr;
      if (pnr) {
        const booking = await findBookingByPnr(pnr);
        if (booking && booking.status === 'pending payment') {
          await recordFailedTransaction({
            booking,
            paymentMethod: 'stripe',
            transactionId: `TXN-ST-FAIL-${(obj.id || '').slice(-6).toUpperCase() || Date.now()}`,
          });
        }
      }
    }
    res.json({ received: true });
  } catch (err) {
    console.error('Stripe webhook processing error:', err);
    res.status(500).json({ error: 'Failed to process Stripe event.' });
  }
});

// 2. BETTER AUTH HANDLER (ENSURES DB READY FIRST, MOUNTED BEFORE express.json)
app.all('/api/auth/ba/*', async (req, res) => {
  try {
    await ensureServerReady();
    const serverOrigin = getRequestBaseUrl(req);
    const handler = toNodeHandler(getBetterAuth(serverOrigin));
    await handler(req, res);
  } catch (err) {
    console.error('Better Auth route error:', err);
    res.status(500).json({ error: 'Better Auth request failed.' });
  }
});

// 3. JSON BODY PARSER & CSRF GUARD FOR MUTATIONS
app.use(express.json({ limit: '1mb' }));

let serverInitPromise: Promise<void> | null = null;

export async function ensureServerReady(): Promise<void> {
  if (!serverInitPromise) {
    serverInitPromise = (async () => {
      try {
        await connectDB();
        await initializeDatabaseSeed();
      } catch (err) {
        console.error('Database initialization error:', err);
        serverInitPromise = null;
      }
    })();
  }
  await serverInitPromise;
}

function resolveSafeClientRedirectUrl(rawUrl: string | undefined, req: Request): string {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const fallbackClient = `${getAllowedClientOrigins()[0] || getRequestBaseUrl(req)}/login`;
  if (!rawUrl) return fallbackClient;
  try {
    const parsed = new URL(rawUrl);
    if (isOriginAllowedForClient(parsed.origin, host)) {
      return parsed.toString();
    }
  } catch {
    // Fall back to configured primary client login URL
  }
  return fallbackClient;
}

app.use('/api', async (req, res, next) => {
  await ensureServerReady();
  if (!verifyMutationCsrf(req)) {
    res.status(403).json({ error: 'Blocked cross-site state-changing request.' });
    return;
  }
  next();
});

// ======================= HEALTH & PUBLIC DATA =======================
app.get('/api/health', (_req, res) => {
  const connected = isMongoConnected();
  res.json({
    ok: true,
    service: 'Bangladesh Railway Full-Stack API',
    persistence: connected ? 'mongodb' : 'memory',
    mongoConnected: connected,
    ...(connected ? {} : { mongoError: getMongoError() }),
  });
});

app.get('/api/auth/providers', (_req, res) => {
  res.json({
    googleConfigured: isGoogleOAuthConfigured(),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
  });
});

app.get('/api/auth/session', async (req, res) => {
  try {
    const token = extractRequestToken(req);
    const decoded = verifySessionToken(token);
    if (!decoded) {
      res.json({ user: null });
      return;
    }

    const dbUser = await findUserById(decoded.userId);
    if (!dbUser) {
      clearSessionCookie(req, res);
      res.json({ user: null });
      return;
    }

    if (dbUser.isBlocked) {
      clearSessionCookie(req, res);
      res.status(403).json({
        user: null,
        error: 'Your account has been blocked by Bangladesh Railway administration.',
      });
      return;
    }

    res.json({ user: sanitizeUserDto(dbUser, token) });
  } catch (err) {
    console.error('Session restore error:', err);
    res.status(500).json({ error: 'Unable to verify session.' });
  }
});

app.get('/api/meta', async (_req, res) => {
  try {
    const bounds = getValidDateBounds();
    const trains = await listTrains({ activeOnly: true });
    const statuses = await getJourneyStatusesMap();
    const alerts = await listServiceAlerts();
    res.json({
      stations: runtimeState.stations,
      trains,
      dateWindow: bounds,
      settings: runtimeState.settings,
      journeyStatuses: statuses,
      activeAlerts: alerts.filter((a) => a.status === 'active'),
      mongoConnected: isMongoConnected(),
    });
  } catch (err) {
    console.error('Meta load error:', err);
    res.status(500).json({ error: 'Unable to load railway metadata.' });
  }
});

app.get('/api/trains/search', async (req, res) => {
  try {
    const from = String(req.query.from || '').trim().toLowerCase().replace(/\s*\([^)]*\)/g, '');
    const to = String(req.query.to || '').trim().toLowerCase().replace(/\s*\([^)]*\)/g, '');
    const date = String(req.query.date || '').trim();
    const seatClass = String(req.query.seatClass || 'All Classes');
    const sort = String(req.query.sort || 'departure');

    if (date && !isWithinDateWindow(date)) {
      const { minDate, maxDate } = getValidDateBounds();
      res.status(400).json({
        error: `Journey date must be between ${minDate} and ${maxDate} (${runtimeState.settings.advanceBookingDays}-day advance window).`,
      });
      return;
    }

    const allTrains = await listTrains({ activeOnly: true });

    let results = allTrains.filter((train) => {
      const orderedStops = train.stops.length > 0
        ? train.stops
        : [{ station: train.from }, { station: train.to }];
      const fromIdx = from ? findStopIndex(orderedStops, from) : -1;
      const toIdx = to ? findStopIndex(orderedStops, to) : -1;

      const matchFrom = !from || fromIdx !== -1;
      const matchTo = !to || toIdx !== -1;
      // Enforce travel direction along the route when both origin and destination are given
      const matchDirection =
        !from || !to || (fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx);

      const matchClass =
        seatClass === 'All Classes' || train.classes.some((c) => c.code === seatClass);
      return matchFrom && matchTo && matchDirection && matchClass;
    });

    if (sort === 'price_asc') {
      results = [...results].sort((a, b) => minTrainFare(a) - minTrainFare(b));
    } else if (sort === 'price_desc') {
      results = [...results].sort((a, b) => minTrainFare(b) - minTrainFare(a));
    } else if (sort === 'departure_desc') {
      results = [...results].sort(
        (a, b) => parseTimeToMinutes(b.departureTime) - parseTimeToMinutes(a.departureTime)
      );
    } else {
      results = [...results].sort(
        (a, b) => parseTimeToMinutes(a.departureTime) - parseTimeToMinutes(b.departureTime)
      );
    }

    res.json({ trains: results, dateWindow: getValidDateBounds() });
  } catch (err) {
    console.error('Train search error:', err);
    res.status(500).json({ error: 'Failed to search trains.' });
  }
});

app.get('/api/trains/:idOrSlug', async (req, res) => {
  try {
    const idOrSlug = String(req.params.idOrSlug || '').trim();
    const train = await getTrainByIdOrSlug(idOrSlug);
    if (!train) {
      res.status(404).json({ error: `Train '${idOrSlug}' not found.` });
      return;
    }
    res.json({ train, status: train.status || 'On Time', dateWindow: getValidDateBounds() });
  } catch (err) {
    console.error('Train detail error:', err);
    res.status(500).json({ error: 'Unable to load train details.' });
  }
});

app.get('/api/seats/availability', async (req, res) => {
  try {
    const trainId = String(req.query.trainId || '');
    const date = String(req.query.date || '');
    const coach = String(req.query.coach || 'KA');
    const excludeHoldId = req.query.holdId ? String(req.query.holdId) : undefined;

    if (!trainId || !date) {
      res.status(400).json({ error: 'trainId and date are required.' });
      return;
    }
    const occupied = await getOccupiedSeatsForCoach(trainId, date, coach, excludeHoldId);
    res.json({ occupiedSeats: occupied });
  } catch (err) {
    console.error('Seat availability error:', err);
    res.status(500).json({ error: 'Unable to fetch seat availability.' });
  }
});

app.get('/api/pnr/:pnr', async (req, res) => {
  try {
    const pnr = String(req.params.pnr || '').trim().toUpperCase();
    const phone = req.query.phone ? normalizeBdPhone(String(req.query.phone)) : '';
    const booking = await findBookingByPnr(pnr);
    if (!booking) {
      res.status(404).json({ error: `No ticket found with PNR ${pnr}.` });
      return;
    }
    if (phone && normalizeBdPhone(booking.passengerPhone) !== phone) {
      res.status(403).json({ error: 'Phone number does not match this PNR record.' });
      return;
    }

    const token = extractRequestToken(req);
    const requester = verifySessionToken(token);
    const isAuthorizedViewer =
      Boolean(phone && normalizeBdPhone(booking.passengerPhone) === phone) ||
      Boolean(
        requester &&
          (requester.role === 'admin' ||
            requester.role === 'staff' ||
            requester.userId === booking.userId)
      );

    const statuses = await getJourneyStatusesMap();
    const liveStatus = statuses[booking.train.id] || booking.train.status || 'On Time';
    res.json({
      booking: isAuthorizedViewer ? booking : maskBookingForPublicPnr(booking),
      liveStatus,
      piiProtected: !isAuthorizedViewer,
    });
  } catch (err) {
    console.error('PNR lookup error:', err);
    res.status(500).json({ error: 'Unable to verify PNR.' });
  }
});

// Public Newsletter & Passenger Support Endpoints
app.post('/api/newsletter/subscribe', (req, res) => {
  const schema = z.object({ email: z.string().trim().email('Please enter a valid email address.') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  if (!runtimeState.newsletterSubscribers.some((s) => s.email === email)) {
    runtimeState.newsletterSubscribers.push({ email, subscribedAt: new Date().toISOString() });
  }
  res.status(201).json({ ok: true, email });
});

app.post('/api/support/inquiries', (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2, 'Full name is required.'),
    email: z.string().trim().email('Valid email address is required.'),
    message: z.string().trim().min(5, 'Please enter a brief inquiry or PNR message.'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid inquiry submission.' });
    return;
  }
  const inquiry = {
    id: `inq-${crypto.randomUUID().slice(0, 8)}`,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    message: parsed.data.message,
    createdAt: new Date().toISOString(),
  };
  runtimeState.supportInquiries.unshift(inquiry);
  res.status(201).json({ ok: true, inquiryId: inquiry.id });
});

// ======================= AUTHENTICATION & RBAC =======================
app.get('/api/auth/portal-status', (_req, res) => {
  res.json({ adminConfigured: true, staffConfigured: true });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const ipKey = req.ip || 'local';
    if (!checkRateLimit(`reg:${ipKey}`, 20, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many registration attempts. Please wait a few minutes.' });
      return;
    }

    const schema = z.object({
      name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
      method: z.enum(['email', 'phone']),
      email: z.string().trim().optional(),
      phone: z.string().trim().optional(),
      division: z.string().trim().optional(),
      password: z.string(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      return;
    }

    const { name, method, password, division } = parsed.data;
    const pwdCheck = validateStrongPassword(password);
    if (!pwdCheck.valid) {
      res.status(400).json({ error: pwdCheck.message });
      return;
    }

    let normalizedEmail = (parsed.data.email || '').toLowerCase();
    const normalizedPhone = parsed.data.phone ? normalizeBdPhone(parsed.data.phone) : '';

    if (method === 'email') {
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
        return;
      }
      if (normalizedPhone && !isValidBdPhone(normalizedPhone)) {
        res.status(400).json({ error: 'Mobile number must be a valid 11-digit BD number (01XXXXXXXXX).' });
        return;
      }
    } else {
      if (!normalizedPhone || !isValidBdPhone(normalizedPhone)) {
        res.status(400).json({ error: 'Please enter a valid 11-digit BD mobile number (01XXXXXXXXX).' });
        return;
      }
      if (!normalizedEmail) {
        normalizedEmail = `${normalizedPhone}@mobile.railway.bd`;
      }
    }

    const duplicate = await findUserByEmailOrPhone({
      email: normalizedEmail,
      phone: normalizedPhone || undefined,
    });
    if (duplicate) {
      res.status(409).json({
        error: 'An account already exists with this email or mobile number. Please Sign In.',
      });
      return;
    }

    const { hash } = hashPassword(password);
    // Strict RBAC: public registration can ONLY assign role 'passenger'
    const newUser = await createUser({
      name,
      email: normalizedEmail,
      phone: normalizedPhone || undefined,
      division: division || undefined,
      passwordHash: hash,
      provider: method,
      role: 'passenger',
    });

    pushNotification(newUser.id, {
      title: 'Welcome to Bangladesh Railway',
      message: 'Your passenger account is active. You can reserve up to 5 seats within the 7-day window.',
      type: 'alert',
    });

    const token = signSessionToken({
      userId: newUser.id,
      email: newUser.email,
      phone: newUser.phone,
      name: newUser.name,
      role: 'passenger',
    });
    setSessionCookie(req, res, token);

    res.status(201).json({ user: sanitizeUserDto(newUser, token) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to register account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const ipKey = req.ip || 'local';
    if (!checkRateLimit(`login:${ipKey}`, 20, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please try again in 5 minutes.' });
      return;
    }

    const schema = z.object({
      identifier: z.string().trim().min(3, 'Enter your email or mobile number.'),
      password: z.string().min(1, 'Password is required.'),
      rememberMe: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login request.' });
      return;
    }

    const rawId = parsed.data.identifier.trim();
    const isPhoneInput = /^[+0-9\s-]+$/.test(rawId);
    const normalizedPhone = isPhoneInput ? normalizeBdPhone(rawId) : '';
    const normalizedEmail = rawId.toLowerCase();

    const user = await findUserByEmailOrPhone(
      isPhoneInput ? { phone: normalizedPhone } : { email: normalizedEmail }
    );

    if (!user) {
      res.status(401).json({
        error: isPhoneInput
          ? 'No account found for this mobile number. Please create an account first.'
          : 'No account found for this email. Please create an account or continue with Google.',
      });
      return;
    }

    if (user.role !== 'passenger') {
      res.status(403).json({
        error: 'This passenger login is for clients only. Authorized personnel must sign in from the dedicated Staff or Admin portal.',
      });
      return;
    }

    if (user.isBlocked) {
      res.status(403).json({
        error: 'Your account has been blocked by Bangladesh Railway administration.',
      });
      return;
    }

    if (!user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect password. Please try again or reset your password.' });
      return;
    }

    await touchUserLogin(user.id);
    const ttlHours = parsed.data.rememberMe === false ? 12 : 24 * 7;
    const token = signSessionToken(
      {
        userId: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        role: user.role,
      },
      ttlHours
    );
    setSessionCookie(req, res, token, ttlHours);

    res.json({ user: sanitizeUserDto(user, token) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

// ======================= DEDICATED STAFF AUTH (SEPARATE FROM CLIENT & ADMIN) =======================
app.post('/api/staff/auth/register', async (req, res) => {
  try {
    const ipKey = req.ip || 'local';
    if (!checkRateLimit(`staff-reg:${ipKey}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
      return;
    }

    const schema = z.object({
      name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
      email: z.string().trim().email('Please enter a valid official email address.'),
      phone: bdPhoneSchema,
      division: z.string().trim().optional(),
      employeeId: z.string().trim().min(2, 'Staff Employee ID is required (e.g. BR-STF-104).'),
      assignedStation: z.string().trim().min(2, 'Assigned station is required.'),
      staffPasscode: z.string().min(6, 'Staff authorization passcode is required.'),
      password: z.string(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid staff registration details.' });
      return;
    }

    const { name, email, phone, division, employeeId, assignedStation, staffPasscode, password } = parsed.data;
    const staffCreds = getStaffCredentialsConfig();
    if (!safeEqualStrings(staffPasscode.trim(), staffCreds.passcode)) {
      res.status(401).json({ error: 'Invalid Staff authorization passcode.' });
      return;
    }

    const pwdCheck = validateStrongPassword(password);
    if (!pwdCheck.valid) {
      res.status(400).json({ error: pwdCheck.message });
      return;
    }

    const normalizedEmail = email.toLowerCase();
    const normalizedPhone = normalizeBdPhone(phone);
    const duplicate = await findUserByEmailOrPhone({
      email: normalizedEmail,
      phone: normalizedPhone,
    });
    if (duplicate) {
      res.status(409).json({ error: 'A staff or user account already exists with this email or mobile number.' });
      return;
    }

    const { hash } = hashPassword(password);
    const staffUser = await createUser({
      name,
      email: normalizedEmail,
      phone: normalizedPhone,
      division: division || 'Dhaka',
      employeeId,
      assignedStation,
      passwordHash: hash,
      provider: 'email',
      role: 'staff',
    });

    appendAuditLog(staffUser.name, 'staff', 'STAFF_REGISTERED', `${staffUser.email} (${employeeId})`);

    const token = signSessionToken({
      userId: staffUser.id,
      email: staffUser.email,
      phone: staffUser.phone,
      name: staffUser.name,
      role: 'staff',
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUserDto(staffUser, token) });
  } catch (err) {
    console.error('Staff register error:', err);
    res.status(500).json({ error: 'Unable to register staff account.' });
  }
});

app.post('/api/staff/auth/login', async (req, res) => {
  try {
    const ipKey = req.ip || 'local';
    if (!checkRateLimit(`staff-login:${ipKey}`, 20, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many staff login attempts. Please wait a few minutes.' });
      return;
    }

    const schema = z.object({
      identifier: z.string().trim().min(3, 'Enter your Staff email or mobile number.'),
      password: z.string().min(1, 'Password is required.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid staff login request.' });
      return;
    }

    const rawId = parsed.data.identifier.trim();
    const isPhoneInput = /^[+0-9\s-]+$/.test(rawId);
    const user = await findUserByEmailOrPhone(
      isPhoneInput ? { phone: normalizeBdPhone(rawId) } : { email: rawId.toLowerCase() }
    );

    if (!user || user.role !== 'staff') {
      res.status(401).json({ error: 'No Staff operator account matches those credentials.' });
      return;
    }
    if (user.isBlocked) {
      res.status(403).json({ error: 'This Staff operator account has been suspended by Admin.' });
      return;
    }
    if (!user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect Staff password.' });
      return;
    }

    await touchUserLogin(user.id);
    appendAuditLog(user.name, 'staff', 'STAFF_LOGIN', user.email);

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: 'staff',
    });
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUserDto(user, token) });
  } catch (err) {
    console.error('Staff login error:', err);
    res.status(500).json({ error: 'Staff login failed.' });
  }
});

// ======================= DEDICATED ADMIN AUTH (SEPARATE FROM CLIENT & STAFF) =======================
app.post('/api/admin/auth/register', async (req, res) => {
  try {
    const ipKey = req.ip || 'local';
    if (!checkRateLimit(`admin-reg:${ipKey}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many admin registration attempts. Please try again later.' });
      return;
    }

    const schema = z.object({
      name: z.string().trim().min(2, 'Administrator full name must be at least 2 characters.'),
      email: z.string().trim().email('Please enter a valid administrator email.'),
      phone: bdPhoneSchema,
      division: z.string().trim().optional(),
      adminPasscode: z.string().min(6, 'Admin authorization passcode is required.'),
      password: z.string(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin registration details.' });
      return;
    }

    const { name, email, phone, division, adminPasscode, password } = parsed.data;
    const adminCreds = getAdminCredentialsConfig();
    if (!safeEqualStrings(adminPasscode.trim(), adminCreds.passcode)) {
      res.status(401).json({ error: 'Invalid Admin authorization passcode.' });
      return;
    }

    const pwdCheck = validateStrongPassword(password);
    if (!pwdCheck.valid) {
      res.status(400).json({ error: pwdCheck.message });
      return;
    }

    const normalizedEmail = email.toLowerCase();
    const normalizedPhone = normalizeBdPhone(phone);
    const duplicate = await findUserByEmailOrPhone({
      email: normalizedEmail,
      phone: normalizedPhone,
    });
    if (duplicate) {
      res.status(409).json({ error: 'An account already exists with this email or mobile number.' });
      return;
    }

    const { hash } = hashPassword(password);
    const adminUser = await createUser({
      name,
      email: normalizedEmail,
      phone: normalizedPhone,
      division: division || 'Dhaka',
      passwordHash: hash,
      provider: 'email',
      role: 'admin',
    });

    appendAuditLog(adminUser.name, 'admin', 'ADMIN_REGISTERED', adminUser.email);

    const token = signSessionToken({
      userId: adminUser.id,
      email: adminUser.email,
      phone: adminUser.phone,
      name: adminUser.name,
      role: 'admin',
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUserDto(adminUser, token) });
  } catch (err) {
    console.error('Admin register error:', err);
    res.status(500).json({ error: 'Unable to register admin account.' });
  }
});

app.post('/api/admin/auth/login', async (req, res) => {
  try {
    const ipKey = req.ip || 'local';
    if (!checkRateLimit(`admin-login:${ipKey}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many admin login attempts. Please wait a few minutes.' });
      return;
    }

    const schema = z.object({
      identifier: z.string().trim().min(3, 'Enter your Admin email or mobile number.'),
      password: z.string().min(1, 'Password is required.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin login request.' });
      return;
    }

    const rawId = parsed.data.identifier.trim();
    const isPhoneInput = /^[+0-9\s-]+$/.test(rawId);
    const user = await findUserByEmailOrPhone(
      isPhoneInput ? { phone: normalizeBdPhone(rawId) } : { email: rawId.toLowerCase() }
    );

    if (!user || user.role !== 'admin') {
      res.status(401).json({ error: 'No System Admin account matches those credentials.' });
      return;
    }
    if (user.isBlocked) {
      res.status(403).json({ error: 'This Admin account is currently disabled.' });
      return;
    }
    if (!user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect Admin password.' });
      return;
    }

    await touchUserLogin(user.id);
    appendAuditLog(user.name, 'admin', 'ADMIN_LOGIN', user.email);

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: 'admin',
    });
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUserDto(user, token) });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Admin login failed.' });
  }
});

// First-party Google OAuth top-level redirect bridge (eliminates third-party cookie blocking across Vercel domains)
app.get('/api/auth/google/start', async (req, res) => {
  const clientRedirect = resolveSafeClientRedirectUrl(
    typeof req.query.callbackURL === 'string' ? req.query.callbackURL : undefined,
    req
  );
  if (!isGoogleOAuthConfigured()) {
    const errUrl = new URL(clientRedirect);
    errUrl.searchParams.set('oauth_error', 'google_not_configured');
    res.redirect(302, errUrl.toString());
    return;
  }

  try {
    const serverOrigin = process.env.BETTER_AUTH_URL?.trim().replace(/\/+$/, '') || getRequestBaseUrl(req);
    const completeUrl = `${serverOrigin}/api/auth/google/complete?redirect=${encodeURIComponent(clientRedirect)}`;
    const auth = getBetterAuth(serverOrigin);
    const response = await auth.api.signInSocial({
      body: {
        provider: 'google',
        callbackURL: completeUrl,
        disableRedirect: true,
      },
      asResponse: true,
    });

    const cookies =
      typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : response.headers.get('set-cookie')
        ? [response.headers.get('set-cookie')!]
        : [];
    if (cookies.length > 0) {
      res.setHeader('Set-Cookie', cookies);
    }

    const payload = (await response.json().catch(() => ({}))) as { url?: string; message?: string };
    if (!response.ok || !payload.url) {
      const errUrl = new URL(clientRedirect);
      errUrl.searchParams.set('oauth_error', payload.message || 'oauth_start_failed');
      res.redirect(302, errUrl.toString());
      return;
    }

    res.redirect(302, payload.url);
  } catch (err) {
    console.error('Google OAuth start error:', err);
    const errUrl = new URL(clientRedirect);
    errUrl.searchParams.set('oauth_error', 'oauth_start_failed');
    res.redirect(302, errUrl.toString());
  }
});

app.get('/api/auth/google/complete', async (req, res) => {
  const clientRedirect = resolveSafeClientRedirectUrl(
    typeof req.query.redirect === 'string' ? req.query.redirect : undefined,
    req
  );

  try {
    const serverOrigin = process.env.BETTER_AUTH_URL?.trim().replace(/\/+$/, '') || getRequestBaseUrl(req);
    const baUser = await getBetterAuthSessionUser(req.headers, serverOrigin);
    if (!baUser || !baUser.email) {
      const errUrl = new URL(clientRedirect);
      errUrl.searchParams.set('oauth_error', 'oauth_session_missing');
      res.redirect(302, errUrl.toString());
      return;
    }

    const user = await syncBetterAuthUser({
      name: baUser.name,
      email: baUser.email,
      image: baUser.image,
    });

    if (user.isBlocked) {
      clearSessionCookie(req, res);
      const errUrl = new URL(clientRedirect);
      errUrl.searchParams.set('oauth_error', 'account_blocked');
      res.redirect(302, errUrl.toString());
      return;
    }

    const sessionToken = signSessionToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
    });
    setSessionCookie(req, res, sessionToken);

    const handoffToken = signOAuthHandoffToken(user.id);
    const targetUrl = new URL(clientRedirect);
    targetUrl.hash = `oauth_token=${encodeURIComponent(handoffToken)}`;
    res.redirect(302, targetUrl.toString());
  } catch (err) {
    console.error('Google OAuth complete error:', err);
    const errUrl = new URL(clientRedirect);
    errUrl.searchParams.set('oauth_error', 'oauth_complete_failed');
    res.redirect(302, errUrl.toString());
  }
});

app.post('/api/auth/oauth/exchange', async (req, res) => {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const userId = verifyOAuthHandoffToken(token);
    if (!userId) {
      res.status(401).json({ error: 'Google sign-in session expired. Please try again.' });
      return;
    }

    const user = await findUserById(userId);
    if (!user) {
      res.status(404).json({ error: 'Authenticated passenger account not found.' });
      return;
    }
    if (user.isBlocked) {
      res.status(403).json({
        error: 'Your account has been blocked by Bangladesh Railway administration.',
      });
      return;
    }

    const sessionToken = signSessionToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
    });
    setSessionCookie(req, res, sessionToken);
    res.json({ user: sanitizeUserDto(user, sessionToken) });
  } catch (err) {
    console.error('OAuth exchange error:', err);
    res.status(500).json({ error: 'Unable to complete Google sign-in.' });
  }
});

// Verified Better Auth OAuth / Session Sync (fallback for same-origin sessions)
app.post('/api/auth/ba/sync-session', async (req, res) => {
  try {
    const serverOrigin = process.env.BETTER_AUTH_URL?.trim().replace(/\/+$/, '') || getRequestBaseUrl(req);
    const baUser = await getBetterAuthSessionUser(req.headers, serverOrigin);
    if (!baUser || !baUser.email) {
      res.status(401).json({ error: 'No verified Better Auth session found.' });
      return;
    }

    const user = await syncBetterAuthUser({
      name: baUser.name,
      email: baUser.email,
      image: baUser.image,
    });

    if (user.isBlocked) {
      clearSessionCookie(req, res);
      res.status(403).json({
        error: 'Your account has been blocked by Bangladesh Railway administration.',
      });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
    });
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUserDto(user, token) });
  } catch (err) {
    console.error('Better Auth sync error:', err);
    res.status(500).json({ error: 'Unable to synchronize Better Auth session.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/request-reset', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    if (!identifier) {
      res.status(400).json({ error: 'Enter your registered email or mobile number.' });
      return;
    }
    const isPhone = /^[+0-9\s-]+$/.test(identifier);
    const user = await findUserByEmailOrPhone(
      isPhone ? { phone: normalizeBdPhone(identifier) } : { email: identifier.toLowerCase() }
    );
    if (!user) {
      res.status(404).json({ error: 'No registered account matches that email or mobile number.' });
      return;
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    runtimeState.resetCodes.set(user.id, {
      code,
      identifier,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    res.json({
      ok: true,
      userId: user.id,
      demoResetCode: code,
      message: 'Verification OTP generated for password reset.',
    });
  } catch (err) {
    console.error('Reset request error:', err);
    res.status(500).json({ error: 'Unable to process reset request.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const schema = z.object({
      identifier: z.string().trim().min(3),
      code: z.string().trim().length(6),
      newPassword: z.string(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter the 6-digit reset code and a strong new password.' });
      return;
    }

    const pwdCheck = validateStrongPassword(parsed.data.newPassword);
    if (!pwdCheck.valid) {
      res.status(400).json({ error: pwdCheck.message });
      return;
    }

    const rawId = parsed.data.identifier;
    const isPhone = /^[+0-9\s-]+$/.test(rawId);
    const user = await findUserByEmailOrPhone(
      isPhone ? { phone: normalizeBdPhone(rawId) } : { email: rawId.toLowerCase() }
    );
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const record = runtimeState.resetCodes.get(user.id);
    if (!record || record.expiresAt < Date.now() || !safeEqualStrings(record.code, parsed.data.code)) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }

    const { hash } = hashPassword(parsed.data.newPassword);
    await updateUserPasswordHash(user.id, hash);
    runtimeState.resetCodes.delete(user.id);
    pushNotification(user.id, {
      title: 'Password Updated',
      message: 'Your account password was successfully reset.',
      type: 'alert',
    });

    res.json({ ok: true, message: 'Password updated! You can now sign in with your new password.' });
  } catch (err) {
    console.error('Password reset error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

app.post('/api/auth/claim-role', async (req, res) => {
  try {
    const schema = z.object({
      role: z.enum(['admin', 'staff']),
      passcode: z.string().min(6, 'Portal passcode must be at least 6 characters.'),
      name: z.string().trim().min(2).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid portal request.' });
      return;
    }

    const { role, passcode, name } = parsed.data;
    const creds = role === 'admin' ? getAdminCredentialsConfig() : getStaffCredentialsConfig();
    const claimedHash =
      role === 'admin'
        ? runtimeState.claimedPortalPasscodes.adminHash
        : runtimeState.claimedPortalPasscodes.staffHash;

    if (claimedHash) {
      if (!verifyPassword(passcode, claimedHash) && !safeEqualStrings(passcode, creds.passcode)) {
        res.status(401).json({ error: `Invalid ${role} passcode.` });
        return;
      }
    } else if (!safeEqualStrings(passcode, creds.passcode)) {
      res.status(401).json({ error: `Invalid ${role} passcode.` });
      return;
    }

    const user = await upsertStaffOrAdminPortalUser({
      email: creds.email,
      defaultName: role === 'admin' ? 'Railway Chief Admin' : 'Station Master Operator',
      customName: name,
      role,
    });

    if (user.isBlocked) {
      res.status(403).json({ error: 'Portal operator account is blocked.' });
      return;
    }

    appendAuditLog(user.name, role, `${role.toUpperCase()}_PORTAL_LOGIN`, 'Portal Session Authenticated');

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    setSessionCookie(req, res, token);

    res.json({ user: sanitizeUserDto(user, token) });
  } catch (err) {
    console.error('Claim portal error:', err);
    res.status(500).json({ error: 'Unable to authenticate portal access.' });
  }
});

// ======================= PROTECTED PASSENGER ROUTES =======================
app.get('/api/profile/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const user = await findUserById(req.user!.userId);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    const notifications = runtimeState.notifications.get(user.id) || [];
    res.json({ user: sanitizeUserDto(user), notifications });
  } catch (err) {
    console.error('Profile fetch error:', err);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

app.patch('/api/profile/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    if (req.body && ('role' in req.body || 'isBlocked' in req.body)) {
      res.status(403).json({ error: 'Role or privilege fields cannot be modified from profile settings.' });
      return;
    }

    const schema = z.object({
      name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80).optional(),
      phone: z
        .string()
        .trim()
        .refine((v) => !v || isValidBdPhone(v), {
          message: 'Enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX).',
        })
        .optional(),
      division: z.string().trim().max(40).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
      return;
    }

    const updated = await updateUserProfile(req.user!.userId, {
      name: parsed.data.name,
      phone: parsed.data.phone ? normalizeBdPhone(parsed.data.phone) : parsed.data.phone,
      division: parsed.data.division,
    });

    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    res.json({ user: sanitizeUserDto(updated) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.post('/api/profile/co-travelers', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2),
      phone: bdPhoneSchema,
      age: z.string().trim().optional(),
      gender: z.enum(['Male', 'Female', 'Other']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid traveler info.' });
      return;
    }

    const traveler = {
      id: `ct-${crypto.randomUUID().slice(0, 6)}`,
      name: parsed.data.name,
      phone: normalizeBdPhone(parsed.data.phone),
      age: parsed.data.age,
      gender: parsed.data.gender,
    };
    const coTravelers = await addUserCoTraveler(req.user!.userId, traveler);
    res.status(201).json({ coTravelers });
  } catch (err) {
    console.error('Add co-traveler error:', err);
    res.status(500).json({ error: 'Unable to save co-traveler.' });
  }
});

app.delete('/api/profile/co-travelers/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const coTravelers = await removeUserCoTraveler(req.user!.userId, String(req.params.id));
    res.json({ coTravelers });
  } catch (err) {
    console.error('Delete co-traveler error:', err);
    res.status(500).json({ error: 'Unable to remove co-traveler.' });
  }
});

// Create Atomic Seat Hold (Max 5 Seats + 7-Day Window + Per-User Quota Check)
app.post('/api/holds', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const maxSeats = runtimeState.settings.maxTicketsPerBooking;
    const schema = z.object({
      trainId: z.string().min(1),
      date: z.string().refine(isWithinDateWindow, {
        message: `Date must be within today and +${runtimeState.settings.advanceBookingDays} days.`,
      }),
      seatClass: z.enum(['AC_B', 'AC_S', 'SNIGDHA', 'F_BERTH', 'S_CHAIR', 'SHOVON']),
      coach: z.string().min(1),
      seats: z
        .array(z.string().min(1))
        .min(1, 'Select at least 1 seat.')
        .max(maxSeats, `Maximum ${maxSeats} seats allowed per booking.`),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid seat hold request.' });
      return;
    }

    const { trainId, date, seatClass, coach, seats } = parsed.data;
    const seatValidationError = validateSeatsAndPassengers(coach, seats);
    if (seatValidationError) {
      res.status(400).json({ error: seatValidationError });
      return;
    }
    const train = await getTrainByIdOrSlug(trainId);
    if (!train) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    if (!train.classes.some((c) => c.code === seatClass)) {
      res.status(400).json({ error: `Seat class '${seatClass}' is unavailable on ${train.name}.` });
      return;
    }

    const existingUserSeats = await countUserActiveSeatsForTrainDate(req.user!.userId, trainId, date);
    if (existingUserSeats + seats.length > maxSeats) {
      res.status(400).json({
        error: `Ticket limit reached: you already hold ${existingUserSeats} seat(s) on this train & date (max ${maxSeats} per passenger).`,
      });
      return;
    }

    const occupied = await getOccupiedSeatsForCoach(trainId, date, coach);
    const conflict = seats.find((s) => occupied.includes(s));
    if (conflict) {
      res.status(409).json({
        error: `Seat ${conflict} was just reserved or held by another passenger. Please choose another seat.`,
      });
      return;
    }

    runtimeState.holds = runtimeState.holds.filter(
      (h) => !(h.trainId === trainId && h.date === date && h.holdId.startsWith(req.user!.userId))
    );

    const expiresAt = Date.now() + runtimeState.settings.seatHoldMinutes * 60 * 1000;
    const hold = {
      holdId: `${req.user!.userId}-${crypto.randomUUID().slice(0, 8)}`,
      trainId,
      date,
      seatClass,
      coach,
      seats,
      expiresAt,
    };
    runtimeState.holds.push(hold);

    res.status(201).json({ hold });
  } catch (err) {
    console.error('Create seat hold error:', err);
    res.status(500).json({ error: 'Unable to hold selected seats.' });
  }
});

app.delete('/api/holds/:holdId', requireAuth, (req: AuthedRequest, res) => {
  runtimeState.holds = runtimeState.holds.filter((h) => h.holdId !== req.params.holdId);
  res.json({ ok: true });
});

// ======================= TWO-STEP BOOKING & IDEMPOTENT PAYMENT =======================
const bookingPayloadSchema = z.object({
  holdId: z.string().optional(),
  trainId: z.string().min(1),
  fromStation: z.string().trim().optional(),
  toStation: z.string().trim().optional(),
  date: z.string().refine(isWithinDateWindow, {
    message: `Journey date must be between today and +${runtimeState.settings.advanceBookingDays} days.`,
  }),
  seatClass: z.enum(['AC_B', 'AC_S', 'SNIGDHA', 'F_BERTH', 'S_CHAIR', 'SHOVON']),
  coach: z.string().min(1),
  seats: z.array(z.string()).min(1),
  passengers: z
    .array(
      z.object({
        seat: z.string().min(1),
        name: z.string().trim().min(2, 'Passenger name is required for every seat.'),
        phone: bdPhoneSchema,
        age: z.string().trim().optional(),
        gender: z.enum(['Male', 'Female', 'Other']).optional(),
      })
    )
    .min(1),
  nidOrPassport: z.string().trim().min(4, 'NID or Passport number is required.'),
  passengerEmail: z.string().trim().optional(),
  paymentMethod: z.enum(['bkash', 'nagad', 'rocket', 'card', 'netbanking']),
});

// Step 1: Save booking with initial status 'pending payment' & server-calculated totalPrice
app.post('/api/bookings', requireAuth, async (req: AuthedRequest, res) => {
  try {
    if (!checkRateLimit(`book:${req.user!.userId}`, 25, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many booking attempts. Please slow down.' });
      return;
    }

    const parsed = bookingPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking details.' });
      return;
    }

    const data = parsed.data;
    if (data.seats.length > runtimeState.settings.maxTicketsPerBooking) {
      res.status(400).json({
        error: `Maximum ${runtimeState.settings.maxTicketsPerBooking} seats allowed per booking.`,
      });
      return;
    }

    const seatValidationError = validateSeatsAndPassengers(data.coach, data.seats, data.passengers);
    if (seatValidationError) {
      res.status(400).json({ error: seatValidationError });
      return;
    }

    const normalizedPassengers: PassengerSeatEntry[] = data.passengers.map((p) => ({
      ...p,
      phone: normalizeBdPhone(p.phone),
    }));

    const created = await createPendingBooking({
      userId: req.user!.userId,
      holdId: data.holdId,
      trainId: data.trainId,
      fromStation: data.fromStation,
      toStation: data.toStation,
      date: data.date,
      seatClass: data.seatClass,
      coach: data.coach,
      seats: data.seats,
      passengers: normalizedPassengers,
      nidOrPassport: data.nidOrPassport,
      passengerEmail: data.passengerEmail || req.user!.email,
      paymentMethod: data.paymentMethod,
    });

    if (!created.ok) {
      res.status(created.status).json({ error: created.error });
      return;
    }

    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'BOOKING_PENDING_PAYMENT',
      `${created.booking.pnr} (${data.seats.join(', ')})`
    );
    res.status(201).json({ booking: created.booking });
  } catch (err) {
    console.error('Create pending booking error:', err);
    res.status(500).json({ error: 'Failed to create pending booking.' });
  }
});

// Step 2: Idempotent Payment Checkout (Stripe Checkout Session OR BD Gateway Settlement)
app.post('/api/payments/checkout', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      pnr: z.string().trim().min(4),
      paymentMethod: z.enum(['bkash', 'nagad', 'rocket', 'card', 'netbanking']),
      simulateFailure: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment request.' });
      return;
    }

    const booking = await findBookingByPnr(parsed.data.pnr);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    if (
      req.user!.role !== 'admin' &&
      booking.userId !== req.user!.userId &&
      booking.passengerEmail !== req.user!.email
    ) {
      res.status(403).json({ error: 'You are not authorized to pay for this booking.' });
      return;
    }

    if (booking.status !== 'pending payment') {
      res.status(409).json({
        error: `Duplicate payment blocked: booking ${booking.pnr} is already '${booking.status}'.`,
      });
      return;
    }

    const existingTx = await findSuccessfulTransactionByBookingId(booking.id || booking.pnr);
    if (existingTx) {
      res.status(409).json({
        error: `Booking ${booking.pnr} already has a confirmed payment (${existingTx.transactionId}).`,
      });
      return;
    }

    const prefixMap: Record<PaymentMethod, string> = {
      bkash: 'BK',
      nagad: 'NG',
      rocket: 'RK',
      card: 'CD',
      netbanking: 'NB',
    };

    if (parsed.data.simulateFailure) {
      const failedTxn = `TXN-${prefixMap[parsed.data.paymentMethod]}-${Math.floor(100000 + Math.random() * 900000)}`;
      await recordFailedTransaction({
        booking,
        paymentMethod: parsed.data.paymentMethod,
        transactionId: failedTxn,
      });
      pushNotification(req.user!.userId, {
        title: 'Payment Declined',
        message: `Payment ${failedTxn} declined for ${booking.pnr}. Held seats were released.`,
        type: 'payment',
      });
      res.status(402).json({
        error: `${parsed.data.paymentMethod.toUpperCase()} payment could not be completed (${failedTxn}).`,
        transactionId: failedTxn,
        paymentStatus: 'FAILED',
      });
      return;
    }

    // Use real Stripe Checkout Session for Card payments when STRIPE_SECRET_KEY is configured
    const stripe = getStripeClient();
    if (parsed.data.paymentMethod === 'card' && stripe) {
      const baseUrl = getRequestBaseUrl(req);
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: booking.passengerEmail,
        metadata: {
          pnr: booking.pnr,
          bookingId: booking.id || booking.pnr,
          passengerId: req.user!.userId,
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'bdt',
              unit_amount: Math.round(booking.totalFare * 100),
              product_data: {
                name: `${booking.train.name} (#${booking.train.number}) — ${booking.pnr}`,
                description: `${booking.fromStation || booking.train.from} to ${booking.toStation || booking.train.to} · ${booking.date} · Coach ${booking.coach} (${booking.seats.join(', ')})`,
              },
            },
          },
        ],
        success_url: `${baseUrl}/book-ticket?payment=success&pnr=${encodeURIComponent(booking.pnr)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/book-ticket?payment=cancelled&pnr=${encodeURIComponent(booking.pnr)}`,
      });

      res.json({
        stripeMode: true,
        sessionId: session.id,
        checkoutUrl: session.url,
        booking,
      });
      return;
    }

    const transactionId = `TXN-${prefixMap[parsed.data.paymentMethod]}-${Math.floor(100000 + Math.random() * 900000)}`;
    const settled = await settleBookingPayment({
      pnr: booking.pnr,
      paymentMethod: parsed.data.paymentMethod,
      transactionId,
    });

    if (!settled.ok) {
      res.status(settled.status).json({ error: settled.error });
      return;
    }

    pushNotification(req.user!.userId, {
      title: `Booking Confirmed · ${settled.booking.pnr}`,
      message: `${settled.booking.train.name} (${settled.booking.coach}: ${settled.booking.seats.join(', ')}) paid ৳${settled.booking.totalFare} via ${parsed.data.paymentMethod.toUpperCase()}.`,
      type: 'booking',
    });
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'BOOKING_CONFIRMED',
      `${settled.booking.pnr} (${settled.booking.seats.join(', ')})`
    );

    res.json({ booking: settled.booking, transaction: settled.transaction });
  } catch (err) {
    console.error('Payment checkout error:', err);
    res.status(500).json({ error: 'Payment processing failed.' });
  }
});

// Verify returning Stripe Checkout Session and ensure idempotent settlement
app.get('/api/payments/verify-session', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const sessionId = String(req.query.session_id || '').trim();
    const pnr = String(req.query.pnr || '').trim().toUpperCase();
    if (!sessionId) {
      res.status(400).json({ error: 'Stripe session_id is required.' });
      return;
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({ error: 'Stripe is not configured on this server.' });
      return;
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const metaPnr = (session.metadata?.pnr || pnr).toUpperCase();
    const booking = metaPnr ? await findBookingByPnr(metaPnr) : null;
    if (!booking) {
      res.status(404).json({ error: 'Associated booking not found.' });
      return;
    }

    if (req.user!.role !== 'admin' && booking.userId !== req.user!.userId) {
      res.status(403).json({ error: 'Unauthorized to verify this Stripe session.' });
      return;
    }

    if (session.payment_status !== 'paid') {
      res.status(402).json({ error: 'Stripe payment has not completed yet.', booking });
      return;
    }

    if (booking.status === 'confirmed') {
      res.json({ booking, alreadyConfirmed: true });
      return;
    }

    const txnId = `TXN-ST-${session.id.slice(-8).toUpperCase()}`;
    const settled = await settleBookingPayment({
      pnr: booking.pnr,
      paymentMethod: 'stripe',
      transactionId: txnId,
      stripeSessionId: session.id,
      paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : undefined,
    });

    if (!settled.ok) {
      const refreshed = await findBookingByPnr(booking.pnr);
      if (refreshed && refreshed.status === 'confirmed') {
        res.json({ booking: refreshed, alreadyConfirmed: true });
        return;
      }
      res.status(settled.status).json({ error: settled.error });
      return;
    }

    res.json({ booking: settled.booking, transaction: settled.transaction });
  } catch (err) {
    console.error('Stripe verify session error:', err);
    res.status(500).json({ error: 'Unable to verify Stripe Checkout session.' });
  }
});

// Single-step convenience checkout wrapper delegating strictly to atomic two-step flow
app.post('/api/bookings/checkout', requireAuth, async (req: AuthedRequest, res) => {
  try {
    if (!checkRateLimit(`book:${req.user!.userId}`, 25, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many booking attempts. Please slow down.' });
      return;
    }

    const schema = bookingPayloadSchema.extend({
      simulateFailure: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking details.' });
      return;
    }

    const data = parsed.data;
    if (data.seats.length > runtimeState.settings.maxTicketsPerBooking) {
      res.status(400).json({
        error: `Maximum ${runtimeState.settings.maxTicketsPerBooking} seats allowed per booking.`,
      });
      return;
    }

    const seatValidationError = validateSeatsAndPassengers(data.coach, data.seats, data.passengers);
    if (seatValidationError) {
      res.status(400).json({ error: seatValidationError });
      return;
    }

    const normalizedPassengers: PassengerSeatEntry[] = data.passengers.map((p) => ({
      ...p,
      phone: normalizeBdPhone(p.phone),
    }));

    const pending = await createPendingBooking({
      userId: req.user!.userId,
      holdId: data.holdId,
      trainId: data.trainId,
      fromStation: data.fromStation,
      toStation: data.toStation,
      date: data.date,
      seatClass: data.seatClass,
      coach: data.coach,
      seats: data.seats,
      passengers: normalizedPassengers,
      nidOrPassport: data.nidOrPassport,
      passengerEmail: data.passengerEmail || req.user!.email,
      paymentMethod: data.paymentMethod,
    });

    if (!pending.ok) {
      res.status(pending.status).json({ error: pending.error });
      return;
    }

    const prefixMap: Record<PaymentMethod, string> = {
      bkash: 'BK',
      nagad: 'NG',
      rocket: 'RK',
      card: 'CD',
      netbanking: 'NB',
    };

    if (data.simulateFailure) {
      const failedTxn = `TXN-${prefixMap[data.paymentMethod]}-${Math.floor(100000 + Math.random() * 900000)}`;
      await recordFailedTransaction({
        booking: pending.booking,
        paymentMethod: data.paymentMethod,
        transactionId: failedTxn,
      });
      res.status(402).json({
        error: `${data.paymentMethod.toUpperCase()} payment could not be completed (${failedTxn}). Your held seats were released.`,
        transactionId: failedTxn,
        paymentStatus: 'FAILED',
      });
      return;
    }

    const transactionId = `TXN-${prefixMap[data.paymentMethod]}-${Math.floor(100000 + Math.random() * 900000)}`;
    const settled = await settleBookingPayment({
      pnr: pending.booking.pnr,
      paymentMethod: data.paymentMethod,
      transactionId,
    });

    if (!settled.ok) {
      res.status(settled.status).json({ error: settled.error });
      return;
    }

    pushNotification(req.user!.userId, {
      title: `Booking Confirmed · ${settled.booking.pnr}`,
      message: `${settled.booking.train.name} (${data.coach}: ${data.seats.join(', ')}) paid ৳${settled.booking.totalFare} via ${data.paymentMethod.toUpperCase()}.`,
      type: 'booking',
    });
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'BOOKING_CONFIRMED',
      `${settled.booking.pnr} (${data.seats.join(', ')})`
    );

    res.status(201).json({ booking: settled.booking, transaction: settled.transaction });
  } catch (err) {
    console.error('Booking checkout error:', err);
    res.status(500).json({ error: 'Checkout failed.' });
  }
});

app.get('/api/bookings/mine', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const mine = await listBookingsForPassenger(req.user!.userId);
    res.json({ bookings: mine });
  } catch (err) {
    console.error('My bookings error:', err);
    res.status(500).json({ error: 'Unable to fetch your bookings.' });
  }
});

app.post('/api/bookings/:pnr/cancel', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const pnr = String(req.params.pnr || '').trim().toUpperCase();
    const booking = await findBookingByPnr(pnr);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (
      req.user!.role !== 'admin' &&
      booking.userId !== req.user!.userId &&
      booking.passengerEmail !== req.user!.email
    ) {
      res.status(403).json({ error: 'You can only cancel your own tickets.' });
      return;
    }
    if (booking.status === 'cancelled') {
      res.status(400).json({ error: 'This ticket has already been cancelled.' });
      return;
    }
    if (booking.status === 'completed') {
      res.status(400).json({ error: 'Completed journeys cannot be cancelled.' });
      return;
    }

    const result = await cancelBookingAndRefund(pnr, runtimeState.settings.refundPercentage);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    const updated = result.booking;

    pushNotification(req.user!.userId, {
      title: `Ticket Cancelled · ${updated.pnr}`,
      message: updated.refundAmount
        ? `৳${updated.refundAmount} (${runtimeState.settings.refundPercentage}%) refunded to ${updated.paymentMethod.toUpperCase()}.`
        : `Pending booking ${updated.pnr} was cancelled and seats released.`,
      type: 'refund',
    });
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'TICKET_CANCELLED_REFUNDED',
      `${updated.pnr} (৳${updated.refundAmount || 0})`
    );

    res.json({ booking: updated });
  } catch (err) {
    console.error('Cancel booking error:', err);
    res.status(500).json({ error: 'Unable to cancel booking.' });
  }
});

// ======================= STAFF / OPERATOR ROUTES (ROLE-ISOLATED) =======================
function normalizeStationBase(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
}

function trainServesStation(train: TrainItem, station?: string): boolean {
  const target = normalizeStationBase(station);
  if (!target) return false;
  if (normalizeStationBase(train.from) === target || normalizeStationBase(train.to) === target) {
    return true;
  }
  return train.stops.some((s) => normalizeStationBase(s.station) === target);
}

app.get('/api/staff/manifest', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const [allTrains, allBookings, refundRequests, shiftNotes, serviceAlerts, staffUser] =
      await Promise.all([
        listTrains({ activeOnly: true }),
        listAllBookings(),
        listRefundRequests(),
        listShiftNotes(),
        listServiceAlerts(),
        findUserById(req.user!.userId),
      ]);

    const isAdmin = req.user!.role === 'admin';
    const assignedStation = staffUser?.assignedStation;

    const assignedTrains = isAdmin
      ? allTrains
      : allTrains.filter((t) => t.staffId === req.user!.userId);
    const stationTrains =
      isAdmin || !assignedStation
        ? allTrains
        : allTrains.filter(
            (t) => t.staffId === req.user!.userId || trainServesStation(t, assignedStation)
          );

    const visibleTrainIds = new Set(stationTrains.map((t) => t.id));
    const scopedBookings = isAdmin
      ? allBookings
      : allBookings.filter(
          (b) => visibleTrainIds.has(b.train.id) || b.staffId === req.user!.userId
        );

    const statuses: Record<string, string> = {};
    for (const tr of allTrains) {
      statuses[tr.id] = tr.status || 'On Time';
    }

    res.json({
      mongoConnected: isMongoConnected(),
      trains: assignedTrains,
      stationTrains,
      networkTrains: allTrains,
      bookings: scopedBookings,
      refundRequests,
      shiftNotes,
      serviceAlerts: serviceAlerts.filter((a) => a.status === 'active'),
      journeyStatuses: statuses,
      assignedStation: assignedStation || '',
      dateWindow: getValidDateBounds(),
    });
  } catch (err) {
    console.error('Staff manifest error:', err);
    res.status(500).json({ error: 'Unable to load staff manifest.' });
  }
});

app.get('/api/staff/lookup', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ bookings: [] });
      return;
    }
    const bookings = await searchBookingsMultiField(q);
    res.json({ bookings });
  } catch (err) {
    console.error('Staff lookup error:', err);
    res.status(500).json({ error: 'Unable to search passenger tickets.' });
  }
});

app.post('/api/staff/verify', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const pnr = String(req.body?.pnr || '').trim().toUpperCase();
    if (!pnr) {
      res.status(400).json({ error: 'Enter a valid PNR code to verify.' });
      return;
    }
    const booking = await findBookingByPnr(pnr);
    if (!booking) {
      res.status(404).json({ error: `PNR ${pnr} not found.` });
      return;
    }

    if (req.user!.role === 'staff') {
      const staffUser = await findUserById(req.user!.userId);
      const isAssignedTrain =
        booking.train.staffId === req.user!.userId || booking.staffId === req.user!.userId;
      const isAtStation = trainServesStation(booking.train, staffUser?.assignedStation);
      if (!isAssignedTrain && !isAtStation) {
        res.status(403).json({
          error: `Access denied: ${booking.train.name} is neither assigned to your operator ID nor serving ${staffUser?.assignedStation || 'your station'}.`,
        });
        return;
      }
    }

    const verified = await verifyBookingByStaff(pnr, req.user!.name);
    if (!verified.ok) {
      res.status(verified.status).json({ error: verified.error });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'VERIFIED_PNR_QR',
      `${pnr} (${verified.booking.train.name})`,
      `Marked boarded by ${req.user!.name}`
    );
    res.json({ booking: verified.booking });
  } catch (err) {
    console.error('Staff verify error:', err);
    res.status(500).json({ error: 'Unable to verify ticket.' });
  }
});

app.post('/api/staff/bookings/assisted', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const parsed = bookingPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counter booking details.' });
      return;
    }
    const data = parsed.data;
    if (data.seats.length > runtimeState.settings.maxTicketsPerBooking) {
      res.status(400).json({
        error: `Maximum ${runtimeState.settings.maxTicketsPerBooking} seats allowed per booking.`,
      });
      return;
    }

    const seatValidationError = validateSeatsAndPassengers(data.coach, data.seats, data.passengers);
    if (seatValidationError) {
      res.status(400).json({ error: seatValidationError });
      return;
    }

    const normalizedPassengers: PassengerSeatEntry[] = data.passengers.map((p) => ({
      ...p,
      phone: normalizeBdPhone(p.phone),
    }));

    const pending = await createPendingBooking({
      userId: req.user!.userId,
      trainId: data.trainId,
      fromStation: data.fromStation,
      toStation: data.toStation,
      date: data.date,
      seatClass: data.seatClass,
      coach: data.coach,
      seats: data.seats,
      passengers: normalizedPassengers,
      nidOrPassport: data.nidOrPassport,
      passengerEmail: data.passengerEmail || `${normalizedPassengers[0].phone}@counter.railway.gov.bd`,
      paymentMethod: data.paymentMethod,
    });

    if (!pending.ok) {
      res.status(pending.status).json({ error: pending.error });
      return;
    }

    const transactionId = `TXN-CTR-${Math.floor(100000 + Math.random() * 900000)}`;
    const settled = await settleBookingPayment({
      pnr: pending.booking.pnr,
      paymentMethod: data.paymentMethod,
      transactionId,
    });

    if (!settled.ok) {
      res.status(settled.status).json({ error: settled.error });
      return;
    }

    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'ASSISTED_COUNTER_BOOKING',
      `${settled.booking.pnr} (${data.seats.join(', ')})`,
      `Counter ticket issued for ${normalizedPassengers[0].name} (৳${settled.booking.totalFare})`
    );
    res.status(201).json({ booking: settled.booking, transaction: settled.transaction });
  } catch (err) {
    console.error('Staff assisted booking error:', err);
    res.status(500).json({ error: 'Unable to issue assisted counter ticket.' });
  }
});

app.post('/api/staff/journey-status', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      trainId: z.string().min(1),
      status: z.enum(['On Time', 'Boarding', 'Departed', 'Delayed', 'Arrived']),
      delayMinutes: z.number().min(0).max(720).optional(),
      platform: z.string().trim().max(30).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid journey status payload.' });
      return;
    }

    const train = await getTrainByIdOrSlug(parsed.data.trainId);
    if (!train) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }

    if (req.user!.role === 'staff') {
      const staffUser = await findUserById(req.user!.userId);
      const isAssignedTrain = train.staffId === req.user!.userId;
      const isAtStation = trainServesStation(train, staffUser?.assignedStation);
      if (!isAssignedTrain && !isAtStation) {
        res.status(403).json({
          error: `Access denied: ${train.name} is not assigned to your Staff account or station.`,
        });
        return;
      }
    }

    const updated = await updateTrainJourneyStatus(
      parsed.data.trainId,
      parsed.data.status,
      parsed.data.delayMinutes,
      parsed.data.platform
    );
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'UPDATED_JOURNEY_STATUS',
      `${train.name} → ${parsed.data.status}`,
      `Delay: ${updated?.delayMinutes ?? 0}m · ${updated?.platform || 'Platform 1'}`
    );
    res.json({ ok: true, train: updated, trainId: parsed.data.trainId, status: parsed.data.status });
  } catch (err) {
    console.error('Journey status error:', err);
    res.status(500).json({ error: 'Unable to update train status.' });
  }
});

app.post('/api/staff/refund-requests', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      pnr: z.string().trim().min(4),
      reason: z.string().trim().min(4, 'Provide a clear reason for cancellation or refund.'),
      notes: z.string().trim().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid refund request.' });
      return;
    }

    const created = await createRefundRequest({
      pnr: parsed.data.pnr,
      reason: parsed.data.reason,
      notes: parsed.data.notes,
      requestedBy: req.user!.name,
      requestedByRole: req.user!.role,
    });
    if (!created.ok) {
      res.status(created.status).json({ error: created.error });
      return;
    }

    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'SUBMITTED_REFUND_REQUEST',
      `${created.request.pnr} (৳${created.request.amount})`,
      parsed.data.reason
    );
    res.status(201).json({ refundRequest: created.request });
  } catch (err) {
    console.error('Create refund request error:', err);
    res.status(500).json({ error: 'Unable to submit refund request.' });
  }
});

app.get('/api/staff/shift-notes', requireAuth, requireRole(['staff', 'admin']), async (_req, res) => {
  try {
    const shiftNotes = await listShiftNotes();
    res.json({ shiftNotes });
  } catch (err) {
    console.error('List shift notes error:', err);
    res.status(500).json({ error: 'Unable to load shift notes.' });
  }
});

app.post('/api/staff/shift-notes', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      category: z.enum(['handover', 'incident', 'assistance']),
      note: z.string().trim().min(3, 'Enter a shift or support note.').max(600),
      relatedPnr: z.string().trim().max(30).optional(),
      relatedTrain: z.string().trim().max(80).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid shift note.' });
      return;
    }

    const staffUser = await findUserById(req.user!.userId);
    const created = await createShiftNote({
      authorId: req.user!.userId,
      authorName: req.user!.name,
      authorRole: req.user!.role,
      station: staffUser?.assignedStation,
      category: parsed.data.category,
      relatedPnr: parsed.data.relatedPnr,
      relatedTrain: parsed.data.relatedTrain,
      note: parsed.data.note,
    });
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'CREATED_SHIFT_NOTE',
      `${parsed.data.category.toUpperCase()}`,
      parsed.data.note.slice(0, 80)
    );
    res.status(201).json({ shiftNote: created });
  } catch (err) {
    console.error('Create shift note error:', err);
    res.status(500).json({ error: 'Unable to save shift note.' });
  }
});

app.patch('/api/staff/shift-notes/:id', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({ resolved: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status payload.' });
      return;
    }
    const updated = await toggleShiftNoteResolved(String(req.params.id), parsed.data.resolved);
    if (!updated) {
      res.status(404).json({ error: 'Shift note not found.' });
      return;
    }
    res.json({ shiftNote: updated });
  } catch (err) {
    console.error('Update shift note error:', err);
    res.status(500).json({ error: 'Unable to update shift note.' });
  }
});

app.delete('/api/staff/shift-notes/:id', requireAuth, requireRole(['staff', 'admin']), async (req: AuthedRequest, res) => {
  try {
    const removed = await deleteShiftNote(
      String(req.params.id),
      req.user!.userId,
      req.user!.role
    );
    if (!removed.ok) {
      res.status(403).json({ error: removed.error || 'Unable to delete shift note.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete shift note error:', err);
    res.status(500).json({ error: 'Unable to delete shift note.' });
  }
});

// ======================= ADMIN ROUTES (STRICTLY ADMIN-ONLY) =======================
app.get('/api/admin/overview', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const [trains, bookings, users, transactions, auditLogs, serviceAlerts, refundRequests] =
      await Promise.all([
        listTrains(),
        listAllBookings(),
        listAllUsers(),
        listTransactions(),
        listAuditLogs(120),
        listServiceAlerts(),
        listRefundRequests(),
      ]);

    const confirmedBookings = bookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'completed'
    );
    const totalRevenue = confirmedBookings.reduce((sum, b) => sum + b.totalFare, 0);

    const paymentBreakdown: Record<string, { count: number; revenue: number }> = {
      bkash: { count: 0, revenue: 0 },
      nagad: { count: 0, revenue: 0 },
      rocket: { count: 0, revenue: 0 },
      card: { count: 0, revenue: 0 },
      netbanking: { count: 0, revenue: 0 },
    };

    const classBreakdown: Record<string, { count: number; seats: number; revenue: number }> = {
      AC_B: { count: 0, seats: 0, revenue: 0 },
      AC_S: { count: 0, seats: 0, revenue: 0 },
      SNIGDHA: { count: 0, seats: 0, revenue: 0 },
      F_BERTH: { count: 0, seats: 0, revenue: 0 },
      S_CHAIR: { count: 0, seats: 0, revenue: 0 },
      SHOVON: { count: 0, seats: 0, revenue: 0 },
    };

    const routeMap = new Map<string, { count: number; revenue: number }>();

    for (const b of confirmedBookings) {
      const gwSlot = paymentBreakdown[b.paymentMethod];
      if (gwSlot) {
        gwSlot.count += 1;
        gwSlot.revenue += b.totalFare;
      }

      const clsSlot = classBreakdown[b.seatClass];
      if (clsSlot) {
        clsSlot.count += 1;
        clsSlot.seats += b.seats.length;
        clsSlot.revenue += b.totalFare;
      }

      const segFrom = (b.fromStation || b.train.from).replace(/\s*\([^)]*\)/g, '');
      const segTo = (b.toStation || b.train.to).replace(/\s*\([^)]*\)/g, '');
      const routeKey = `${segFrom} → ${segTo}`;
      const rSlot = routeMap.get(routeKey) || { count: 0, revenue: 0 };
      rSlot.count += 1;
      rSlot.revenue += b.totalFare;
      routeMap.set(routeKey, rSlot);
    }

    const routeBreakdown = Array.from(routeMap.entries())
      .map(([route, stats]) => ({ route, ...stats }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    const activeTrainsList = trains.filter((t) => t.isActive !== false);
    const totalRemainingCapacity = activeTrainsList.reduce(
      (sum, t) => sum + t.classes.reduce((cSum, c) => cSum + c.availableSeats, 0),
      0
    );
    const bookedSeatsCount = confirmedBookings.reduce((sum, b) => sum + b.seats.length, 0);
    const totalCapacityDenominator = totalRemainingCapacity + bookedSeatsCount;
    const occupancyRate =
      totalCapacityDenominator > 0
        ? Math.min(100, Math.round((bookedSeatsCount / totalCapacityDenominator) * 100))
        : 0;

    res.json({
      mongoConnected: isMongoConnected(),
      kpis: {
        totalPassengers: users.filter((u) => u.role === 'passenger').length,
        totalStaff: users.filter((u) => u.role === 'staff').length,
        totalTrains: trains.length,
        activeTrains: activeTrainsList.length,
        totalStations: runtimeState.stations.length,
        totalBookings: bookings.length,
        confirmedBookings: confirmedBookings.length,
        totalRevenue,
        occupancyRate,
        pendingRefunds: refundRequests.filter((r) => r.status === 'pending').length,
        activeAlerts: serviceAlerts.filter((a) => a.status === 'active').length,
      },
      paymentBreakdown,
      classBreakdown,
      routeBreakdown,
      trains,
      stations: runtimeState.stations,
      bookings,
      transactions,
      users: users.map(({ passwordHash: _pw, ...safe }) => safe),
      auditLogs,
      serviceAlerts,
      refundRequests,
      settings: runtimeState.settings,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// Admin Users & Staff CRUD
app.patch('/api/admin/users/:id/block', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({ isBlocked: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid block status payload.' });
      return;
    }

    const targetId = String(req.params.id);
    if (targetId === req.user!.userId) {
      res.status(400).json({ error: 'Cannot block or suspend your active administrator account.' });
      return;
    }

    const updated = await setUserBlockedStatus(targetId, parsed.data.isBlocked);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    appendAuditLog(
      req.user!.name,
      req.user!.role,
      parsed.data.isBlocked ? 'BLOCKED_USER' : 'UNBLOCKED_USER',
      `${updated.name} (${updated.email})`
    );
    res.json({ user: sanitizeUserDto(updated) });
  } catch (err) {
    console.error('Block user error:', err);
    res.status(500).json({ error: 'Unable to update user status.' });
  }
});

app.patch('/api/admin/users/:id/profile', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      assignedStation: z.string().trim().max(80).optional(),
      division: z.string().trim().max(40).optional(),
      employeeId: z.string().trim().max(40).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid staff assignment profile.' });
      return;
    }
    const updated = await updateUserAdminDetails(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'UPDATED_STAFF_STATION',
      `${updated.name} (${updated.assignedStation || 'Unassigned'})`
    );
    res.json({ user: sanitizeUserDto(updated) });
  } catch (err) {
    console.error('Update staff details error:', err);
    res.status(500).json({ error: 'Unable to update user profile.' });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const targetId = String(req.params.id);
    if (targetId === req.user!.userId) {
      res.status(400).json({ error: 'Cannot delete your currently active administrator account.' });
      return;
    }
    const removed = await deleteUserAccount(targetId);
    if (!removed.ok || !removed.deleted) {
      res.status(404).json({ error: removed.error || 'User not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'DELETED_USER_ACCOUNT',
      `${removed.deleted.name} (${removed.deleted.email})`
    );
    res.json({ ok: true, deletedId: targetId });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Unable to delete user account.' });
  }
});

// Admin Trains CRUD, Active Toggle & Operations
const trainStopSchema = z.object({
  station: z.string().trim().min(2),
  arrival: z.string().trim().min(1),
  departure: z.string().trim().min(1),
  halt: z.string().trim().min(1),
  kmFromOrigin: z.number().min(0).optional(),
});

const trainClassSchema = z.object({
  code: z.enum(['AC_B', 'AC_S', 'SNIGDHA', 'F_BERTH', 'S_CHAIR', 'SHOVON']),
  name: z.string().trim().min(2),
  fare: z.number().min(50),
  availableSeats: z.number().min(0).max(500),
});

app.post('/api/admin/trains', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      number: z.string().trim().min(2),
      name: z.string().trim().min(3),
      nameBn: z.string().trim().optional(),
      category: z.enum(['Intercity Express', 'Non-Stop Express', 'Scenic Coastal', 'Night Mail']).optional(),
      from: z.string().trim().min(2),
      to: z.string().trim().min(2),
      departureTime: z.string().trim().min(3),
      arrivalTime: z.string().trim().min(3),
      duration: z.string().trim().min(2),
      distanceKm: z.number().min(1).optional(),
      offDay: z.string().trim().optional(),
      locomotive: z.string().trim().optional(),
      coaches: z.number().min(1).max(30).optional(),
      baseFare: z.number().min(50).optional(),
      classes: z.array(trainClassSchema).optional(),
      stops: z.array(trainStopSchema).optional(),
      isActive: z.boolean().optional(),
      platform: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid train data.' });
      return;
    }
    const newTrain = await createAdminTrain(parsed.data);
    const trains = await listTrains();
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'ADDED_TRAIN',
      `#${parsed.data.number} ${parsed.data.name}`
    );
    res.status(201).json({ train: newTrain, trains });
  } catch (err) {
    console.error('Add train error:', err);
    res.status(500).json({ error: 'Unable to create train.' });
  }
});

app.put('/api/admin/trains/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      number: z.string().trim().min(2).optional(),
      name: z.string().trim().min(3).optional(),
      nameBn: z.string().trim().optional(),
      category: z.enum(['Intercity Express', 'Non-Stop Express', 'Scenic Coastal', 'Night Mail']).optional(),
      from: z.string().trim().min(2).optional(),
      to: z.string().trim().min(2).optional(),
      departureTime: z.string().trim().min(3).optional(),
      arrivalTime: z.string().trim().min(3).optional(),
      duration: z.string().trim().min(2).optional(),
      distanceKm: z.number().min(1).optional(),
      offDay: z.string().trim().optional(),
      locomotive: z.string().trim().optional(),
      coaches: z.number().min(1).max(30).optional(),
      classes: z.array(trainClassSchema).optional(),
      stops: z.array(trainStopSchema).optional(),
      isActive: z.boolean().optional(),
      platform: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid train update.' });
      return;
    }
    const updated = await updateAdminTrain(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'UPDATED_TRAIN_SCHEDULE',
      `#${updated.number} ${updated.name}`,
      'Updated timetable, stoppages, or fare classes'
    );
    res.json({ train: updated });
  } catch (err) {
    console.error('Update train error:', err);
    res.status(500).json({ error: 'Unable to update train.' });
  }
});

app.patch('/api/admin/trains/:id/active', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({ isActive: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid active toggle payload.' });
      return;
    }
    const updated = await setTrainActiveStatus(String(req.params.id), parsed.data.isActive);
    if (!updated) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      parsed.data.isActive ? 'ACTIVATED_TRAIN' : 'DEACTIVATED_TRAIN',
      `#${updated.number} ${updated.name}`
    );
    res.json({ train: updated });
  } catch (err) {
    console.error('Toggle train active error:', err);
    res.status(500).json({ error: 'Unable to toggle train active status.' });
  }
});

app.patch('/api/admin/trains/:id/operations', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      status: z.enum(['On Time', 'Boarding', 'Departed', 'Delayed', 'Arrived']),
      delayMinutes: z.number().min(0).max(720).optional(),
      platform: z.string().trim().max(30).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid operations update payload.' });
      return;
    }
    const updated = await updateTrainJourneyStatus(
      String(req.params.id),
      parsed.data.status,
      parsed.data.delayMinutes,
      parsed.data.platform
    );
    if (!updated) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'ADMIN_OPERATIONS_UPDATE',
      `#${updated.number} ${updated.name} → ${updated.status}`,
      `Delay: ${updated.delayMinutes ?? 0}m · ${updated.platform}`
    );
    res.json({ train: updated });
  } catch (err) {
    console.error('Admin train operations error:', err);
    res.status(500).json({ error: 'Unable to update train operations.' });
  }
});

app.delete('/api/admin/trains/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const removed = await deleteAdminTrain(String(req.params.id));
    if (!removed.ok || !removed.deleted) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'DELETED_TRAIN',
      `#${removed.deleted.number} ${removed.deleted.name}`
    );
    res.json({ ok: true, deletedId: removed.deleted.id });
  } catch (err) {
    console.error('Delete train error:', err);
    res.status(500).json({ error: 'Unable to delete train.' });
  }
});

app.patch('/api/admin/trains/:id/assign-staff', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({ staffId: z.string().nullable() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid staff assignment payload.' });
      return;
    }
    const updated = await assignTrainToStaff(String(req.params.id), parsed.data.staffId);
    if (!updated) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'ASSIGNED_TRAIN_STAFF',
      `${updated.name} → ${parsed.data.staffId || 'Unassigned'}`
    );
    res.json({ train: updated });
  } catch (err) {
    console.error('Assign train staff error:', err);
    res.status(500).json({ error: 'Unable to assign staff to train.' });
  }
});

// Admin Stations CRUD
app.post('/api/admin/stations', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Station name is too short.' });
      return;
    }
    const stations = await addStationPersisted(name);
    appendAuditLog(req.user!.name, req.user!.role, 'ADDED_STATION', name);
    res.json({ stations });
  } catch (err) {
    console.error('Add station error:', err);
    res.status(500).json({ error: 'Unable to save station.' });
  }
});

app.delete('/api/admin/stations/:name', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const name = decodeURIComponent(String(req.params.name || '')).trim();
    if (!name) {
      res.status(400).json({ error: 'Station name is required.' });
      return;
    }
    const stations = await deleteStationPersisted(name);
    appendAuditLog(req.user!.name, req.user!.role, 'DELETED_STATION', name);
    res.json({ stations });
  } catch (err) {
    console.error('Delete station error:', err);
    res.status(500).json({ error: 'Unable to remove station.' });
  }
});

// Admin Bookings, Refunds & Delete
app.get('/api/admin/bookings', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const bookings = await listAllBookings();
    res.json({ bookings });
  } catch (err) {
    console.error('List admin bookings error:', err);
    res.status(500).json({ error: 'Unable to load bookings.' });
  }
});

app.post('/api/admin/bookings/:pnr/refund', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const pnr = String(req.params.pnr || '').trim().toUpperCase();
    const result = await cancelBookingAndRefund(pnr, runtimeState.settings.refundPercentage);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'ADMIN_REFUNDED_BOOKING',
      `${pnr} (৳${result.booking.refundAmount || 0})`
    );
    res.json({ booking: result.booking });
  } catch (err) {
    console.error('Admin refund booking error:', err);
    res.status(500).json({ error: 'Unable to refund booking.' });
  }
});

app.delete('/api/admin/bookings/:pnr', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const pnr = String(req.params.pnr || '').trim().toUpperCase();
    const removed = await deleteBookingPersisted(pnr);
    if (!removed.ok || !removed.deleted) {
      res.status(404).json({ error: removed.error || 'Booking not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'DELETED_BOOKING',
      `${pnr} (${removed.deleted.passengerName})`
    );
    res.json({ ok: true, deletedPnr: pnr });
  } catch (err) {
    console.error('Admin delete booking error:', err);
    res.status(500).json({ error: 'Unable to delete booking.' });
  }
});

// Admin Refund Requests Resolution
app.get('/api/admin/refund-requests', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const refundRequests = await listRefundRequests();
    res.json({ refundRequests });
  } catch (err) {
    console.error('List refund requests error:', err);
    res.status(500).json({ error: 'Unable to load refund requests.' });
  }
});

app.patch('/api/admin/refund-requests/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      status: z.enum(['pending', 'approved', 'rejected', 'refunded']),
      notes: z.string().trim().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid refund resolution payload.' });
      return;
    }
    const resolved = await resolveRefundRequest(String(req.params.id), {
      status: parsed.data.status,
      reviewedBy: req.user!.name,
      notes: parsed.data.notes,
      refundPercentage: runtimeState.settings.refundPercentage,
    });
    if (!resolved.ok) {
      res.status(resolved.status).json({ error: resolved.error });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      `REFUND_REQUEST_${resolved.request.status.toUpperCase()}`,
      `${resolved.request.pnr} (৳${resolved.request.amount})`
    );
    res.json({ refundRequest: resolved.request, booking: resolved.booking });
  } catch (err) {
    console.error('Resolve refund request error:', err);
    res.status(500).json({ error: 'Unable to process refund request.' });
  }
});

app.delete('/api/admin/refund-requests/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const ok = await deleteRefundRequest(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Refund request not found.' });
      return;
    }
    appendAuditLog(req.user!.name, req.user!.role, 'DELETED_REFUND_REQUEST', String(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete refund request error:', err);
    res.status(500).json({ error: 'Unable to delete refund request.' });
  }
});

// Admin Service Alerts CRUD
app.get('/api/admin/alerts', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const serviceAlerts = await listServiceAlerts();
    res.json({ serviceAlerts });
  } catch (err) {
    console.error('List service alerts error:', err);
    res.status(500).json({ error: 'Unable to load service alerts.' });
  }
});

app.post('/api/admin/alerts', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3, 'Alert title is required.').max(120),
      message: z.string().trim().min(5, 'Alert message is required.').max(500),
      severity: z.enum(['info', 'warning', 'critical']).default('warning'),
      trainSlug: z.string().trim().optional(),
      trainNumber: z.string().trim().optional(),
      station: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid alert payload.' });
      return;
    }
    const alert = await createServiceAlert({
      title: parsed.data.title,
      message: parsed.data.message,
      severity: parsed.data.severity,
      trainSlug: parsed.data.trainSlug,
      trainNumber: parsed.data.trainNumber,
      station: parsed.data.station,
      createdBy: req.user!.name,
    });
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'PUBLISHED_SERVICE_ALERT',
      alert.title,
      `Severity: ${alert.severity}`
    );
    res.status(201).json({ alert });
  } catch (err) {
    console.error('Create service alert error:', err);
    res.status(500).json({ error: 'Unable to publish service alert.' });
  }
});

app.patch('/api/admin/alerts/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3).max(120).optional(),
      message: z.string().trim().min(5).max(500).optional(),
      severity: z.enum(['info', 'warning', 'critical']).optional(),
      status: z.enum(['active', 'resolved']).optional(),
      trainSlug: z.string().trim().optional(),
      trainNumber: z.string().trim().optional(),
      station: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid alert update payload.' });
      return;
    }
    const updated = await updateServiceAlert(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Service alert not found.' });
      return;
    }
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      updated.status === 'resolved' ? 'RESOLVED_SERVICE_ALERT' : 'UPDATED_SERVICE_ALERT',
      updated.title
    );
    res.json({ alert: updated });
  } catch (err) {
    console.error('Update service alert error:', err);
    res.status(500).json({ error: 'Unable to update service alert.' });
  }
});

app.delete('/api/admin/alerts/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const ok = await deleteServiceAlert(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Service alert not found.' });
      return;
    }
    appendAuditLog(req.user!.name, req.user!.role, 'DELETED_SERVICE_ALERT', String(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete service alert error:', err);
    res.status(500).json({ error: 'Unable to delete service alert.' });
  }
});

app.get('/api/admin/audit-logs', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const auditLogs = await listAuditLogs(150);
    res.json({ auditLogs });
  } catch (err) {
    console.error('Audit logs error:', err);
    res.status(500).json({ error: 'Unable to load audit logs.' });
  }
});

app.patch('/api/admin/settings', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res) => {
  try {
    const schema = z.object({
      maxTicketsPerBooking: z.number().min(1).max(8),
      advanceBookingDays: z.number().min(1).max(15),
      seatHoldMinutes: z.number().min(3).max(30),
      refundPercentage: z.number().min(10).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings bounds.' });
      return;
    }
    const settings = await updateSystemSettingsPersisted(parsed.data);
    appendAuditLog(
      req.user!.name,
      req.user!.role,
      'UPDATED_SYSTEM_SETTINGS',
      `Max ${parsed.data.maxTicketsPerBooking} seats · ${parsed.data.advanceBookingDays}d window`
    );
    res.json({ settings });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Unable to update settings.' });
  }
});

// ======================= SERVER ENTRYPOINT (API & VERCEL) =======================
export { app };
export default app;

app.get('/', async (req, res) => {
  await ensureServerReady();
  if (typeof req.query.error === 'string') {
    const primaryClient = getAllowedClientOrigins()[0];
    if (primaryClient) {
      res.redirect(302, `${primaryClient}/login?oauth_error=${encodeURIComponent(req.query.error)}`);
      return;
    }
  }
  const connected = isMongoConnected();
  res.json({
    ok: true,
    service: 'Bangladesh Railway Backend API Server',
    health: '/api/health',
    mongoConnected: connected,
    ...(connected ? {} : { mongoError: getMongoError() }),
    docs: 'Set VITE_API_BASE_URL on Railway-Client- to connect to this server.',
  });
});

async function startServer() {
  await ensureServerReady();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Bangladesh Railway API Server listening on http://0.0.0.0:${port}`);
  });
}

if (process.env.VERCEL !== '1') {
  startServer();
}
