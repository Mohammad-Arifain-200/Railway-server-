import mongoose, { Schema, type Model } from 'mongoose';

export interface UserDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  image?: string;
  phone?: string;
  division?: string;
  employeeId?: string;
  assignedStation?: string;
  passwordHash?: string;
  provider: 'email' | 'phone' | 'google';
  role: 'passenger' | 'staff' | 'admin';
  isBlocked: boolean;
  coTravelers: Array<{
    id: string;
    name: string;
    phone: string;
    age?: string;
    gender?: 'Male' | 'Female' | 'Other';
  }>;
  createdAt: Date;
  lastLoginAt?: Date;
}

export interface TrainDoc {
  _id: mongoose.Types.ObjectId;
  slug: string;
  trainName: string;
  nameBn: string;
  trainNumber: string;
  trainType: 'Intercity Express' | 'Non-Stop Express' | 'Scenic Coastal' | 'Night Mail';
  departureStation: string;
  arrivalStation: string;
  stations: Array<{
    station: string;
    arrival: string;
    departure: string;
    halt: string;
    kmFromOrigin?: number;
  }>;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  distanceKm: number;
  offDay: string;
  locomotive: string;
  coaches: number;
  image: string;
  featuredOnHome?: boolean;
  amenities: string[];
  seatClasses: Array<{
    code: 'AC_B' | 'AC_S' | 'SNIGDHA' | 'F_BERTH' | 'S_CHAIR' | 'SHOVON';
    name: string;
    fare: number;
    availableSeats: number;
  }>;
  totalSeats: number;
  status: 'On Time' | 'Boarding' | 'Departed' | 'Delayed' | 'Arrived';
  isActive: boolean;
  delayMinutes: number;
  platform: string;
  staffId?: mongoose.Types.ObjectId;
}

export interface BookingDoc {
  _id: mongoose.Types.ObjectId;
  pnr: string;
  trainId: mongoose.Types.ObjectId;
  passengerId: mongoose.Types.ObjectId;
  staffId?: mongoose.Types.ObjectId;
  journeyDate: string;
  departureStation: string;
  arrivalStation: string;
  departureTime?: string;
  arrivalTime?: string;
  seatNumbers: string[];
  seatClass: 'AC_B' | 'AC_S' | 'SNIGDHA' | 'F_BERTH' | 'S_CHAIR' | 'SHOVON';
  coach: string;
  passengers: Array<{
    seat: string;
    name: string;
    phone: string;
    age?: string;
    gender?: 'Male' | 'Female' | 'Other';
  }>;
  passengerName: string;
  passengerPhone: string;
  passengerEmail: string;
  nidOrPassport: string;
  paymentMethod: 'bkash' | 'nagad' | 'rocket' | 'card' | 'netbanking';
  paymentStatus: 'INITIATED' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
  transactionId: string;
  totalPrice: number;
  status: 'pending payment' | 'confirmed' | 'cancelled' | 'completed';
  refundAmount?: number;
  qrPayload: string;
  verifiedByStaff?: string;
  verifiedAt?: string;
  issuedAt: string;
  createdAt: Date;
}

export interface TransactionDoc {
  _id: mongoose.Types.ObjectId;
  bookingId: mongoose.Types.ObjectId;
  passengerId: mongoose.Types.ObjectId;
  pnr: string;
  transactionId: string;
  amount: number;
  currency: string;
  paymentMethod: 'bkash' | 'nagad' | 'rocket' | 'card' | 'netbanking' | 'stripe';
  stripeSessionId?: string;
  paymentIntentId?: string;
  status: 'INITIATED' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
  createdAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    image: { type: String },
    phone: { type: String, trim: true },
    division: { type: String, trim: true },
    employeeId: { type: String, trim: true },
    assignedStation: { type: String, trim: true },
    passwordHash: { type: String },
    provider: { type: String, enum: ['email', 'phone', 'google'], default: 'email' },
    role: { type: String, enum: ['passenger', 'staff', 'admin'], default: 'passenger' },
    isBlocked: { type: Boolean, default: false },
    coTravelers: [
      {
        id: String,
        name: String,
        phone: String,
        age: String,
        gender: String,
      },
    ],
    createdAt: { type: Date, default: Date.now },
    lastLoginAt: { type: Date, default: Date.now },
  },
  { collection: 'users' }
);

const TrainSchema = new Schema<TrainDoc>(
  {
    slug: { type: String, required: true, unique: true },
    trainName: { type: String, required: true },
    nameBn: { type: String, required: true },
    trainNumber: { type: String, required: true },
    trainType: {
      type: String,
      enum: ['Intercity Express', 'Non-Stop Express', 'Scenic Coastal', 'Night Mail'],
      default: 'Intercity Express',
    },
    departureStation: { type: String, required: true },
    arrivalStation: { type: String, required: true },
    stations: [
      {
        station: String,
        arrival: String,
        departure: String,
        halt: String,
        kmFromOrigin: Number,
      },
    ],
    departureTime: { type: String, required: true },
    arrivalTime: { type: String, required: true },
    duration: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    offDay: { type: String, default: 'No Off Day' },
    locomotive: { type: String, default: 'EMD 3000 Class' },
    coaches: { type: Number, default: 14 },
    image: { type: String, required: true },
    featuredOnHome: { type: Boolean, default: false },
    amenities: [{ type: String }],
    seatClasses: [
      {
        code: {
          type: String,
          enum: ['AC_B', 'AC_S', 'SNIGDHA', 'F_BERTH', 'S_CHAIR', 'SHOVON'],
        },
        name: String,
        fare: Number,
        availableSeats: Number,
      },
    ],
    totalSeats: { type: Number, default: 120 },
    status: {
      type: String,
      enum: ['On Time', 'Boarding', 'Departed', 'Delayed', 'Arrived'],
      default: 'On Time',
    },
    isActive: { type: Boolean, default: true },
    delayMinutes: { type: Number, default: 0 },
    platform: { type: String, default: 'Platform 1' },
    staffId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { collection: 'trains' }
);

const BookingSchema = new Schema<BookingDoc>(
  {
    pnr: { type: String, required: true, unique: true, uppercase: true },
    trainId: { type: Schema.Types.ObjectId, ref: 'Train', required: true },
    passengerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'User' },
    journeyDate: { type: String, required: true },
    departureStation: { type: String, required: true },
    arrivalStation: { type: String, required: true },
    departureTime: { type: String },
    arrivalTime: { type: String },
    seatNumbers: [{ type: String, required: true }],
    seatClass: {
      type: String,
      enum: ['AC_B', 'AC_S', 'SNIGDHA', 'F_BERTH', 'S_CHAIR', 'SHOVON'],
      required: true,
    },
    coach: { type: String, required: true },
    passengers: [
      {
        seat: String,
        name: String,
        phone: String,
        age: String,
        gender: String,
      },
    ],
    passengerName: { type: String, required: true },
    passengerPhone: { type: String, required: true },
    passengerEmail: { type: String, required: true },
    nidOrPassport: { type: String, required: true },
    paymentMethod: {
      type: String,
      enum: ['bkash', 'nagad', 'rocket', 'card', 'netbanking'],
      default: 'bkash',
    },
    paymentStatus: {
      type: String,
      enum: ['INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED'],
      default: 'INITIATED',
    },
    transactionId: { type: String, default: '' },
    totalPrice: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending payment', 'confirmed', 'cancelled', 'completed'],
      default: 'pending payment',
    },
    refundAmount: { type: Number },
    qrPayload: { type: String, required: true },
    verifiedByStaff: { type: String },
    verifiedAt: { type: String },
    issuedAt: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'bookings' }
);

BookingSchema.index({ trainId: 1, journeyDate: 1, coach: 1, status: 1 });

const TransactionSchema = new Schema<TransactionDoc>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    passengerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    pnr: { type: String, required: true },
    transactionId: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'BDT' },
    paymentMethod: {
      type: String,
      enum: ['bkash', 'nagad', 'rocket', 'card', 'netbanking', 'stripe'],
      required: true,
    },
    stripeSessionId: { type: String, sparse: true, unique: true },
    paymentIntentId: { type: String },
    status: {
      type: String,
      enum: ['INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED'],
      required: true,
    },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'transactions' }
);

export interface SystemConfigDoc {
  _id: mongoose.Types.ObjectId;
  key: string;
  stations: string[];
  settings: {
    maxTicketsPerBooking: number;
    advanceBookingDays: number;
    seatHoldMinutes: number;
    refundPercentage: number;
  };
  updatedAt: Date;
}

const SystemConfigSchema = new Schema<SystemConfigDoc>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    stations: [{ type: String }],
    settings: {
      maxTicketsPerBooking: { type: Number, default: 5 },
      advanceBookingDays: { type: Number, default: 7 },
      seatHoldMinutes: { type: Number, default: 10 },
      refundPercentage: { type: Number, default: 85 },
    },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: 'system_configs' }
);

export interface AuditLogDoc {
  _id: mongoose.Types.ObjectId;
  actorName: string;
  actorRole: 'passenger' | 'staff' | 'admin';
  action: string;
  target: string;
  summary?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    actorName: { type: String, required: true },
    actorRole: { type: String, enum: ['passenger', 'staff', 'admin'], required: true },
    action: { type: String, required: true },
    target: { type: String, required: true },
    summary: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'audit_logs' }
);

export interface ServiceAlertDoc {
  _id: mongoose.Types.ObjectId;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  trainSlug?: string;
  trainNumber?: string;
  station?: string;
  status: 'active' | 'resolved';
  createdBy: string;
  createdAt: Date;
  resolvedAt?: Date;
}

const ServiceAlertSchema = new Schema<ServiceAlertDoc>(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'warning' },
    trainSlug: { type: String, trim: true },
    trainNumber: { type: String, trim: true },
    station: { type: String, trim: true },
    status: { type: String, enum: ['active', 'resolved'], default: 'active' },
    createdBy: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
  },
  { collection: 'service_alerts' }
);

export interface RefundRequestDoc {
  _id: mongoose.Types.ObjectId;
  pnr: string;
  bookingId?: string;
  passengerName: string;
  passengerPhone: string;
  amount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'refunded';
  requestedBy: string;
  requestedByRole: 'passenger' | 'staff' | 'admin';
  reviewedBy?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RefundRequestSchema = new Schema<RefundRequestDoc>(
  {
    pnr: { type: String, required: true, uppercase: true, trim: true },
    bookingId: { type: String },
    passengerName: { type: String, required: true },
    passengerPhone: { type: String, required: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'refunded'],
      default: 'pending',
    },
    requestedBy: { type: String, required: true },
    requestedByRole: { type: String, enum: ['passenger', 'staff', 'admin'], default: 'staff' },
    reviewedBy: { type: String },
    notes: { type: String },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: 'refund_requests' }
);

export interface ShiftNoteDoc {
  _id: mongoose.Types.ObjectId;
  authorId: string;
  authorName: string;
  authorRole: 'passenger' | 'staff' | 'admin';
  station?: string;
  category: 'handover' | 'incident' | 'assistance';
  relatedPnr?: string;
  relatedTrain?: string;
  note: string;
  resolved: boolean;
  createdAt: Date;
}

const ShiftNoteSchema = new Schema<ShiftNoteDoc>(
  {
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, enum: ['passenger', 'staff', 'admin'], default: 'staff' },
    station: { type: String, trim: true },
    category: {
      type: String,
      enum: ['handover', 'incident', 'assistance'],
      default: 'handover',
    },
    relatedPnr: { type: String, trim: true },
    relatedTrain: { type: String, trim: true },
    note: { type: String, required: true, trim: true },
    resolved: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'shift_notes' }
);

export const UserModel: Model<UserDoc> =
  mongoose.models.User || mongoose.model<UserDoc>('User', UserSchema);

export const TrainModel: Model<TrainDoc> =
  mongoose.models.Train || mongoose.model<TrainDoc>('Train', TrainSchema);

export const BookingModel: Model<BookingDoc> =
  mongoose.models.Booking || mongoose.model<BookingDoc>('Booking', BookingSchema);

export const TransactionModel: Model<TransactionDoc> =
  mongoose.models.Transaction || mongoose.model<TransactionDoc>('Transaction', TransactionSchema);

export const SystemConfigModel: Model<SystemConfigDoc> =
  mongoose.models.SystemConfig || mongoose.model<SystemConfigDoc>('SystemConfig', SystemConfigSchema);

export const AuditLogModel: Model<AuditLogDoc> =
  mongoose.models.AuditLog || mongoose.model<AuditLogDoc>('AuditLog', AuditLogSchema);

export const ServiceAlertModel: Model<ServiceAlertDoc> =
  mongoose.models.ServiceAlert || mongoose.model<ServiceAlertDoc>('ServiceAlert', ServiceAlertSchema);

export const RefundRequestModel: Model<RefundRequestDoc> =
  mongoose.models.RefundRequest || mongoose.model<RefundRequestDoc>('RefundRequest', RefundRequestSchema);

export const ShiftNoteModel: Model<ShiftNoteDoc> =
  mongoose.models.ShiftNote || mongoose.model<ShiftNoteDoc>('ShiftNote', ShiftNoteSchema);

