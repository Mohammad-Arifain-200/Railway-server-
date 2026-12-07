export type PageId =
  | 'home'
  | 'book-ticket'
  | 'trains'
  | 'services'
  | 'about'
  | 'login'
  | 'portal';

export type Language = 'en' | 'bn';

export type UserRole = 'passenger' | 'staff' | 'admin';

export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'card' | 'netbanking';

export type PaymentStatus = 'INITIATED' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export type BookingLifecycleStatus =
  | 'pending payment'
  | 'confirmed'
  | 'cancelled'
  | 'completed';

export type JourneyStatus = 'On Time' | 'Boarding' | 'Departed' | 'Delayed' | 'Arrived';

export interface CoTraveler {
  id: string;
  name: string;
  phone: string;
  age?: string;
  gender?: 'Male' | 'Female' | 'Other';
}

export interface PassengerUser {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  division?: string;
  employeeId?: string;
  assignedStation?: string;
  image?: string;
  provider: 'email' | 'phone' | 'google';
  role: UserRole;
  isBlocked?: boolean;
  coTravelers?: CoTraveler[];
  token?: string;
  createdAt?: string;
}

export type SeatClassCode =
  | 'All Classes'
  | 'AC_B'
  | 'AC_S'
  | 'SNIGDHA'
  | 'F_BERTH'
  | 'S_CHAIR'
  | 'SHOVON';

export interface SearchQuery {
  from: string;
  to: string;
  date: string;
  seatClass: SeatClassCode;
}

export interface TrainStop {
  station: string;
  arrival: string;
  departure: string;
  halt: string;
  kmFromOrigin?: number;
}

export interface TrainClassFare {
  code: Exclude<SeatClassCode, 'All Classes'>;
  name: string;
  fare: number;
  availableSeats: number;
}

export interface TrainItem {
  id: string;
  number: string;
  name: string;
  nameBn: string;
  category: 'Intercity Express' | 'Non-Stop Express' | 'Scenic Coastal' | 'Night Mail';
  from: string;
  to: string;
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
  classes: TrainClassFare[];
  stops: TrainStop[];
  staffId?: string;
  status?: JourneyStatus;
  isActive?: boolean;
  delayMinutes?: number;
  platform?: string;
}

export interface DestinationItem {
  id: string;
  stepNumber?: string;
  tagline: string;
  name: string;
  nameBn: string;
  region: string;
  duration: string;
  distanceKm: number;
  dailyTrains: number;
  bestSeason: string;
  highlightStation: string;
  description: string;
  trainName: string;
  image: string;
  iconType: 'river' | 'hills' | 'sea';
  coordinates: { x: number; y: number };
}

export interface PassengerSeatEntry {
  seat: string;
  name: string;
  phone: string;
  age?: string;
  gender?: 'Male' | 'Female' | 'Other';
}

export interface SeatHold {
  holdId: string;
  trainId: string;
  date: string;
  seatClass: Exclude<SeatClassCode, 'All Classes'>;
  coach: string;
  seats: string[];
  expiresAt: number;
}

export interface ConfirmedBooking {
  id?: string;
  pnr: string;
  userId?: string;
  staffId?: string;
  train: TrainItem;
  fromStation?: string;
  toStation?: string;
  departureTime?: string;
  arrivalTime?: string;
  date: string;
  seatClass: Exclude<SeatClassCode, 'All Classes'>;
  coach: string;
  seats: string[];
  passengers: PassengerSeatEntry[];
  passengerName: string;
  passengerPhone: string;
  passengerEmail: string;
  nidOrPassport: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string;
  status?: BookingLifecycleStatus;
  bookingStatus:
    | 'PENDING_PAYMENT'
    | 'CONFIRMED'
    | 'CANCELLED'
    | 'REFUND_INITIATED'
    | 'REFUND_COMPLETED'
    | 'COMPLETED';
  refundAmount?: number;
  totalFare: number;
  qrPayload: string;
  verifiedByStaff?: string;
  verifiedAt?: string;
  issuedAt: string;
  createdAt?: string;
}

export interface TransactionRecord {
  id: string;
  bookingId: string;
  passengerId: string;
  pnr: string;
  transactionId: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod | 'stripe';
  stripeSessionId?: string;
  paymentIntentId?: string;
  status: PaymentStatus;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'alert' | 'refund';
  createdAt: string;
  read: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  target: string;
  summary?: string;
  timestamp: string;
}

export interface SystemSettings {
  maxTicketsPerBooking: number;
  advanceBookingDays: number;
  seatHoldMinutes: number;
  refundPercentage: number;
}

export type ServiceAlertSeverity = 'info' | 'warning' | 'critical';
export type ServiceAlertStatus = 'active' | 'resolved';

export interface ServiceAlert {
  id: string;
  title: string;
  message: string;
  severity: ServiceAlertSeverity;
  trainSlug?: string;
  trainNumber?: string;
  station?: string;
  status: ServiceAlertStatus;
  createdBy: string;
  createdAt: string;
  resolvedAt?: string;
}

export type RefundRequestStatus = 'pending' | 'approved' | 'rejected' | 'refunded';

export interface RefundRequest {
  id: string;
  pnr: string;
  bookingId?: string;
  passengerName: string;
  passengerPhone: string;
  amount: number;
  reason: string;
  status: RefundRequestStatus;
  requestedBy: string;
  requestedByRole: UserRole;
  reviewedBy?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ShiftNoteCategory = 'handover' | 'incident' | 'assistance';

export interface ShiftNote {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  station?: string;
  category: ShiftNoteCategory;
  relatedPnr?: string;
  relatedTrain?: string;
  note: string;
  resolved: boolean;
  createdAt: string;
}

export interface AdminOverviewData {
  mongoConnected: boolean;
  kpis: {
    totalPassengers: number;
    totalStaff: number;
    totalTrains: number;
    activeTrains: number;
    totalStations: number;
    totalBookings: number;
    confirmedBookings: number;
    totalRevenue: number;
    occupancyRate: number;
    pendingRefunds: number;
    activeAlerts: number;
  };
  paymentBreakdown: Record<string, { count: number; revenue: number }>;
  classBreakdown: Record<string, { count: number; seats: number; revenue: number }>;
  routeBreakdown: Array<{ route: string; count: number; revenue: number }>;
  trains: TrainItem[];
  stations: string[];
  bookings: ConfirmedBooking[];
  transactions: TransactionRecord[];
  users: PassengerUser[];
  auditLogs: AuditLogEntry[];
  serviceAlerts: ServiceAlert[];
  refundRequests: RefundRequest[];
  settings: SystemSettings;
}

