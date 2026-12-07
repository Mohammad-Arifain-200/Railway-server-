import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  computeSegmentFare,
  STATIONS as INITIAL_STATIONS,
  TRAINS as INITIAL_TRAINS,
  resolveTrainSegment,
} from '../src/data/railwayData.ts';
import type {
  AppNotification,
  AuditLogEntry,
  BookingLifecycleStatus,
  ConfirmedBooking,
  CoTraveler,
  JourneyStatus,
  PassengerSeatEntry,
  PaymentMethod,
  PaymentStatus,
  RefundRequest,
  RefundRequestStatus,
  SeatClassCode,
  SeatHold,
  ServiceAlert,
  ServiceAlertSeverity,
  ServiceAlertStatus,
  ShiftNote,
  ShiftNoteCategory,
  SystemSettings,
  TrainClassFare,
  TrainItem,
  TrainStop,
  TransactionRecord,
  UserRole,
} from '../src/types.ts';
import { hashPassword } from './auth.ts';
import { isMongoConnected } from './db.ts';
import {
  AuditLogModel,
  BookingModel,
  RefundRequestModel,
  ServiceAlertModel,
  ShiftNoteModel,
  SystemConfigModel,
  TrainModel,
  TransactionModel,
  UserModel,
  type AuditLogDoc,
  type BookingDoc,
  type RefundRequestDoc,
  type ServiceAlertDoc,
  type ShiftNoteDoc,
  type TrainDoc,
  type TransactionDoc,
  type UserDoc,
} from './models.ts';

export interface ServerUserRecord {
  id: string;
  name: string;
  email: string;
  image?: string;
  phone?: string;
  division?: string;
  employeeId?: string;
  assignedStation?: string;
  passwordHash?: string;
  provider: 'email' | 'phone' | 'google';
  role: UserRole;
  isBlocked: boolean;
  coTravelers: CoTraveler[];
  createdAt: string;
  lastLoginAt: string;
}

export interface ResetCodeRecord {
  code: string;
  identifier: string;
  expiresAt: number;
}

export const DEFAULT_STAFF_USER_ID = 'usr-staff-01';
export const DEFAULT_ADMIN_USER_ID = 'usr-admin-01';
const ASSIGNED_STAFF_SLUGS = new Set(['sonar-bangla', 'mohanagar-provati', 'suborno-express']);

export function getAdminCredentialsConfig(): { email: string; passcode: string } {
  return {
    email: process.env.ADMIN_EMAIL?.trim().toLowerCase() || 'admin@railway.gov.bd',
    passcode: process.env.ADMIN_PASSCODE?.trim() || 'Admin@Railway2026',
  };
}

export function getStaffCredentialsConfig(): { email: string; passcode: string } {
  return {
    email: process.env.STAFF_EMAIL?.trim().toLowerCase() || 'staff@railway.gov.bd',
    passcode: process.env.STAFF_PASSCODE?.trim() || 'Staff@Railway2026',
  };
}

// Ephemeral runtime operational structures (not extra DB collections)
export const runtimeState = {
  stations: [...INITIAL_STATIONS],
  holds: [] as SeatHold[],
  notifications: new Map<string, AppNotification[]>(),
  auditLogs: [] as AuditLogEntry[],
  resetCodes: new Map<string, ResetCodeRecord>(),
  newsletterSubscribers: [] as Array<{ email: string; subscribedAt: string }>,
  supportInquiries: [] as Array<{ id: string; name: string; email: string; message: string; createdAt: string }>,
  claimedPortalPasscodes: {
    adminHash: null as string | null,
    staffHash: null as string | null,
  },
  settings: {
    maxTicketsPerBooking: 5,
    advanceBookingDays: 7,
    seatHoldMinutes: 10,
    refundPercentage: 85,
  } as SystemSettings,
};

// In-memory repository when MONGODB_URI is not configured
const memoryDb = {
  users: [] as ServerUserRecord[],
  trains: [] as TrainItem[],
  bookings: [] as ConfirmedBooking[],
  transactions: [] as TransactionRecord[],
  serviceAlerts: [] as ServiceAlert[],
  refundRequests: [] as RefundRequest[],
  shiftNotes: [] as ShiftNote[],
};

// Per-(trainId, journeyDate, coach) mutex queue preventing booking race conditions
const lockQueues = new Map<string, Promise<void>>();

export async function withCoachLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = lockQueues.get(key) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  lockQueues.set(key, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (lockQueues.get(key) === chained) {
      lockQueues.delete(key);
    }
  }
}

export function getValidDateBounds(): { minDate: string; maxDate: string } {
  const today = new Date();
  const max = new Date(today);
  max.setDate(today.getDate() + runtimeState.settings.advanceBookingDays);
  const toYmd = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };
  return { minDate: toYmd(today), maxDate: toYmd(max) };
}

export function pushNotification(
  userId: string,
  notification: Omit<AppNotification, 'id' | 'createdAt' | 'read'>
) {
  const list = runtimeState.notifications.get(userId) || [];
  list.unshift({
    ...notification,
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    read: false,
  });
  runtimeState.notifications.set(userId, list.slice(0, 25));
}

export function appendAuditLog(
  actorName: string,
  actorRole: UserRole,
  action: string,
  target: string,
  summary?: string
) {
  const entry: AuditLogEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorName,
    actorRole,
    action,
    target,
    summary,
    timestamp: new Date().toISOString(),
  };
  runtimeState.auditLogs.unshift(entry);
  if (runtimeState.auditLogs.length > 150) {
    runtimeState.auditLogs.length = 150;
  }
  if (isMongoConnected()) {
    void AuditLogModel.create({
      actorName,
      actorRole,
      action,
      target,
      summary,
      createdAt: new Date(),
    }).catch((err) => {
      console.error('Failed to persist audit log:', err);
    });
  }
}

function auditDocToDto(doc: AuditLogDoc): AuditLogEntry {
  return {
    id: doc._id.toString(),
    actorName: doc.actorName,
    actorRole: doc.actorRole,
    action: doc.action,
    target: doc.target,
    summary: doc.summary,
    timestamp: doc.createdAt.toISOString(),
  };
}

export async function listAuditLogs(limit = 120): Promise<AuditLogEntry[]> {
  if (isMongoConnected()) {
    const docs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(limit);
    if (docs.length > 0) {
      return docs.map(auditDocToDto);
    }
  }
  return runtimeState.auditLogs.slice(0, limit);
}

export function claimPortalPasscode(role: 'admin' | 'staff', passcode: string) {
  const { hash } = hashPassword(passcode);
  if (role === 'admin') {
    runtimeState.claimedPortalPasscodes.adminHash = hash;
  } else {
    runtimeState.claimedPortalPasscodes.staffHash = hash;
  }
}

export function purgeExpiredHolds() {
  const now = Date.now();
  runtimeState.holds = runtimeState.holds.filter((h) => h.expiresAt > now);
}

function mapLifecycleToBookingStatus(
  status: BookingLifecycleStatus,
  paymentStatus: PaymentStatus
): ConfirmedBooking['bookingStatus'] {
  if (status === 'pending payment') return 'PENDING_PAYMENT';
  if (status === 'cancelled') {
    return paymentStatus === 'REFUNDED' ? 'REFUND_COMPLETED' : 'CANCELLED';
  }
  if (status === 'completed') return 'COMPLETED';
  return 'CONFIRMED';
}

function userDocToRecord(doc: UserDoc): ServerUserRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    image: doc.image,
    phone: doc.phone,
    division: doc.division,
    employeeId: doc.employeeId,
    assignedStation: doc.assignedStation,
    passwordHash: doc.passwordHash,
    provider: doc.provider,
    role: doc.role,
    isBlocked: Boolean(doc.isBlocked),
    coTravelers: (doc.coTravelers || []).map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      age: c.age,
      gender: c.gender,
    })),
    createdAt: doc.createdAt.toISOString(),
    lastLoginAt: (doc.lastLoginAt || doc.createdAt).toISOString(),
  };
}

function trainDocToItem(doc: TrainDoc): TrainItem {
  return {
    id: doc.slug,
    number: doc.trainNumber,
    name: doc.trainName,
    nameBn: doc.nameBn,
    category: doc.trainType,
    from: doc.departureStation,
    to: doc.arrivalStation,
    departureTime: doc.departureTime,
    arrivalTime: doc.arrivalTime,
    duration: doc.duration,
    distanceKm: doc.distanceKm,
    offDay: doc.offDay,
    locomotive: doc.locomotive,
    coaches: doc.coaches,
    image: doc.image,
    featuredOnHome: doc.featuredOnHome,
    amenities: [...doc.amenities],
    classes: doc.seatClasses.map((c) => ({
      code: c.code,
      name: c.name,
      fare: c.fare,
      availableSeats: c.availableSeats,
    })),
    stops: doc.stations.map((s) => ({
      station: s.station,
      arrival: s.arrival,
      departure: s.departure,
      halt: s.halt,
      kmFromOrigin: s.kmFromOrigin,
    })),
    staffId: doc.staffId ? doc.staffId.toString() : undefined,
    status: doc.status || 'On Time',
    isActive: doc.isActive !== false,
    delayMinutes: doc.delayMinutes ?? 0,
    platform: doc.platform || 'Platform 1',
  };
}

function buildArchivedTrainFallback(doc: BookingDoc): TrainItem {
  return {
    id: doc.trainId.toString(),
    number: 'ARCH',
    name: `${doc.departureStation} → ${doc.arrivalStation}`,
    nameBn: `${doc.departureStation} → ${doc.arrivalStation}`,
    category: 'Intercity Express',
    from: doc.departureStation,
    to: doc.arrivalStation,
    departureTime: '—',
    arrivalTime: '—',
    duration: '—',
    distanceKm: 0,
    offDay: 'None',
    locomotive: 'Bangladesh Railway',
    coaches: 10,
    image: INITIAL_TRAINS[0].image,
    amenities: [],
    classes: [{ code: doc.seatClass, name: doc.seatClass, fare: doc.totalPrice, availableSeats: 0 }],
    stops: [],
    status: 'On Time',
    isActive: false,
    delayMinutes: 0,
    platform: '—',
  };
}

function bookingDocToDto(doc: BookingDoc, trainItem: TrainItem): ConfirmedBooking {
  const seg = resolveTrainSegment(trainItem, doc.departureStation, doc.arrivalStation);
  return {
    id: doc._id.toString(),
    pnr: doc.pnr,
    userId: doc.passengerId.toString(),
    staffId: doc.staffId ? doc.staffId.toString() : trainItem.staffId,
    train: trainItem,
    fromStation: doc.departureStation || seg.fromStation,
    toStation: doc.arrivalStation || seg.toStation,
    departureTime: doc.departureTime || seg.departureTime,
    arrivalTime: doc.arrivalTime || seg.arrivalTime,
    date: doc.journeyDate,
    seatClass: doc.seatClass,
    coach: doc.coach,
    seats: [...doc.seatNumbers],
    passengers: doc.passengers.map((p) => ({
      seat: p.seat,
      name: p.name,
      phone: p.phone,
      age: p.age,
      gender: p.gender,
    })),
    passengerName: doc.passengerName,
    passengerPhone: doc.passengerPhone,
    passengerEmail: doc.passengerEmail,
    nidOrPassport: doc.nidOrPassport,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    transactionId: doc.transactionId,
    status: doc.status,
    bookingStatus: mapLifecycleToBookingStatus(doc.status, doc.paymentStatus),
    refundAmount: doc.refundAmount,
    totalFare: doc.totalPrice,
    qrPayload: doc.qrPayload,
    verifiedByStaff: doc.verifiedByStaff,
    verifiedAt: doc.verifiedAt,
    issuedAt: doc.issuedAt,
    createdAt: doc.createdAt.toISOString(),
  };
}

function txDocToDto(doc: TransactionDoc): TransactionRecord {
  return {
    id: doc._id.toString(),
    bookingId: doc.bookingId.toString(),
    passengerId: doc.passengerId.toString(),
    pnr: doc.pnr,
    transactionId: doc.transactionId,
    amount: doc.amount,
    currency: doc.currency,
    paymentMethod: doc.paymentMethod,
    stripeSessionId: doc.stripeSessionId,
    paymentIntentId: doc.paymentIntentId,
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
  };
}

// Seed initial academic sample data into memory & Mongo (when connected)
function initMemorySeed() {
  if (memoryDb.trains.length > 0) return;

  const todayIso = new Date().toISOString().slice(0, 10);
  const adminCfg = getAdminCredentialsConfig();
  const staffCfg = getStaffCredentialsConfig();

  const adminUser: ServerUserRecord = {
    id: DEFAULT_ADMIN_USER_ID,
    name: 'Railway Chief Admin',
    email: adminCfg.email,
    phone: '01700000001',
    division: 'Dhaka',
    passwordHash: hashPassword(adminCfg.passcode).hash,
    provider: 'email',
    role: 'admin',
    isBlocked: false,
    coTravelers: [],
    createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
    lastLoginAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  };

  const staffUser: ServerUserRecord = {
    id: DEFAULT_STAFF_USER_ID,
    name: 'Station Master Operator',
    email: staffCfg.email,
    phone: '01700000002',
    division: 'Dhaka',
    employeeId: 'BR-STF-101',
    assignedStation: 'Dhaka (Kamalapur)',
    passwordHash: hashPassword(staffCfg.passcode).hash,
    provider: 'email',
    role: 'staff',
    isBlocked: false,
    coTravelers: [],
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    lastLoginAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  };

  const sampleUserA: ServerUserRecord = {
    id: 'usr-sample-01',
    name: 'Tanvir Rahman',
    email: 'tanvir.rahman@example.bd',
    phone: '01711223344',
    division: 'Dhaka',
    provider: 'google',
    role: 'passenger',
    isBlocked: false,
    coTravelers: [
      { id: 'ct-1', name: 'Nusrat Jahan', phone: '01819334455', age: '26', gender: 'Female' },
    ],
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    lastLoginAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  };

  memoryDb.users.push(adminUser, staffUser, sampleUserA);

  memoryDb.trains = INITIAL_TRAINS.map((t, idx) => ({
    ...t,
    classes: t.classes.map((c) => ({ ...c })),
    stops: t.stops.map((s) => ({ ...s })),
    staffId: ASSIGNED_STAFF_SLUGS.has(t.id) ? DEFAULT_STAFF_USER_ID : undefined,
    status: 'On Time' as JourneyStatus,
    isActive: true,
    delayMinutes: 0,
    platform: `Platform ${(idx % 6) + 1}`,
  }));

  const sonarBangla = memoryDb.trains[0];
  const padmaExpress = memoryDb.trains[1];

  const bk1Id = 'bkg-seed-01';
  const bk2Id = 'bkg-seed-02';

  memoryDb.bookings.push(
    {
      id: bk1Id,
      pnr: 'BR-788412',
      userId: sampleUserA.id,
      staffId: sonarBangla.staffId,
      train: sonarBangla,
      fromStation: sonarBangla.from,
      toStation: sonarBangla.to,
      departureTime: sonarBangla.departureTime,
      arrivalTime: sonarBangla.arrivalTime,
      date: todayIso,
      seatClass: 'SNIGDHA',
      coach: 'KA',
      seats: ['KA-5', 'KA-6'],
      passengers: [
        { seat: 'KA-5', name: 'Tanvir Rahman', phone: '01711223344', age: '29', gender: 'Male' },
        { seat: 'KA-6', name: 'Nusrat Jahan', phone: '01819334455', age: '26', gender: 'Female' },
      ],
      passengerName: 'Tanvir Rahman',
      passengerPhone: '01711223344',
      passengerEmail: 'tanvir.rahman@example.bd',
      nidOrPassport: '1997269123456',
      paymentMethod: 'bkash',
      paymentStatus: 'SUCCESS',
      transactionId: 'TXN-BK-984210',
      status: 'confirmed',
      bookingStatus: 'CONFIRMED',
      totalFare: 855 * 2 + 40,
      qrPayload: JSON.stringify({
        pnr: 'BR-788412',
        train: '788',
        seats: ['KA-5', 'KA-6'],
        date: todayIso,
      }),
      issuedAt: '09:15 AM',
      createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    },
    {
      id: bk2Id,
      pnr: 'BR-759208',
      userId: sampleUserA.id,
      staffId: padmaExpress.staffId,
      train: padmaExpress,
      fromStation: padmaExpress.from,
      toStation: padmaExpress.to,
      departureTime: padmaExpress.departureTime,
      arrivalTime: padmaExpress.arrivalTime,
      date: todayIso,
      seatClass: 'AC_S',
      coach: 'KHA',
      seats: ['KHA-12'],
      passengers: [
        { seat: 'KHA-12', name: 'Mahmudul Hasan', phone: '01912445566', age: '34', gender: 'Male' },
      ],
      passengerName: 'Mahmudul Hasan',
      passengerPhone: '01912445566',
      passengerEmail: 'mahmudul@example.bd',
      nidOrPassport: '1992269987654',
      paymentMethod: 'nagad',
      paymentStatus: 'SUCCESS',
      transactionId: 'TXN-NG-442190',
      status: 'confirmed',
      bookingStatus: 'CONFIRMED',
      totalFare: 1055,
      qrPayload: JSON.stringify({
        pnr: 'BR-759208',
        train: '759',
        seats: ['KHA-12'],
        date: todayIso,
      }),
      issuedAt: '10:40 AM',
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    }
  );

  memoryDb.transactions.push(
    {
      id: 'txn-seed-01',
      bookingId: bk1Id,
      passengerId: sampleUserA.id,
      pnr: 'BR-788412',
      transactionId: 'TXN-BK-984210',
      amount: 1750,
      currency: 'BDT',
      paymentMethod: 'bkash',
      status: 'SUCCESS',
      createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    },
    {
      id: 'txn-seed-02',
      bookingId: bk2Id,
      passengerId: sampleUserA.id,
      pnr: 'BR-759208',
      transactionId: 'TXN-NG-442190',
      amount: 1055,
      currency: 'BDT',
      paymentMethod: 'nagad',
      status: 'SUCCESS',
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    }
  );

  memoryDb.serviceAlerts.push({
    id: 'alt-seed-01',
    title: 'Bhairab Bridge Speed Advisory',
    message: 'Scheduled track inspection between Ashuganj and Bhairab Bazar. Expect up to 10 min caution passing.',
    severity: 'warning',
    trainSlug: 'sonar-bangla',
    trainNumber: '788',
    station: 'Bhairab Bazar',
    status: 'active',
    createdBy: 'Railway Chief Admin',
    createdAt: new Date(Date.now() - 3600000 * 1.5).toISOString(),
  });

  memoryDb.shiftNotes.push({
    id: 'note-seed-01',
    authorId: DEFAULT_STAFF_USER_ID,
    authorName: 'Station Master Operator',
    authorRole: 'staff',
    station: 'Dhaka (Kamalapur)',
    category: 'handover',
    relatedTrain: 'Sonar Bangla Express (#788)',
    note: 'Platform 1 passenger guidance signage verified. Coach KA accessibility ramp positioned.',
    resolved: false,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  });

  appendAuditLog(
    'System Seed',
    'admin',
    'INITIALIZED_TIMETABLE',
    `${memoryDb.trains.length} Expresses · ${runtimeState.stations.length} Stations`,
    'Initialized railway fleet, stations, sample bookings, and operations alerts.'
  );
}

initMemorySeed();

export async function initializeDatabaseSeed(): Promise<void> {
  if (!isMongoConnected()) return;

  const adminCfg = getAdminCredentialsConfig();
  const staffCfg = getStaffCredentialsConfig();

  // 1. Seed admin, staff & sample passenger into MongoDB users collection
  let adminDoc = await UserModel.findOne({ email: adminCfg.email });
  if (!adminDoc) {
    adminDoc = await UserModel.create({
      name: 'Railway Chief Admin',
      email: adminCfg.email,
      phone: '01700000001',
      division: 'Dhaka',
      passwordHash: hashPassword(adminCfg.passcode).hash,
      provider: 'email',
      role: 'admin',
      isBlocked: false,
      coTravelers: [],
    });
  } else if (!adminDoc.passwordHash || process.env.ADMIN_PASSCODE?.trim()) {
    adminDoc.passwordHash = hashPassword(adminCfg.passcode).hash;
    adminDoc.role = 'admin';
    await adminDoc.save();
  }

  let staffDoc = await UserModel.findOne({ email: staffCfg.email });
  if (!staffDoc) {
    staffDoc = await UserModel.create({
      name: 'Station Master Operator',
      email: staffCfg.email,
      phone: '01700000002',
      division: 'Dhaka',
      employeeId: 'BR-STF-101',
      assignedStation: 'Dhaka (Kamalapur)',
      passwordHash: hashPassword(staffCfg.passcode).hash,
      provider: 'email',
      role: 'staff',
      isBlocked: false,
      coTravelers: [],
    });
  } else {
    let changed = false;
    if (!staffDoc.passwordHash || process.env.STAFF_PASSCODE?.trim()) {
      staffDoc.passwordHash = hashPassword(staffCfg.passcode).hash;
      staffDoc.role = 'staff';
      changed = true;
    }
    if (!staffDoc.employeeId) {
      staffDoc.employeeId = 'BR-STF-101';
      changed = true;
    }
    if (!staffDoc.assignedStation) {
      staffDoc.assignedStation = 'Dhaka (Kamalapur)';
      changed = true;
    }
    if (changed) await staffDoc.save();
  }

  let samplePassenger = await UserModel.findOne({ email: 'tanvir.rahman@example.bd' });
  if (!samplePassenger) {
    samplePassenger = await UserModel.create({
      name: 'Tanvir Rahman',
      email: 'tanvir.rahman@example.bd',
      phone: '01711223344',
      division: 'Dhaka',
      provider: 'google',
      role: 'passenger',
      isBlocked: false,
      coTravelers: [
        { id: 'ct-1', name: 'Nusrat Jahan', phone: '01819334455', age: '26', gender: 'Female' },
      ],
    });
  }

  // 2. Seed trains into MongoDB trains collection if empty
  const existingTrainCount = await TrainModel.countDocuments();
  if (existingTrainCount === 0) {
    for (let idx = 0; idx < INITIAL_TRAINS.length; idx++) {
      const tr = INITIAL_TRAINS[idx];
      const totalSeats = tr.classes.reduce((acc, c) => acc + c.availableSeats, 0);
      await TrainModel.create({
        slug: tr.id,
        trainName: tr.name,
        nameBn: tr.nameBn,
        trainNumber: tr.number,
        trainType: tr.category,
        departureStation: tr.from,
        arrivalStation: tr.to,
        stations: tr.stops,
        departureTime: tr.departureTime,
        arrivalTime: tr.arrivalTime,
        duration: tr.duration,
        distanceKm: tr.distanceKm,
        offDay: tr.offDay,
        locomotive: tr.locomotive,
        coaches: tr.coaches,
        image: tr.image,
        featuredOnHome: tr.featuredOnHome,
        amenities: tr.amenities,
        seatClasses: tr.classes,
        totalSeats,
        status: 'On Time',
        isActive: true,
        delayMinutes: 0,
        platform: `Platform ${(idx % 6) + 1}`,
        ...(ASSIGNED_STAFF_SLUGS.has(tr.id) ? { staffId: staffDoc._id } : {}),
      });
    }
  }

  // 3. Seed sample booking + transaction into MongoDB if empty
  const existingBookingCount = await BookingModel.countDocuments();
  if (existingBookingCount === 0) {
    const sonarDoc = await TrainModel.findOne({ slug: 'sonar-bangla' });
    if (sonarDoc) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const bkg = await BookingModel.create({
        pnr: 'BR-788412',
        trainId: sonarDoc._id,
        passengerId: samplePassenger._id,
        staffId: staffDoc._id,
        journeyDate: todayIso,
        departureStation: sonarDoc.departureStation,
        arrivalStation: sonarDoc.arrivalStation,
        departureTime: sonarDoc.departureTime,
        arrivalTime: sonarDoc.arrivalTime,
        seatNumbers: ['KA-5', 'KA-6'],
        seatClass: 'SNIGDHA',
        coach: 'KA',
        passengers: [
          { seat: 'KA-5', name: 'Tanvir Rahman', phone: '01711223344', age: '29', gender: 'Male' },
          { seat: 'KA-6', name: 'Nusrat Jahan', phone: '01819334455', age: '26', gender: 'Female' },
        ],
        passengerName: 'Tanvir Rahman',
        passengerPhone: '01711223344',
        passengerEmail: 'tanvir.rahman@example.bd',
        nidOrPassport: '1997269123456',
        paymentMethod: 'bkash',
        paymentStatus: 'SUCCESS',
        transactionId: 'TXN-BK-984210',
        totalPrice: 1750,
        status: 'confirmed',
        qrPayload: JSON.stringify({
          pnr: 'BR-788412',
          train: '788',
          seats: ['KA-5', 'KA-6'],
          date: todayIso,
        }),
        issuedAt: '09:15 AM',
      });

      await TransactionModel.create({
        bookingId: bkg._id,
        passengerId: samplePassenger._id,
        pnr: 'BR-788412',
        transactionId: 'TXN-BK-984210',
        amount: 1750,
        currency: 'BDT',
        paymentMethod: 'bkash',
        status: 'SUCCESS',
      });
    }
  }

  // 4. Load or initialize persistent SystemConfig (stations & booking rules)
  let sysDoc = await SystemConfigModel.findOne({ key: 'global' });
  if (!sysDoc) {
    sysDoc = await SystemConfigModel.create({
      key: 'global',
      stations: [...INITIAL_STATIONS],
      settings: { ...runtimeState.settings },
      updatedAt: new Date(),
    });
  } else {
    if (sysDoc.stations?.length) {
      runtimeState.stations = [...sysDoc.stations];
    }
    if (sysDoc.settings) {
      runtimeState.settings = {
        maxTicketsPerBooking: sysDoc.settings.maxTicketsPerBooking ?? 5,
        advanceBookingDays: sysDoc.settings.advanceBookingDays ?? 7,
        seatHoldMinutes: sysDoc.settings.seatHoldMinutes ?? 10,
        refundPercentage: sysDoc.settings.refundPercentage ?? 85,
      };
    }
  }

  // 5. Seed initial service alert, shift note, and audit log if empty
  const alertCount = await ServiceAlertModel.countDocuments();
  if (alertCount === 0) {
    await ServiceAlertModel.create({
      title: 'Bhairab Bridge Speed Advisory',
      message:
        'Scheduled track inspection between Ashuganj and Bhairab Bazar. Expect up to 10 min caution passing.',
      severity: 'warning',
      trainSlug: 'sonar-bangla',
      trainNumber: '788',
      station: 'Bhairab Bazar',
      status: 'active',
      createdBy: 'Railway Chief Admin',
    });
  }

  const noteCount = await ShiftNoteModel.countDocuments();
  if (noteCount === 0) {
    await ShiftNoteModel.create({
      authorId: staffDoc._id.toString(),
      authorName: staffDoc.name,
      authorRole: 'staff',
      station: staffDoc.assignedStation || 'Dhaka (Kamalapur)',
      category: 'handover',
      relatedTrain: 'Sonar Bangla Express (#788)',
      note: 'Platform 1 passenger guidance signage verified. Coach KA accessibility ramp positioned.',
      resolved: false,
    });
  }

  const auditCount = await AuditLogModel.countDocuments();
  if (auditCount === 0) {
    await AuditLogModel.create({
      actorName: 'System Seed',
      actorRole: 'admin',
      action: 'INITIALIZED_TIMETABLE',
      target: `${INITIAL_TRAINS.length} Expresses · ${runtimeState.stations.length} Stations`,
      summary: 'Initialized MongoDB collections for fleet, users, bookings, and alerts.',
    });
  }
}

export async function addStationPersisted(name: string): Promise<string[]> {
  if (!runtimeState.stations.includes(name)) {
    runtimeState.stations.push(name);
    runtimeState.stations.sort();
  }
  if (isMongoConnected()) {
    await SystemConfigModel.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          stations: runtimeState.stations,
          updatedAt: new Date(),
        },
        $setOnInsert: { settings: runtimeState.settings },
      },
      { upsert: true }
    );
  }
  return runtimeState.stations;
}

export async function deleteStationPersisted(name: string): Promise<string[]> {
  const target = name.trim().toLowerCase();
  runtimeState.stations = runtimeState.stations.filter((s) => s.toLowerCase() !== target);
  if (isMongoConnected()) {
    await SystemConfigModel.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          stations: runtimeState.stations,
          updatedAt: new Date(),
        },
        $setOnInsert: { settings: runtimeState.settings },
      },
      { upsert: true }
    );
  }
  return runtimeState.stations;
}

export async function updateSystemSettingsPersisted(
  nextSettings: SystemSettings
): Promise<SystemSettings> {
  runtimeState.settings = nextSettings;
  if (isMongoConnected()) {
    await SystemConfigModel.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          settings: nextSettings,
          updatedAt: new Date(),
        },
        $setOnInsert: { stations: runtimeState.stations },
      },
      { upsert: true }
    );
  }
  return runtimeState.settings;
}

// ======================= USERS REPOSITORY =======================
export async function findUserById(id: string): Promise<ServerUserRecord | null> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await UserModel.findById(id);
    return doc ? userDocToRecord(doc) : null;
  }
  return memoryDb.users.find((u) => u.id === id) || null;
}

export async function findUserByEmailOrPhone(opts: {
  email?: string;
  phone?: string;
}): Promise<ServerUserRecord | null> {
  if (isMongoConnected()) {
    const query: Record<string, unknown>[] = [];
    if (opts.email) query.push({ email: opts.email.toLowerCase() });
    if (opts.phone) query.push({ phone: opts.phone });
    if (query.length === 0) return null;
    const doc = await UserModel.findOne({ $or: query });
    return doc ? userDocToRecord(doc) : null;
  }
  return (
    memoryDb.users.find(
      (u) =>
        (opts.email && u.email.toLowerCase() === opts.email.toLowerCase()) ||
        (opts.phone && u.phone === opts.phone)
    ) || null
  );
}

export async function createUser(data: {
  name: string;
  email: string;
  image?: string;
  phone?: string;
  division?: string;
  employeeId?: string;
  assignedStation?: string;
  passwordHash?: string;
  provider: 'email' | 'phone' | 'google';
  role: UserRole;
}): Promise<ServerUserRecord> {
  if (isMongoConnected()) {
    const doc = await UserModel.create({
      name: data.name,
      email: data.email.toLowerCase(),
      image: data.image,
      phone: data.phone,
      division: data.division,
      employeeId: data.employeeId,
      assignedStation: data.assignedStation,
      passwordHash: data.passwordHash,
      provider: data.provider,
      role: data.role,
      isBlocked: false,
      coTravelers: [],
      createdAt: new Date(),
      lastLoginAt: new Date(),
    });
    return userDocToRecord(doc);
  }
  const user: ServerUserRecord = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name: data.name,
    email: data.email.toLowerCase(),
    image: data.image,
    phone: data.phone,
    division: data.division,
    employeeId: data.employeeId,
    assignedStation: data.assignedStation,
    passwordHash: data.passwordHash,
    provider: data.provider,
    role: data.role,
    isBlocked: false,
    coTravelers: [],
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  };
  memoryDb.users.push(user);
  return user;
}

export async function upsertStaffOrAdminPortalUser(opts: {
  email: string;
  defaultName: string;
  customName?: string;
  role: 'admin' | 'staff';
}): Promise<ServerUserRecord> {
  if (isMongoConnected()) {
    let doc = await UserModel.findOne({ email: opts.email.toLowerCase() });
    if (!doc) {
      doc = await UserModel.create({
        name: opts.customName || opts.defaultName,
        email: opts.email.toLowerCase(),
        provider: 'email',
        role: opts.role,
        isBlocked: false,
        coTravelers: [],
      });
    } else {
      doc.lastLoginAt = new Date();
      if (opts.customName) doc.name = opts.customName;
      await doc.save();
    }
    return userDocToRecord(doc);
  }

  let user = memoryDb.users.find((u) => u.email.toLowerCase() === opts.email.toLowerCase());
  if (!user) {
    user = {
      id: opts.role === 'staff' ? DEFAULT_STAFF_USER_ID : 'usr-admin-01',
      name: opts.customName || opts.defaultName,
      email: opts.email.toLowerCase(),
      provider: 'email',
      role: opts.role,
      isBlocked: false,
      coTravelers: [],
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    memoryDb.users.push(user);
  } else {
    user.lastLoginAt = new Date().toISOString();
    if (opts.customName) user.name = opts.customName;
  }
  return user;
}

export async function syncBetterAuthUser(baUser: {
  name?: string | null;
  email: string;
  image?: string | null;
}): Promise<ServerUserRecord> {
  const existing = await findUserByEmailOrPhone({ email: baUser.email });
  if (existing) {
    if (isMongoConnected()) {
      await UserModel.updateOne(
        { _id: existing.id },
        {
          lastLoginAt: new Date(),
          ...(baUser.image && !existing.image ? { image: baUser.image } : {}),
        }
      );
    } else {
      existing.lastLoginAt = new Date().toISOString();
      if (baUser.image && !existing.image) existing.image = baUser.image;
    }
    return { ...existing, image: existing.image || baUser.image || undefined };
  }

  return createUser({
    name: baUser.name?.trim() || baUser.email.split('@')[0],
    email: baUser.email.toLowerCase(),
    image: baUser.image || undefined,
    provider: 'google',
    role: 'passenger',
  });
}

export async function touchUserLogin(userId: string): Promise<void> {
  if (isMongoConnected()) {
    await UserModel.updateOne({ _id: userId }, { lastLoginAt: new Date() });
    return;
  }
  const u = memoryDb.users.find((row) => row.id === userId);
  if (u) u.lastLoginAt = new Date().toISOString();
}

export async function updateUserPasswordHash(userId: string, hash: string): Promise<void> {
  if (isMongoConnected()) {
    await UserModel.updateOne({ _id: userId }, { passwordHash: hash });
    return;
  }
  const u = memoryDb.users.find((row) => row.id === userId);
  if (u) u.passwordHash = hash;
}

export async function updateUserProfile(
  userId: string,
  updates: { name?: string; phone?: string; division?: string }
): Promise<ServerUserRecord | null> {
  const safeSet: { name?: string; phone?: string; division?: string } = {};
  if (typeof updates.name === 'string' && updates.name.trim().length >= 2) {
    safeSet.name = updates.name.trim();
  }
  if (typeof updates.phone === 'string') {
    safeSet.phone = updates.phone.trim() || undefined;
  }
  if (typeof updates.division === 'string') {
    safeSet.division = updates.division.trim() || undefined;
  }

  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const doc = await UserModel.findByIdAndUpdate(
      userId,
      { $set: safeSet },
      { new: true }
    );
    return doc ? userDocToRecord(doc) : null;
  }

  const u = memoryDb.users.find((row) => row.id === userId);
  if (!u) return null;
  if (safeSet.name) u.name = safeSet.name;
  if ('phone' in safeSet) u.phone = safeSet.phone;
  if ('division' in safeSet) u.division = safeSet.division;
  return u;
}

export async function addUserCoTraveler(userId: string, traveler: CoTraveler): Promise<CoTraveler[]> {
  if (isMongoConnected()) {
    const doc = await UserModel.findByIdAndUpdate(
      userId,
      { $push: { coTravelers: traveler } },
      { new: true }
    );
    return doc ? doc.coTravelers : [];
  }
  const u = memoryDb.users.find((row) => row.id === userId);
  if (!u) return [];
  u.coTravelers.push(traveler);
  return u.coTravelers;
}

export async function removeUserCoTraveler(userId: string, travelerId: string): Promise<CoTraveler[]> {
  if (isMongoConnected()) {
    const doc = await UserModel.findByIdAndUpdate(
      userId,
      { $pull: { coTravelers: { id: travelerId } } },
      { new: true }
    );
    return doc ? doc.coTravelers : [];
  }
  const u = memoryDb.users.find((row) => row.id === userId);
  if (!u) return [];
  u.coTravelers = u.coTravelers.filter((c) => c.id !== travelerId);
  return u.coTravelers;
}

export async function listAllUsers(): Promise<ServerUserRecord[]> {
  if (isMongoConnected()) {
    const docs = await UserModel.find().sort({ createdAt: -1 });
    return docs.map(userDocToRecord);
  }
  return [...memoryDb.users];
}

export async function setUserBlockedStatus(
  userId: string,
  isBlocked: boolean
): Promise<ServerUserRecord | null> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const doc = await UserModel.findByIdAndUpdate(userId, { isBlocked }, { new: true });
    return doc ? userDocToRecord(doc) : null;
  }
  const u = memoryDb.users.find((row) => row.id === userId);
  if (!u) return null;
  u.isBlocked = isBlocked;
  return u;
}

export async function updateUserAdminDetails(
  userId: string,
  updates: {
    assignedStation?: string;
    division?: string;
    employeeId?: string;
    isBlocked?: boolean;
  }
): Promise<ServerUserRecord | null> {
  const safeSet: Record<string, unknown> = {};
  if (typeof updates.assignedStation === 'string') {
    safeSet.assignedStation = updates.assignedStation.trim() || undefined;
  }
  if (typeof updates.division === 'string') {
    safeSet.division = updates.division.trim() || undefined;
  }
  if (typeof updates.employeeId === 'string') {
    safeSet.employeeId = updates.employeeId.trim() || undefined;
  }
  if (typeof updates.isBlocked === 'boolean') {
    safeSet.isBlocked = updates.isBlocked;
  }

  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const doc = await UserModel.findByIdAndUpdate(userId, { $set: safeSet }, { new: true });
    return doc ? userDocToRecord(doc) : null;
  }
  const u = memoryDb.users.find((row) => row.id === userId);
  if (!u) return null;
  if ('assignedStation' in safeSet) u.assignedStation = safeSet.assignedStation as string | undefined;
  if ('division' in safeSet) u.division = safeSet.division as string | undefined;
  if ('employeeId' in safeSet) u.employeeId = safeSet.employeeId as string | undefined;
  if ('isBlocked' in safeSet) u.isBlocked = Boolean(safeSet.isBlocked);
  return u;
}

export async function deleteUserAccount(
  userId: string
): Promise<{ ok: boolean; deleted?: ServerUserRecord; error?: string }> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return { ok: false, error: 'Invalid user identifier.' };
    }
    const doc = await UserModel.findByIdAndDelete(userId);
    if (!doc) return { ok: false, error: 'User not found.' };
    await TrainModel.updateMany({ staffId: doc._id }, { $unset: { staffId: 1 } });
    return { ok: true, deleted: userDocToRecord(doc) };
  }
  const idx = memoryDb.users.findIndex((u) => u.id === userId);
  if (idx === -1) return { ok: false, error: 'User not found.' };
  const [deleted] = memoryDb.users.splice(idx, 1);
  for (const t of memoryDb.trains) {
    if (t.staffId === userId) t.staffId = undefined;
  }
  return { ok: true, deleted };
}

// ======================= TRAINS REPOSITORY =======================
export async function listTrains(options?: { activeOnly?: boolean }): Promise<TrainItem[]> {
  let trains: TrainItem[];
  if (isMongoConnected()) {
    const docs = await TrainModel.find();
    trains = docs.map(trainDocToItem);
  } else {
    trains = memoryDb.trains;
  }
  if (options?.activeOnly) {
    return trains.filter((t) => t.isActive !== false);
  }
  return trains;
}

export async function getTrainByIdOrSlug(idOrSlug: string): Promise<TrainItem | null> {
  if (isMongoConnected()) {
    let doc: TrainDoc | null = null;
    if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
      doc = await TrainModel.findById(idOrSlug);
    }
    if (!doc) {
      doc = await TrainModel.findOne({ slug: idOrSlug });
    }
    return doc ? trainDocToItem(doc) : null;
  }
  return memoryDb.trains.find((t) => t.id === idOrSlug) || null;
}

export async function getJourneyStatusesMap(): Promise<Record<string, JourneyStatus>> {
  const trains = await listTrains();
  const map: Record<string, JourneyStatus> = {};
  for (const t of trains) {
    map[t.id] = t.status || 'On Time';
  }
  return map;
}

export interface AdminTrainInput {
  number: string;
  name: string;
  nameBn?: string;
  category?: TrainItem['category'];
  from: string;
  to: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  distanceKm?: number;
  offDay?: string;
  locomotive?: string;
  coaches?: number;
  baseFare?: number;
  classes?: TrainClassFare[];
  stops?: TrainStop[];
  isActive?: boolean;
  platform?: string;
  delayMinutes?: number;
  status?: JourneyStatus;
}

export async function createAdminTrain(input: AdminTrainInput): Promise<TrainItem> {
  const slug = `custom-${input.number.replace(/[^a-zA-Z0-9]/g, '')}-${Date.now()}`;
  const baseFare = input.baseFare ?? 450;
  const seatClasses: TrainClassFare[] =
    input.classes && input.classes.length > 0
      ? input.classes
      : [
          { code: 'AC_B', name: 'AC Berth', fare: Math.round(baseFare * 2.1), availableSeats: 16 },
          {
            code: 'SNIGDHA',
            name: 'Snigdha (AC Chair)',
            fare: Math.round(baseFare * 1.45),
            availableSeats: 40,
          },
          { code: 'S_CHAIR', name: 'Shovon Chair', fare: baseFare, availableSeats: 80 },
        ];
  const stations: TrainStop[] =
    input.stops && input.stops.length >= 2
      ? input.stops
      : [
          {
            station: input.from,
            arrival: 'Origin',
            departure: input.departureTime,
            halt: '—',
            kmFromOrigin: 0,
          },
          {
            station: input.to,
            arrival: input.arrivalTime,
            departure: 'Destination',
            halt: '—',
            kmFromOrigin: input.distanceKm ?? 240,
          },
        ];
  const totalSeats = seatClasses.reduce((sum, c) => sum + c.availableSeats, 0);

  if (isMongoConnected()) {
    const doc = await TrainModel.create({
      slug,
      trainNumber: input.number,
      trainName: input.name,
      nameBn: input.nameBn || input.name,
      trainType: input.category || 'Intercity Express',
      departureStation: input.from,
      arrivalStation: input.to,
      departureTime: input.departureTime,
      arrivalTime: input.arrivalTime,
      duration: input.duration,
      distanceKm: input.distanceKm ?? 240,
      offDay: input.offDay || 'None',
      locomotive: input.locomotive || 'EMD 3000 Class Diesel-Electric',
      coaches: input.coaches ?? 12,
      image: INITIAL_TRAINS[0].image,
      amenities: ['Air Conditioned', 'Refreshment Pantry'],
      seatClasses,
      totalSeats,
      stations,
      status: input.status || 'On Time',
      isActive: input.isActive !== false,
      delayMinutes: input.delayMinutes ?? 0,
      platform: input.platform || 'Platform 1',
    });
    return trainDocToItem(doc);
  }

  const newTrain: TrainItem = {
    id: slug,
    number: input.number,
    name: input.name,
    nameBn: input.nameBn || input.name,
    category: input.category || 'Intercity Express',
    from: input.from,
    to: input.to,
    departureTime: input.departureTime,
    arrivalTime: input.arrivalTime,
    duration: input.duration,
    distanceKm: input.distanceKm ?? 240,
    offDay: input.offDay || 'None',
    locomotive: input.locomotive || 'EMD 3000 Class Diesel-Electric',
    coaches: input.coaches ?? 12,
    image: INITIAL_TRAINS[0].image,
    amenities: ['Air Conditioned', 'Refreshment Pantry'],
    classes: seatClasses,
    stops: stations,
    status: input.status || 'On Time',
    isActive: input.isActive !== false,
    delayMinutes: input.delayMinutes ?? 0,
    platform: input.platform || 'Platform 1',
  };
  memoryDb.trains.unshift(newTrain);
  return newTrain;
}

export async function updateAdminTrain(
  trainSlug: string,
  updates: Partial<AdminTrainInput>
): Promise<TrainItem | null> {
  if (isMongoConnected()) {
    const doc = await TrainModel.findOne({ slug: trainSlug });
    if (!doc) return null;
    if (updates.number !== undefined) doc.trainNumber = updates.number;
    if (updates.name !== undefined) doc.trainName = updates.name;
    if (updates.nameBn !== undefined) doc.nameBn = updates.nameBn;
    if (updates.category !== undefined) doc.trainType = updates.category;
    if (updates.from !== undefined) doc.departureStation = updates.from;
    if (updates.to !== undefined) doc.arrivalStation = updates.to;
    if (updates.departureTime !== undefined) doc.departureTime = updates.departureTime;
    if (updates.arrivalTime !== undefined) doc.arrivalTime = updates.arrivalTime;
    if (updates.duration !== undefined) doc.duration = updates.duration;
    if (updates.distanceKm !== undefined) doc.distanceKm = updates.distanceKm;
    if (updates.offDay !== undefined) doc.offDay = updates.offDay;
    if (updates.locomotive !== undefined) doc.locomotive = updates.locomotive;
    if (updates.coaches !== undefined) doc.coaches = updates.coaches;
    if (updates.stops !== undefined) doc.stations = updates.stops;
    if (updates.classes !== undefined) {
      doc.seatClasses = updates.classes;
      doc.totalSeats = updates.classes.reduce((sum, c) => sum + c.availableSeats, 0);
    }
    if (updates.isActive !== undefined) doc.isActive = updates.isActive;
    if (updates.platform !== undefined) doc.platform = updates.platform;
    if (updates.delayMinutes !== undefined) doc.delayMinutes = updates.delayMinutes;
    if (updates.status !== undefined) doc.status = updates.status;
    await doc.save();
    return trainDocToItem(doc);
  }

  const tr = memoryDb.trains.find((t) => t.id === trainSlug);
  if (!tr) return null;
  if (updates.number !== undefined) tr.number = updates.number;
  if (updates.name !== undefined) tr.name = updates.name;
  if (updates.nameBn !== undefined) tr.nameBn = updates.nameBn;
  if (updates.category !== undefined) tr.category = updates.category;
  if (updates.from !== undefined) tr.from = updates.from;
  if (updates.to !== undefined) tr.to = updates.to;
  if (updates.departureTime !== undefined) tr.departureTime = updates.departureTime;
  if (updates.arrivalTime !== undefined) tr.arrivalTime = updates.arrivalTime;
  if (updates.duration !== undefined) tr.duration = updates.duration;
  if (updates.distanceKm !== undefined) tr.distanceKm = updates.distanceKm;
  if (updates.offDay !== undefined) tr.offDay = updates.offDay;
  if (updates.locomotive !== undefined) tr.locomotive = updates.locomotive;
  if (updates.coaches !== undefined) tr.coaches = updates.coaches;
  if (updates.stops !== undefined) tr.stops = updates.stops.map((s) => ({ ...s }));
  if (updates.classes !== undefined) tr.classes = updates.classes.map((c) => ({ ...c }));
  if (updates.isActive !== undefined) tr.isActive = updates.isActive;
  if (updates.platform !== undefined) tr.platform = updates.platform;
  if (updates.delayMinutes !== undefined) tr.delayMinutes = updates.delayMinutes;
  if (updates.status !== undefined) tr.status = updates.status;
  return tr;
}

export async function setTrainActiveStatus(
  trainSlug: string,
  isActive: boolean
): Promise<TrainItem | null> {
  return updateAdminTrain(trainSlug, { isActive });
}

export async function deleteAdminTrain(
  trainSlug: string
): Promise<{ ok: boolean; deleted?: TrainItem }> {
  if (isMongoConnected()) {
    const doc = await TrainModel.findOneAndDelete({ slug: trainSlug });
    return doc ? { ok: true, deleted: trainDocToItem(doc) } : { ok: false };
  }
  const idx = memoryDb.trains.findIndex((t) => t.id === trainSlug);
  if (idx === -1) return { ok: false };
  const [deleted] = memoryDb.trains.splice(idx, 1);
  return { ok: true, deleted };
}

export async function assignTrainToStaff(
  trainSlug: string,
  staffId: string | null
): Promise<TrainItem | null> {
  if (isMongoConnected()) {
    const doc = await TrainModel.findOneAndUpdate(
      { slug: trainSlug },
      staffId && mongoose.Types.ObjectId.isValid(staffId)
        ? { staffId: new mongoose.Types.ObjectId(staffId) }
        : { $unset: { staffId: 1 } },
      { new: true }
    );
    return doc ? trainDocToItem(doc) : null;
  }
  const tr = memoryDb.trains.find((t) => t.id === trainSlug);
  if (!tr) return null;
  tr.staffId = staffId || undefined;
  return tr;
}

export async function updateTrainJourneyStatus(
  trainSlug: string,
  status: JourneyStatus,
  delayMinutes?: number,
  platform?: string
): Promise<TrainItem | null> {
  const nextDelay =
    typeof delayMinutes === 'number'
      ? Math.max(0, delayMinutes)
      : status === 'On Time'
      ? 0
      : undefined;

  if (isMongoConnected()) {
    const setObj: Record<string, unknown> = { status };
    if (nextDelay !== undefined) setObj.delayMinutes = nextDelay;
    if (typeof platform === 'string' && platform.trim()) setObj.platform = platform.trim();
    const doc = await TrainModel.findOneAndUpdate({ slug: trainSlug }, { $set: setObj }, { new: true });
    return doc ? trainDocToItem(doc) : null;
  }
  const tr = memoryDb.trains.find((t) => t.id === trainSlug);
  if (!tr) return null;
  tr.status = status;
  if (nextDelay !== undefined) tr.delayMinutes = nextDelay;
  if (typeof platform === 'string' && platform.trim()) tr.platform = platform.trim();
  return tr;
}

// ======================= BOOKINGS & SEAT LOCKS =======================
export async function getOccupiedSeatsForCoach(
  trainId: string,
  date: string,
  coach: string,
  excludeHoldId?: string
): Promise<string[]> {
  purgeExpiredHolds();

  let booked: string[] = [];
  if (isMongoConnected()) {
    const trainDoc = await TrainModel.findOne({ slug: trainId });
    if (trainDoc) {
      const bookingDocs = await BookingModel.find({
        trainId: trainDoc._id,
        journeyDate: date,
        coach,
        status: { $in: ['pending payment', 'confirmed', 'completed'] },
      });
      booked = bookingDocs.flatMap((b) => b.seatNumbers);
    }
  } else {
    booked = memoryDb.bookings
      .filter(
        (b) =>
          b.train.id === trainId &&
          b.date === date &&
          b.coach === coach &&
          (b.status === 'confirmed' || b.status === 'pending payment' || b.status === 'completed')
      )
      .flatMap((b) => b.seats);
  }

  const held = runtimeState.holds
    .filter(
      (h) =>
        h.trainId === trainId &&
        h.date === date &&
        h.coach === coach &&
        h.holdId !== excludeHoldId
    )
    .flatMap((h) => h.seats);

  return Array.from(new Set([...booked, ...held]));
}

export async function countUserActiveSeatsForTrainDate(
  userId: string,
  trainId: string,
  date: string
): Promise<number> {
  if (isMongoConnected()) {
    const trainDoc = await TrainModel.findOne({ slug: trainId });
    if (!trainDoc || !mongoose.Types.ObjectId.isValid(userId)) return 0;
    const docs = await BookingModel.find({
      passengerId: new mongoose.Types.ObjectId(userId),
      trainId: trainDoc._id,
      journeyDate: date,
      status: { $in: ['pending payment', 'confirmed', 'completed'] },
    });
    return docs.reduce((acc, b) => acc + b.seatNumbers.length, 0);
  }
  return memoryDb.bookings
    .filter(
      (b) =>
        b.userId === userId &&
        b.train.id === trainId &&
        b.date === date &&
        (b.status === 'confirmed' || b.status === 'pending payment' || b.status === 'completed')
    )
    .reduce((acc, b) => acc + b.seats.length, 0);
}

export async function createPendingBooking(input: {
  userId: string;
  holdId?: string;
  trainId: string;
  fromStation?: string;
  toStation?: string;
  date: string;
  seatClass: Exclude<SeatClassCode, 'All Classes'>;
  coach: string;
  seats: string[];
  passengers: PassengerSeatEntry[];
  nidOrPassport: string;
  passengerEmail: string;
  paymentMethod: PaymentMethod;
}): Promise<
  | { ok: true; booking: ConfirmedBooking }
  | { ok: false; status: number; error: string }
> {
  const lockKey = `${input.trainId}:${input.date}:${input.coach}`;
  return withCoachLock(lockKey, async () => {
    const train = await getTrainByIdOrSlug(input.trainId);
    if (!train) {
      return { ok: false, status: 404, error: 'Selected train not found.' };
    }
    const clsInfo = train.classes.find((c) => c.code === input.seatClass);
    if (!clsInfo) {
      return { ok: false, status: 400, error: 'Selected seat class is unavailable on this train.' };
    }

    const segment = resolveTrainSegment(train, input.fromStation, input.toStation);
    if ((input.fromStation || input.toStation) && !segment.isValid) {
      return {
        ok: false,
        status: 400,
        error: `Selected route (${input.fromStation || train.from} → ${input.toStation || train.to}) is not a valid directional stop sequence on ${train.name}.`,
      };
    }

    const occupied = await getOccupiedSeatsForCoach(
      input.trainId,
      input.date,
      input.coach,
      input.holdId
    );
    const conflict = input.seats.find((s) => occupied.includes(s));
    if (conflict) {
      return {
        ok: false,
        status: 409,
        error: `Seat ${conflict} is already reserved or held by another passenger.`,
      };
    }

    const maxSeats = runtimeState.settings.maxTicketsPerBooking;
    const existingSeats = await countUserActiveSeatsForTrainDate(
      input.userId,
      input.trainId,
      input.date
    );
    if (existingSeats + input.seats.length > maxSeats) {
      return {
        ok: false,
        status: 400,
        error: `Quota exceeded: max ${maxSeats} tickets permitted per passenger for a single journey.`,
      };
    }

    // Server-authoritative segment fare calculation (never trust client amount)
    const unitFare = computeSegmentFare(
      clsInfo.fare,
      train,
      segment.fromStation,
      segment.toStation
    );
    const serverTotalPrice = (unitFare + 20) * input.seats.length;
    const pnr = `BR-${Math.floor(100000 + Math.random() * 900000)}`;
    const qrPayload = JSON.stringify({
      pnr,
      trainNumber: train.number,
      from: segment.fromStation,
      to: segment.toStation,
      departureTime: segment.departureTime,
      date: input.date,
      coach: input.coach,
      seats: input.seats,
    });
    const issuedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (input.holdId) {
      runtimeState.holds = runtimeState.holds.filter((h) => h.holdId !== input.holdId);
    }

    if (isMongoConnected()) {
      const trainDoc = await TrainModel.findOne({ slug: input.trainId });
      if (!trainDoc) return { ok: false, status: 404, error: 'Train not found in database.' };
      const doc = await BookingModel.create({
        pnr,
        trainId: trainDoc._id,
        passengerId: new mongoose.Types.ObjectId(input.userId),
        ...(trainDoc.staffId ? { staffId: trainDoc.staffId } : {}),
        journeyDate: input.date,
        departureStation: segment.fromStation,
        arrivalStation: segment.toStation,
        departureTime: segment.departureTime,
        arrivalTime: segment.arrivalTime,
        seatNumbers: input.seats,
        seatClass: input.seatClass,
        coach: input.coach,
        passengers: input.passengers,
        passengerName: input.passengers[0].name,
        passengerPhone: input.passengers[0].phone,
        passengerEmail: input.passengerEmail,
        nidOrPassport: input.nidOrPassport,
        paymentMethod: input.paymentMethod,
        paymentStatus: 'INITIATED',
        transactionId: '',
        totalPrice: serverTotalPrice,
        status: 'pending payment',
        qrPayload,
        issuedAt,
      });
      return { ok: true, booking: bookingDocToDto(doc, train) };
    }

    const booking: ConfirmedBooking = {
      id: `bkg-${crypto.randomUUID().slice(0, 8)}`,
      pnr,
      userId: input.userId,
      staffId: train.staffId,
      train: { ...train },
      fromStation: segment.fromStation,
      toStation: segment.toStation,
      departureTime: segment.departureTime,
      arrivalTime: segment.arrivalTime,
      date: input.date,
      seatClass: input.seatClass,
      coach: input.coach,
      seats: [...input.seats],
      passengers: input.passengers,
      passengerName: input.passengers[0].name,
      passengerPhone: input.passengers[0].phone,
      passengerEmail: input.passengerEmail,
      nidOrPassport: input.nidOrPassport,
      paymentMethod: input.paymentMethod,
      paymentStatus: 'INITIATED',
      transactionId: '',
      status: 'pending payment',
      bookingStatus: 'PENDING_PAYMENT',
      totalFare: serverTotalPrice,
      qrPayload,
      issuedAt,
      createdAt: new Date().toISOString(),
    };
    memoryDb.bookings.unshift(booking);
    return { ok: true, booking };
  });
}

export async function findBookingByPnr(pnr: string): Promise<ConfirmedBooking | null> {
  const upper = pnr.trim().toUpperCase();
  if (isMongoConnected()) {
    const doc = await BookingModel.findOne({ pnr: upper });
    if (!doc) return null;
    const trainDoc = await TrainModel.findById(doc.trainId);
    const trainItem = trainDoc ? trainDocToItem(trainDoc) : buildArchivedTrainFallback(doc);
    return bookingDocToDto(doc, trainItem);
  }
  return memoryDb.bookings.find((b) => b.pnr.toUpperCase() === upper) || null;
}

export async function listBookingsForPassenger(userId: string): Promise<ConfirmedBooking[]> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(userId)) return [];
    const docs = await BookingModel.find({
      passengerId: new mongoose.Types.ObjectId(userId),
    }).sort({ createdAt: -1 });
    const trains = await TrainModel.find();
    const trainMap = new Map<string, TrainItem>();
    for (const td of trains) trainMap.set(td._id.toString(), trainDocToItem(td));
    return docs.map((d) => {
      const t = trainMap.get(d.trainId.toString()) || buildArchivedTrainFallback(d);
      return bookingDocToDto(d, t);
    });
  }
  return memoryDb.bookings.filter((b) => b.userId === userId);
}

export async function listAllBookings(): Promise<ConfirmedBooking[]> {
  if (isMongoConnected()) {
    const docs = await BookingModel.find().sort({ createdAt: -1 });
    const trains = await TrainModel.find();
    const trainMap = new Map<string, TrainItem>();
    for (const td of trains) trainMap.set(td._id.toString(), trainDocToItem(td));
    return docs.map((d) => {
      const t = trainMap.get(d.trainId.toString()) || buildArchivedTrainFallback(d);
      return bookingDocToDto(d, t);
    });
  }
  return [...memoryDb.bookings];
}

export async function searchBookingsMultiField(query: string): Promise<ConfirmedBooking[]> {
  const q = query.trim().toLowerCase();
  const all = await listAllBookings();
  if (!q) return all.slice(0, 40);
  const digitsOnly = q.replace(/\D/g, '');
  return all.filter((b) => {
    const phoneDigits = b.passengerPhone.replace(/\D/g, '');
    return (
      b.pnr.toLowerCase().includes(q) ||
      b.passengerName.toLowerCase().includes(q) ||
      b.passengerEmail.toLowerCase().includes(q) ||
      b.passengerPhone.toLowerCase().includes(q) ||
      (digitsOnly.length >= 4 && phoneDigits.includes(digitsOnly)) ||
      b.train.name.toLowerCase().includes(q) ||
      b.train.number.toLowerCase().includes(q)
    );
  });
}

export async function findSuccessfulTransactionByBookingId(
  bookingId: string
): Promise<TransactionRecord | null> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(bookingId)) return null;
    const doc = await TransactionModel.findOne({
      bookingId: new mongoose.Types.ObjectId(bookingId),
      status: 'SUCCESS',
    });
    return doc ? txDocToDto(doc) : null;
  }
  return (
    memoryDb.transactions.find((t) => t.bookingId === bookingId && t.status === 'SUCCESS') || null
  );
}

export async function findTransactionByStripeSessionId(
  sessionId: string
): Promise<TransactionRecord | null> {
  if (isMongoConnected()) {
    const doc = await TransactionModel.findOne({ stripeSessionId: sessionId });
    return doc ? txDocToDto(doc) : null;
  }
  return memoryDb.transactions.find((t) => t.stripeSessionId === sessionId) || null;
}

export async function recordFailedTransaction(opts: {
  booking: ConfirmedBooking;
  paymentMethod: PaymentMethod | 'stripe';
  transactionId: string;
}): Promise<void> {
  if (isMongoConnected()) {
    await TransactionModel.create({
      bookingId: new mongoose.Types.ObjectId(opts.booking.id!),
      passengerId: new mongoose.Types.ObjectId(opts.booking.userId!),
      pnr: opts.booking.pnr,
      transactionId: opts.transactionId,
      amount: opts.booking.totalFare,
      currency: 'BDT',
      paymentMethod: opts.paymentMethod,
      status: 'FAILED',
    });
    await BookingModel.updateOne(
      { pnr: opts.booking.pnr, status: 'pending payment' },
      { paymentStatus: 'FAILED', status: 'cancelled' }
    );
    return;
  }

  memoryDb.transactions.unshift({
    id: `txn-${crypto.randomUUID().slice(0, 8)}`,
    bookingId: opts.booking.id || opts.booking.pnr,
    passengerId: opts.booking.userId || '',
    pnr: opts.booking.pnr,
    transactionId: opts.transactionId,
    amount: opts.booking.totalFare,
    currency: 'BDT',
    paymentMethod: opts.paymentMethod,
    status: 'FAILED',
    createdAt: new Date().toISOString(),
  });
  const memB = memoryDb.bookings.find((b) => b.pnr === opts.booking.pnr);
  if (memB && memB.status === 'pending payment') {
    memB.paymentStatus = 'FAILED';
    memB.status = 'cancelled';
    memB.bookingStatus = 'CANCELLED';
  }
}

export async function settleBookingPayment(input: {
  pnr: string;
  paymentMethod: PaymentMethod | 'stripe';
  transactionId: string;
  stripeSessionId?: string;
  paymentIntentId?: string;
}): Promise<
  | { ok: true; booking: ConfirmedBooking; transaction: TransactionRecord }
  | { ok: false; status: number; error: string }
> {
  const existing = await findBookingByPnr(input.pnr);
  if (!existing) {
    return { ok: false, status: 404, error: 'Booking not found.' };
  }

  const lockKey = `${existing.train.id}:${existing.date}:${existing.coach}`;
  return withCoachLock(lockKey, async () => {
    const latest = await findBookingByPnr(input.pnr);
    if (!latest) return { ok: false, status: 404, error: 'Booking not found.' };

    if (latest.status !== 'pending payment') {
      return {
        ok: false,
        status: 409,
        error: `Duplicate payment blocked: booking ${latest.pnr} is already '${latest.status}'.`,
      };
    }

    const existingTx = await findSuccessfulTransactionByBookingId(latest.id || latest.pnr);
    if (existingTx) {
      return {
        ok: false,
        status: 409,
        error: `Booking ${latest.pnr} has already been paid (${existingTx.transactionId}).`,
      };
    }

    const qrPayload = JSON.stringify({
      pnr: latest.pnr,
      trainNumber: latest.train.number,
      date: latest.date,
      coach: latest.coach,
      seats: latest.seats,
      txn: input.transactionId,
    });

    if (isMongoConnected()) {
      const bDoc = await BookingModel.findOne({ pnr: latest.pnr });
      if (!bDoc || bDoc.status !== 'pending payment') {
        return { ok: false, status: 409, error: 'Booking already processed.' };
      }

      const txDoc = await TransactionModel.create({
        bookingId: bDoc._id,
        passengerId: bDoc.passengerId,
        pnr: bDoc.pnr,
        transactionId: input.transactionId,
        amount: bDoc.totalPrice,
        currency: 'BDT',
        paymentMethod: input.paymentMethod,
        ...(input.stripeSessionId ? { stripeSessionId: input.stripeSessionId } : {}),
        ...(input.paymentIntentId ? { paymentIntentId: input.paymentIntentId } : {}),
        status: 'SUCCESS',
      });

      bDoc.paymentMethod = input.paymentMethod === 'stripe' ? 'card' : input.paymentMethod;
      bDoc.paymentStatus = 'SUCCESS';
      bDoc.transactionId = input.transactionId;
      bDoc.status = 'confirmed';
      bDoc.qrPayload = qrPayload;
      await bDoc.save();

      // Decrement seat inventory safely
      const tDoc = await TrainModel.findById(bDoc.trainId);
      if (tDoc) {
        const cls = tDoc.seatClasses.find((c) => c.code === bDoc.seatClass);
        if (cls) {
          cls.availableSeats = Math.max(0, cls.availableSeats - bDoc.seatNumbers.length);
          await tDoc.save();
        }
      }

      const updatedTrain = tDoc ? trainDocToItem(tDoc) : latest.train;
      return {
        ok: true,
        booking: bookingDocToDto(bDoc, updatedTrain),
        transaction: txDocToDto(txDoc),
      };
    }

    // Memory mode atomic update
    const memBooking = memoryDb.bookings.find((b) => b.pnr === latest.pnr);
    if (!memBooking || memBooking.status !== 'pending payment') {
      return { ok: false, status: 409, error: 'Booking already processed.' };
    }

    const txRecord: TransactionRecord = {
      id: `txn-${crypto.randomUUID().slice(0, 8)}`,
      bookingId: memBooking.id || memBooking.pnr,
      passengerId: memBooking.userId || '',
      pnr: memBooking.pnr,
      transactionId: input.transactionId,
      amount: memBooking.totalFare,
      currency: 'BDT',
      paymentMethod: input.paymentMethod,
      stripeSessionId: input.stripeSessionId,
      paymentIntentId: input.paymentIntentId,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    };
    memoryDb.transactions.unshift(txRecord);

    memBooking.paymentMethod = input.paymentMethod === 'stripe' ? 'card' : input.paymentMethod;
    memBooking.paymentStatus = 'SUCCESS';
    memBooking.transactionId = input.transactionId;
    memBooking.status = 'confirmed';
    memBooking.bookingStatus = 'CONFIRMED';
    memBooking.qrPayload = qrPayload;

    const memTrain = memoryDb.trains.find((t) => t.id === memBooking.train.id);
    const cls = memTrain?.classes.find((c) => c.code === memBooking.seatClass);
    if (cls) {
      cls.availableSeats = Math.max(0, cls.availableSeats - memBooking.seats.length);
    }

    return { ok: true, booking: memBooking, transaction: txRecord };
  });
}

export async function cancelBookingAndRefund(
  pnr: string,
  refundPercentage: number
): Promise<
  | { ok: true; booking: ConfirmedBooking }
  | { ok: false; status: number; error: string }
> {
  const upper = pnr.trim().toUpperCase();
  const initial = await findBookingByPnr(upper);
  if (!initial) {
    return { ok: false, status: 404, error: 'Booking not found.' };
  }

  const lockKey = `${initial.train.id}:${initial.date}:${initial.coach}`;
  return withCoachLock(lockKey, async () => {
    if (isMongoConnected()) {
      const doc = await BookingModel.findOne({ pnr: upper });
      if (!doc) return { ok: false, status: 404, error: 'Booking not found.' };
      if (doc.status === 'cancelled') {
        return { ok: false, status: 400, error: 'This ticket has already been cancelled.' };
      }
      if (doc.status === 'completed') {
        return { ok: false, status: 400, error: 'Completed journeys cannot be cancelled.' };
      }

      const isPaid = doc.status === 'confirmed';
      const refundAmount = isPaid ? Math.round((doc.totalPrice * refundPercentage) / 100) : 0;
      doc.status = 'cancelled';
      if (isPaid) {
        doc.paymentStatus = 'REFUNDED';
        doc.refundAmount = refundAmount;
      } else {
        doc.paymentStatus = 'FAILED';
      }
      await doc.save();

      if (isPaid) {
        const tDoc = await TrainModel.findById(doc.trainId);
        const cls = tDoc?.seatClasses.find((c) => c.code === doc.seatClass);
        if (cls && tDoc) {
          cls.availableSeats += doc.seatNumbers.length;
          await tDoc.save();
        }
        await TransactionModel.updateMany(
          { bookingId: doc._id, status: 'SUCCESS' },
          { status: 'REFUNDED' }
        );
        const updatedTrain = tDoc ? trainDocToItem(tDoc) : (await getTrainByIdOrSlug(doc.trainId.toString()))!;
        return { ok: true, booking: bookingDocToDto(doc, updatedTrain) };
      }
      const trainDoc = await TrainModel.findById(doc.trainId);
      return { ok: true, booking: bookingDocToDto(doc, trainDocToItem(trainDoc!)) };
    }

    const memBooking = memoryDb.bookings.find((b) => b.pnr.toUpperCase() === upper);
    if (!memBooking) return { ok: false, status: 404, error: 'Booking not found.' };
    if (memBooking.status === 'cancelled') {
      return { ok: false, status: 400, error: 'This ticket has already been cancelled.' };
    }
    if (memBooking.status === 'completed') {
      return { ok: false, status: 400, error: 'Completed journeys cannot be cancelled.' };
    }

    const isPaid = memBooking.status === 'confirmed';
    const refundAmount = isPaid ? Math.round((memBooking.totalFare * refundPercentage) / 100) : 0;

    memBooking.status = 'cancelled';
    if (isPaid) {
      memBooking.bookingStatus = 'REFUND_COMPLETED';
      memBooking.paymentStatus = 'REFUNDED';
      memBooking.refundAmount = refundAmount;
      const tr = memoryDb.trains.find((t) => t.id === memBooking.train.id);
      const cls = tr?.classes.find((c) => c.code === memBooking.seatClass);
      if (cls) cls.availableSeats += memBooking.seats.length;
      for (const tx of memoryDb.transactions) {
        if (tx.pnr === memBooking.pnr && tx.status === 'SUCCESS') {
          tx.status = 'REFUNDED';
        }
      }
    } else {
      memBooking.bookingStatus = 'CANCELLED';
      memBooking.paymentStatus = 'FAILED';
    }
    return { ok: true, booking: memBooking };
  });
}

export async function verifyBookingByStaff(
  pnr: string,
  staffName: string
): Promise<
  | { ok: true; booking: ConfirmedBooking }
  | { ok: false; status: number; error: string }
> {
  const upper = pnr.trim().toUpperCase();
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isMongoConnected()) {
    const existing = await BookingModel.findOne({ pnr: upper });
    if (!existing) return { ok: false, status: 404, error: `PNR ${upper} not found.` };
    if (existing.status !== 'confirmed' && existing.status !== 'completed') {
      return {
        ok: false,
        status: 400,
        error: `Cannot verify ticket ${upper}: booking status is '${existing.status}'.`,
      };
    }
    existing.verifiedByStaff = staffName;
    existing.verifiedAt = nowStr;
    await existing.save();
    const trainDoc = await TrainModel.findById(existing.trainId);
    const trainItem = trainDoc ? trainDocToItem(trainDoc) : buildArchivedTrainFallback(existing);
    return { ok: true, booking: bookingDocToDto(existing, trainItem) };
  }
  const mem = memoryDb.bookings.find((b) => b.pnr.toUpperCase() === upper);
  if (!mem) return { ok: false, status: 404, error: `PNR ${upper} not found.` };
  if (mem.status !== 'confirmed' && mem.status !== 'completed') {
    return {
      ok: false,
      status: 400,
      error: `Cannot verify ticket ${upper}: booking status is '${mem.status}'.`,
    };
  }
  mem.verifiedByStaff = staffName;
  mem.verifiedAt = nowStr;
  return { ok: true, booking: mem };
}

export async function deleteBookingPersisted(
  pnr: string
): Promise<{ ok: boolean; deleted?: ConfirmedBooking; error?: string }> {
  const upper = pnr.trim().toUpperCase();
  const existing = await findBookingByPnr(upper);
  if (!existing) {
    return { ok: false, error: `Booking ${upper} not found.` };
  }

  const lockKey = `${existing.train.id}:${existing.date}:${existing.coach}`;
  return withCoachLock(lockKey, async () => {
    if (isMongoConnected()) {
      const doc = await BookingModel.findOneAndDelete({ pnr: upper });
      if (!doc) return { ok: false, error: `Booking ${upper} not found.` };
      if (doc.status === 'confirmed') {
        const tDoc = await TrainModel.findById(doc.trainId);
        const cls = tDoc?.seatClasses.find((c) => c.code === doc.seatClass);
        if (cls && tDoc) {
          cls.availableSeats += doc.seatNumbers.length;
          await tDoc.save();
        }
      }
      await TransactionModel.deleteMany({ bookingId: doc._id });
      const trainDoc = await TrainModel.findById(doc.trainId);
      return {
        ok: true,
        deleted: bookingDocToDto(
          doc,
          trainDoc ? trainDocToItem(trainDoc) : buildArchivedTrainFallback(doc)
        ),
      };
    }

    const idx = memoryDb.bookings.findIndex((b) => b.pnr.toUpperCase() === upper);
    if (idx === -1) return { ok: false, error: `Booking ${upper} not found.` };
    const [deleted] = memoryDb.bookings.splice(idx, 1);
    if (deleted.status === 'confirmed') {
      const tr = memoryDb.trains.find((t) => t.id === deleted.train.id);
      const cls = tr?.classes.find((c) => c.code === deleted.seatClass);
      if (cls) cls.availableSeats += deleted.seats.length;
    }
    memoryDb.transactions = memoryDb.transactions.filter((tx) => tx.pnr.toUpperCase() !== upper);
    return { ok: true, deleted };
  });
}

// ======================= SERVICE ALERTS REPOSITORY =======================
function alertDocToDto(doc: ServiceAlertDoc): ServiceAlert {
  return {
    id: doc._id.toString(),
    title: doc.title,
    message: doc.message,
    severity: doc.severity,
    trainSlug: doc.trainSlug,
    trainNumber: doc.trainNumber,
    station: doc.station,
    status: doc.status,
    createdBy: doc.createdBy,
    createdAt: doc.createdAt.toISOString(),
    resolvedAt: doc.resolvedAt?.toISOString(),
  };
}

export async function listServiceAlerts(): Promise<ServiceAlert[]> {
  if (isMongoConnected()) {
    const docs = await ServiceAlertModel.find().sort({ createdAt: -1 }).limit(100);
    return docs.map(alertDocToDto);
  }
  return [...memoryDb.serviceAlerts];
}

export async function createServiceAlert(input: {
  title: string;
  message: string;
  severity: ServiceAlertSeverity;
  trainSlug?: string;
  trainNumber?: string;
  station?: string;
  createdBy: string;
}): Promise<ServiceAlert> {
  if (isMongoConnected()) {
    const doc = await ServiceAlertModel.create({
      title: input.title.trim(),
      message: input.message.trim(),
      severity: input.severity,
      trainSlug: input.trainSlug?.trim() || undefined,
      trainNumber: input.trainNumber?.trim() || undefined,
      station: input.station?.trim() || undefined,
      status: 'active',
      createdBy: input.createdBy,
      createdAt: new Date(),
    });
    return alertDocToDto(doc);
  }
  const alert: ServiceAlert = {
    id: `alt-${crypto.randomUUID().slice(0, 8)}`,
    title: input.title.trim(),
    message: input.message.trim(),
    severity: input.severity,
    trainSlug: input.trainSlug?.trim() || undefined,
    trainNumber: input.trainNumber?.trim() || undefined,
    station: input.station?.trim() || undefined,
    status: 'active',
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
  };
  memoryDb.serviceAlerts.unshift(alert);
  return alert;
}

export async function updateServiceAlert(
  id: string,
  updates: {
    title?: string;
    message?: string;
    severity?: ServiceAlertSeverity;
    status?: ServiceAlertStatus;
    trainSlug?: string;
    trainNumber?: string;
    station?: string;
  }
): Promise<ServiceAlert | null> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await ServiceAlertModel.findById(id);
    if (!doc) return null;
    if (updates.title !== undefined) doc.title = updates.title.trim();
    if (updates.message !== undefined) doc.message = updates.message.trim();
    if (updates.severity !== undefined) doc.severity = updates.severity;
    if (updates.trainSlug !== undefined) doc.trainSlug = updates.trainSlug || undefined;
    if (updates.trainNumber !== undefined) doc.trainNumber = updates.trainNumber || undefined;
    if (updates.station !== undefined) doc.station = updates.station || undefined;
    if (updates.status !== undefined) {
      doc.status = updates.status;
      doc.resolvedAt = updates.status === 'resolved' ? new Date() : undefined;
    }
    await doc.save();
    return alertDocToDto(doc);
  }
  const item = memoryDb.serviceAlerts.find((a) => a.id === id);
  if (!item) return null;
  if (updates.title !== undefined) item.title = updates.title.trim();
  if (updates.message !== undefined) item.message = updates.message.trim();
  if (updates.severity !== undefined) item.severity = updates.severity;
  if (updates.trainSlug !== undefined) item.trainSlug = updates.trainSlug || undefined;
  if (updates.trainNumber !== undefined) item.trainNumber = updates.trainNumber || undefined;
  if (updates.station !== undefined) item.station = updates.station || undefined;
  if (updates.status !== undefined) {
    item.status = updates.status;
    item.resolvedAt = updates.status === 'resolved' ? new Date().toISOString() : undefined;
  }
  return item;
}

export async function deleteServiceAlert(id: string): Promise<boolean> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const res = await ServiceAlertModel.findByIdAndDelete(id);
    return Boolean(res);
  }
  const idx = memoryDb.serviceAlerts.findIndex((a) => a.id === id);
  if (idx === -1) return false;
  memoryDb.serviceAlerts.splice(idx, 1);
  return true;
}

// ======================= REFUND REQUESTS REPOSITORY =======================
function refundDocToDto(doc: RefundRequestDoc): RefundRequest {
  return {
    id: doc._id.toString(),
    pnr: doc.pnr,
    bookingId: doc.bookingId,
    passengerName: doc.passengerName,
    passengerPhone: doc.passengerPhone,
    amount: doc.amount,
    reason: doc.reason,
    status: doc.status,
    requestedBy: doc.requestedBy,
    requestedByRole: doc.requestedByRole,
    reviewedBy: doc.reviewedBy,
    notes: doc.notes,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listRefundRequests(): Promise<RefundRequest[]> {
  if (isMongoConnected()) {
    const docs = await RefundRequestModel.find().sort({ createdAt: -1 }).limit(120);
    return docs.map(refundDocToDto);
  }
  return [...memoryDb.refundRequests];
}

export async function createRefundRequest(input: {
  pnr: string;
  reason: string;
  requestedBy: string;
  requestedByRole: UserRole;
  notes?: string;
}): Promise<{ ok: true; request: RefundRequest } | { ok: false; status: number; error: string }> {
  const upper = input.pnr.trim().toUpperCase();
  const booking = await findBookingByPnr(upper);
  if (!booking) {
    return { ok: false, status: 404, error: `PNR ${upper} not found.` };
  }
  if (booking.status === 'cancelled') {
    return { ok: false, status: 400, error: `PNR ${upper} is already cancelled/refunded.` };
  }
  const existing = (await listRefundRequests()).find(
    (r) => r.pnr === upper && r.status === 'pending'
  );
  if (existing) {
    return {
      ok: false,
      status: 409,
      error: `A pending refund request already exists for ${upper}.`,
    };
  }

  const estimatedAmount = Math.round(
    (booking.totalFare * runtimeState.settings.refundPercentage) / 100
  );

  if (isMongoConnected()) {
    const doc = await RefundRequestModel.create({
      pnr: upper,
      bookingId: booking.id,
      passengerName: booking.passengerName,
      passengerPhone: booking.passengerPhone,
      amount: estimatedAmount,
      reason: input.reason.trim(),
      status: 'pending',
      requestedBy: input.requestedBy,
      requestedByRole: input.requestedByRole,
      notes: input.notes?.trim() || undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { ok: true, request: refundDocToDto(doc) };
  }

  const reqItem: RefundRequest = {
    id: `ref-${crypto.randomUUID().slice(0, 8)}`,
    pnr: upper,
    bookingId: booking.id,
    passengerName: booking.passengerName,
    passengerPhone: booking.passengerPhone,
    amount: estimatedAmount,
    reason: input.reason.trim(),
    status: 'pending',
    requestedBy: input.requestedBy,
    requestedByRole: input.requestedByRole,
    notes: input.notes?.trim() || undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  memoryDb.refundRequests.unshift(reqItem);
  return { ok: true, request: reqItem };
}

export async function resolveRefundRequest(
  id: string,
  input: {
    status: RefundRequestStatus;
    reviewedBy: string;
    notes?: string;
    refundPercentage: number;
  }
): Promise<
  | { ok: true; request: RefundRequest; booking?: ConfirmedBooking }
  | { ok: false; status: number; error: string }
> {
  let reqObj: RefundRequest | null = null;
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return { ok: false, status: 404, error: 'Refund request not found.' };
    }
    const doc = await RefundRequestModel.findById(id);
    if (!doc) return { ok: false, status: 404, error: 'Refund request not found.' };
    reqObj = refundDocToDto(doc);
  } else {
    reqObj = memoryDb.refundRequests.find((r) => r.id === id) || null;
  }

  if (!reqObj) return { ok: false, status: 404, error: 'Refund request not found.' };

  let updatedBooking: ConfirmedBooking | undefined;
  if (input.status === 'approved' || input.status === 'refunded') {
    const existingBooking = await findBookingByPnr(reqObj.pnr);
    if (existingBooking && existingBooking.status !== 'cancelled') {
      const refunded = await cancelBookingAndRefund(reqObj.pnr, input.refundPercentage);
      if (!refunded.ok) {
        return { ok: false, status: refunded.status, error: refunded.error };
      }
      updatedBooking = refunded.booking;
    }
  }

  if (isMongoConnected()) {
    const doc = await RefundRequestModel.findByIdAndUpdate(
      id,
      {
        $set: {
          status: input.status === 'approved' ? 'refunded' : input.status,
          reviewedBy: input.reviewedBy,
          ...(input.notes ? { notes: input.notes.trim() } : {}),
          ...(updatedBooking?.refundAmount !== undefined
            ? { amount: updatedBooking.refundAmount }
            : {}),
          updatedAt: new Date(),
        },
      },
      { new: true }
    );
    return {
      ok: true,
      request: doc ? refundDocToDto(doc) : reqObj,
      booking: updatedBooking,
    };
  }

  reqObj.status = input.status === 'approved' ? 'refunded' : input.status;
  reqObj.reviewedBy = input.reviewedBy;
  if (input.notes) reqObj.notes = input.notes.trim();
  if (updatedBooking?.refundAmount !== undefined) reqObj.amount = updatedBooking.refundAmount;
  reqObj.updatedAt = new Date().toISOString();
  return { ok: true, request: reqObj, booking: updatedBooking };
}

export async function deleteRefundRequest(id: string): Promise<boolean> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const res = await RefundRequestModel.findByIdAndDelete(id);
    return Boolean(res);
  }
  const idx = memoryDb.refundRequests.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  memoryDb.refundRequests.splice(idx, 1);
  return true;
}

// ======================= SHIFT NOTES REPOSITORY =======================
function shiftNoteDocToDto(doc: ShiftNoteDoc): ShiftNote {
  return {
    id: doc._id.toString(),
    authorId: doc.authorId,
    authorName: doc.authorName,
    authorRole: doc.authorRole,
    station: doc.station,
    category: doc.category,
    relatedPnr: doc.relatedPnr,
    relatedTrain: doc.relatedTrain,
    note: doc.note,
    resolved: Boolean(doc.resolved),
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listShiftNotes(): Promise<ShiftNote[]> {
  if (isMongoConnected()) {
    const docs = await ShiftNoteModel.find().sort({ createdAt: -1 }).limit(100);
    return docs.map(shiftNoteDocToDto);
  }
  return [...memoryDb.shiftNotes];
}

export async function createShiftNote(input: {
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  station?: string;
  category: ShiftNoteCategory;
  relatedPnr?: string;
  relatedTrain?: string;
  note: string;
}): Promise<ShiftNote> {
  if (isMongoConnected()) {
    const doc = await ShiftNoteModel.create({
      authorId: input.authorId,
      authorName: input.authorName,
      authorRole: input.authorRole,
      station: input.station?.trim() || undefined,
      category: input.category,
      relatedPnr: input.relatedPnr?.trim().toUpperCase() || undefined,
      relatedTrain: input.relatedTrain?.trim() || undefined,
      note: input.note.trim(),
      resolved: false,
      createdAt: new Date(),
    });
    return shiftNoteDocToDto(doc);
  }
  const item: ShiftNote = {
    id: `note-${crypto.randomUUID().slice(0, 8)}`,
    authorId: input.authorId,
    authorName: input.authorName,
    authorRole: input.authorRole,
    station: input.station?.trim() || undefined,
    category: input.category,
    relatedPnr: input.relatedPnr?.trim().toUpperCase() || undefined,
    relatedTrain: input.relatedTrain?.trim() || undefined,
    note: input.note.trim(),
    resolved: false,
    createdAt: new Date().toISOString(),
  };
  memoryDb.shiftNotes.unshift(item);
  return item;
}

export async function toggleShiftNoteResolved(
  id: string,
  resolved: boolean
): Promise<ShiftNote | null> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await ShiftNoteModel.findByIdAndUpdate(id, { resolved }, { new: true });
    return doc ? shiftNoteDocToDto(doc) : null;
  }
  const item = memoryDb.shiftNotes.find((n) => n.id === id);
  if (!item) return null;
  item.resolved = resolved;
  return item;
}

export async function deleteShiftNote(
  id: string,
  requesterId: string,
  requesterRole: UserRole
): Promise<{ ok: boolean; error?: string }> {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return { ok: false, error: 'Shift note not found.' };
    }
    const doc = await ShiftNoteModel.findById(id);
    if (!doc) return { ok: false, error: 'Shift note not found.' };
    if (requesterRole !== 'admin' && doc.authorId !== requesterId) {
      return { ok: false, error: 'You can only delete your own shift notes.' };
    }
    await ShiftNoteModel.findByIdAndDelete(id);
    return { ok: true };
  }
  const idx = memoryDb.shiftNotes.findIndex((n) => n.id === id);
  if (idx === -1) return { ok: false, error: 'Shift note not found.' };
  if (requesterRole !== 'admin' && memoryDb.shiftNotes[idx].authorId !== requesterId) {
    return { ok: false, error: 'You can only delete your own shift notes.' };
  }
  memoryDb.shiftNotes.splice(idx, 1);
  return { ok: true };
}

// ======================= READ-ONLY TRANSACTIONS LEDGER =======================
export async function listTransactions(): Promise<TransactionRecord[]> {
  if (isMongoConnected()) {
    const docs = await TransactionModel.find().sort({ createdAt: -1 }).limit(150);
    return docs.map(txDocToDto);
  }
  return [...memoryDb.transactions];
}
