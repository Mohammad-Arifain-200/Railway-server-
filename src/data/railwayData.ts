import type { SeatClassCode, TrainItem } from '../types.ts';

export const IMAGES = {
  hero: '/assets/aistudio/image_76ca69d5.png',
  sunriseExpress: '/src/assets/images/hero_bangladesh_express_sunrise_1796406956199.jpg',
  sonarBangla: '/src/assets/images/train_sonar_bangla_1796405591757.jpg',
  padmaExpress: '/src/assets/images/train_padma_express_1796405591886.jpg',
  mohanagarProvati: '/src/assets/images/train_mohanagar_provati_1796405593138.jpg',
  coxsBazar: '/src/assets/images/train_coxs_bazar_1796405592909.jpg',
  sunsetBridge: '/src/assets/images/sunset_river_bridge_1796405593648.jpg',
};

export const STATIONS = [
  'Dhaka (Kamalapur)',
  'Dhaka Airport',
  'Dhaka Cantonment',
  'Chattogram',
  "Cox's Bazar",
  'Cumilla',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Rangpur',
  'Bogura',
  'Sreemangal',
  'Brahmanbaria',
  'Feni',
  'Akhaura',
  'Azampur',
  'Bhairab Bazar',
  'Bhanga',
  'Benapole',
  'BBSetu East',
  'Chakaria',
  'Chandpur',
  'Chapainawabganj',
  'Chashara',
  'Chuadanga',
  'Dinajpur',
  'Dohazari',
  'Faridpur',
  'Gaibandha',
  'Gandaria',
  'Gazipur (Joydebpur)',
  'Gopalganj',
  'Ishwardi',
  'Ishwardi Bypass',
  'Jamalpur',
  'Jamtail',
  'Jashore',
  'Kishoreganj',
  'Kulaura',
  'Kurigram',
  'Kushtia Court',
  'Laksam',
  'Lalmonirhat',
  'Mymensingh',
  'Narayanganj',
  'Narsingdi',
  'Natore',
  'Nayapara',
  'Netrokona',
  'Noakhali',
  'Panchagarh',
  'Parbatipur',
  'Rajbari',
  'Saidpur',
  'Santahar',
  'Shaistaganj',
  'Sonargaon',
  'Tangail',
  'Ullapara',
];

export const STATION_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'Dhaka (Kamalapur)': { lat: 23.7322, lng: 90.4263 },
  Dhaka: { lat: 23.7322, lng: 90.4263 },
  'Dhaka Airport': { lat: 23.8513, lng: 90.4083 },
  'Dhaka Cantonment': { lat: 23.8229, lng: 90.4024 },
  Gandaria: { lat: 23.7024, lng: 90.4246 },
  Chashara: { lat: 23.6272, lng: 90.4995 },
  Narayanganj: { lat: 23.6147, lng: 90.5037 },
  Sonargaon: { lat: 23.6458, lng: 90.6012 },
  'Gazipur (Joydebpur)': { lat: 23.9985, lng: 90.4202 },
  Narsingdi: { lat: 23.9201, lng: 90.7176 },
  'Bhairab Bazar': { lat: 24.0518, lng: 90.9762 },
  Brahmanbaria: { lat: 23.9636, lng: 91.1116 },
  Akhaura: { lat: 23.8758, lng: 91.2102 },
  Azampur: { lat: 23.9163, lng: 91.2175 },
  Cumilla: { lat: 23.4576, lng: 91.1809 },
  Laksam: { lat: 23.2403, lng: 91.1219 },
  Noakhali: { lat: 22.8724, lng: 91.0973 },
  Chandpur: { lat: 23.2333, lng: 90.6713 },
  Feni: { lat: 23.0159, lng: 91.3976 },
  Chattogram: { lat: 22.3375, lng: 91.8155 },
  Dohazari: { lat: 22.1592, lng: 92.0631 },
  Chakaria: { lat: 21.7712, lng: 92.0785 },
  "Cox's Bazar": { lat: 21.4534, lng: 92.0125 },
  Nayapara: { lat: 24.2051, lng: 91.3672 },
  Shaistaganj: { lat: 24.2775, lng: 91.4728 },
  Sreemangal: { lat: 24.3065, lng: 91.7296 },
  Kulaura: { lat: 24.5219, lng: 92.0309 },
  Sylhet: { lat: 24.8819, lng: 91.8686 },
  Tangail: { lat: 24.2513, lng: 89.9167 },
  'BBSetu East': { lat: 24.3958, lng: 89.8112 },
  Jamtail: { lat: 24.4162, lng: 89.6621 },
  Ullapara: { lat: 24.3168, lng: 89.5664 },
  Ishwardi: { lat: 24.1329, lng: 89.0672 },
  'Ishwardi Bypass': { lat: 24.1678, lng: 89.0846 },
  Natore: { lat: 24.4102, lng: 89.0076 },
  Rajshahi: { lat: 24.3745, lng: 88.6042 },
  Chapainawabganj: { lat: 24.5965, lng: 88.2775 },
  Santahar: { lat: 24.8033, lng: 88.9781 },
  Bogura: { lat: 24.8481, lng: 89.373 },
  Gaibandha: { lat: 25.3297, lng: 89.5419 },
  Rangpur: { lat: 25.7439, lng: 89.2517 },
  Lalmonirhat: { lat: 25.9165, lng: 89.4508 },
  Kurigram: { lat: 25.8054, lng: 89.6362 },
  Parbatipur: { lat: 25.6615, lng: 88.9182 },
  Saidpur: { lat: 25.7777, lng: 88.8917 },
  Dinajpur: { lat: 25.6279, lng: 88.6332 },
  Panchagarh: { lat: 26.3411, lng: 88.5542 },
  Bhanga: { lat: 23.3852, lng: 89.9854 },
  Faridpur: { lat: 23.6061, lng: 89.8406 },
  Rajbari: { lat: 23.7574, lng: 89.6445 },
  'Kushtia Court': { lat: 23.9013, lng: 89.1204 },
  Chuadanga: { lat: 23.6402, lng: 88.8418 },
  Jashore: { lat: 23.1664, lng: 89.2081 },
  Benapole: { lat: 23.0422, lng: 88.8957 },
  Khulna: { lat: 22.8206, lng: 89.5582 },
  Gopalganj: { lat: 23.0051, lng: 89.8266 },
  Mymensingh: { lat: 24.7564, lng: 90.4064 },
  Jamalpur: { lat: 24.9186, lng: 89.9481 },
  Netrokona: { lat: 24.8709, lng: 90.7279 },
  Kishoreganj: { lat: 24.4331, lng: 90.7866 },
};

export const SEAT_CLASSES: { code: SeatClassCode; label: string; labelBn: string }[] = [
  { code: 'All Classes', label: 'All Classes', labelBn: 'সকল শ্রেণি' },
  { code: 'AC_B', label: 'AC Berth', labelBn: 'এসি বার্থ' },
  { code: 'AC_S', label: 'AC Seat', labelBn: 'এসি সিট' },
  { code: 'SNIGDHA', label: 'Snigdha (AC Chair)', labelBn: 'স্নিগ্ধা' },
  { code: 'F_BERTH', label: 'First Class Berth', labelBn: 'প্রথম শ্রেণি বার্থ' },
  { code: 'S_CHAIR', label: 'Shovon Chair', labelBn: 'শোভন চেয়ার' },
  { code: 'SHOVON', label: 'Shovon', labelBn: 'শোভন' },
];

export const TRAINS: TrainItem[] = [
  {
    id: 'sonar-bangla',
    number: '788',
    name: 'Sonar Bangla Express',
    nameBn: 'সোনার বাংলা এক্সপ্রেস',
    category: 'Non-Stop Express',
    from: 'Dhaka',
    to: 'Chattogram',
    departureTime: '07:00 AM',
    arrivalTime: '11:55 AM',
    duration: '4h 55m',
    distanceKm: 346,
    offDay: 'No Off Day',
    locomotive: 'EMD 3000 Class Diesel-Electric',
    coaches: 16,
    image: IMAGES.sonarBangla,
    featuredOnHome: true,
    amenities: ['Climate Control', 'Dining Car', 'Prayer Room', 'Power Outlets'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1535, availableSeats: 14 },
      { code: 'AC_S', name: 'AC Seat', fare: 1025, availableSeats: 22 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 855, availableSeats: 38 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 450, availableSeats: 72 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '07:00 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '07:22 AM', departure: '07:27 AM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Bhairab Bazar', arrival: '08:28 AM', departure: '08:30 AM', halt: '2m', kmFromOrigin: 85 },
      { station: 'Brahmanbaria', arrival: '08:52 AM', departure: '08:55 AM', halt: '3m', kmFromOrigin: 112 },
      { station: 'Akhaura', arrival: '09:16 AM', departure: '09:19 AM', halt: '3m', kmFromOrigin: 134 },
      { station: 'Cumilla', arrival: '09:58 AM', departure: '10:02 AM', halt: '4m', kmFromOrigin: 178 },
      { station: 'Laksam', arrival: '10:25 AM', departure: '10:27 AM', halt: '2m', kmFromOrigin: 204 },
      { station: 'Feni', arrival: '10:55 AM', departure: '10:58 AM', halt: '3m', kmFromOrigin: 239 },
      { station: 'Chattogram', arrival: '11:55 AM', departure: 'Destination', halt: '—', kmFromOrigin: 346 },
    ],
  },
  {
    id: 'padma-express',
    number: '759',
    name: 'Padma Express',
    nameBn: 'পদ্মা এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Rajshahi',
    departureTime: '10:45 PM',
    arrivalTime: '04:05 AM',
    duration: '5h 20m',
    distanceKm: 256,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6600 Series',
    coaches: 14,
    image: IMAGES.padmaExpress,
    featuredOnHome: true,
    amenities: ['Sleeper Berths', 'Bangabandhu Bridge Crossing', 'Refreshment Pantry'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1547, availableSeats: 10 },
      { code: 'AC_S', name: 'AC Seat', fare: 1035, availableSeats: 22 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 863, availableSeats: 44 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 450, availableSeats: 84 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '10:45 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '11:08 PM', departure: '11:13 PM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Tangail', arrival: '12:18 AM', departure: '12:20 AM', halt: '2m', kmFromOrigin: 92 },
      { station: 'BBSetu East', arrival: '12:55 AM', departure: '12:57 AM', halt: '2m', kmFromOrigin: 118 },
      { station: 'Ullapara', arrival: '01:36 AM', departure: '01:38 AM', halt: '2m', kmFromOrigin: 154 },
      { station: 'Ishwardi Bypass', arrival: '02:20 AM', departure: '02:22 AM', halt: '2m', kmFromOrigin: 195 },
      { station: 'Natore', arrival: '02:58 AM', departure: '03:00 AM', halt: '2m', kmFromOrigin: 216 },
      { station: 'Rajshahi', arrival: '04:05 AM', departure: 'Destination', halt: '—', kmFromOrigin: 256 },
    ],
  },
  {
    id: 'mohanagar-provati',
    number: '704',
    name: 'Mohanagar Provati',
    nameBn: 'মহানগর প্রভাতী',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Chattogram',
    departureTime: '07:45 AM',
    arrivalTime: '02:00 PM',
    duration: '6h 15m',
    distanceKm: 346,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2900 Series',
    coaches: 15,
    image: IMAGES.mohanagarProvati,
    featuredOnHome: false,
    amenities: ['Daily Morning Departure', 'Catering Service', 'AC Coaches'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1535, availableSeats: 16 },
      { code: 'AC_S', name: 'AC Seat', fare: 1025, availableSeats: 24 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 855, availableSeats: 42 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 450, availableSeats: 80 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '07:45 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Narsingdi', arrival: '08:42 AM', departure: '08:44 AM', halt: '2m', kmFromOrigin: 53 },
      { station: 'Bhairab Bazar', arrival: '09:18 AM', departure: '09:22 AM', halt: '4m', kmFromOrigin: 85 },
      { station: 'Brahmanbaria', arrival: '09:48 AM', departure: '09:51 AM', halt: '3m', kmFromOrigin: 112 },
      { station: 'Akhaura', arrival: '10:14 AM', departure: '10:17 AM', halt: '3m', kmFromOrigin: 134 },
      { station: 'Cumilla', arrival: '10:58 AM', departure: '11:02 AM', halt: '4m', kmFromOrigin: 178 },
      { station: 'Feni', arrival: '12:08 PM', departure: '12:11 PM', halt: '3m', kmFromOrigin: 239 },
      { station: 'Chattogram', arrival: '02:00 PM', departure: 'Destination', halt: '—', kmFromOrigin: 346 },
    ],
  },
  {
    id: 'coxs-bazar-express',
    number: '814',
    name: "Cox's Bazar Express",
    nameBn: 'কক্সবাজার এক্সপ্রেস',
    category: 'Scenic Coastal',
    from: 'Dhaka',
    to: "Cox's Bazar",
    departureTime: '10:30 PM',
    arrivalTime: '07:20 AM',
    duration: '8h 50m',
    distanceKm: 414,
    offDay: 'No Off Day',
    locomotive: 'Hyundai Rotem / LHB High-Speed Rake',
    coaches: 18,
    image: IMAGES.coxsBazar,
    featuredOnHome: true,
    amenities: ['Modern Tourist Coaches', 'Oyster Terminal Arrival', 'Dining Car', 'Reading Lamps'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 2380, availableSeats: 8 },
      { code: 'AC_S', name: 'AC Seat', fare: 1590, availableSeats: 21 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 1325, availableSeats: 42 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 695, availableSeats: 68 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '10:30 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '10:55 PM', departure: '11:00 PM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Cumilla', arrival: '01:05 AM', departure: '01:08 AM', halt: '3m', kmFromOrigin: 178 },
      { station: 'Feni', arrival: '01:55 AM', departure: '01:58 AM', halt: '3m', kmFromOrigin: 239 },
      { station: 'Chattogram', arrival: '03:20 AM', departure: '03:40 AM', halt: '20m', kmFromOrigin: 314 },
      { station: 'Dohazari', arrival: '04:55 AM', departure: '04:57 AM', halt: '2m', kmFromOrigin: 348 },
      { station: 'Chakaria', arrival: '06:12 AM', departure: '06:15 AM', halt: '3m', kmFromOrigin: 384 },
      { station: "Cox's Bazar", arrival: '07:20 AM', departure: 'Destination', halt: '—', kmFromOrigin: 414 },
    ],
  },
  {
    id: 'suborno-express',
    number: '702',
    name: 'Suborno Express',
    nameBn: 'সুবর্ণ এক্সপ্রেস',
    category: 'Non-Stop Express',
    from: 'Chattogram',
    to: 'Dhaka',
    departureTime: '07:30 AM',
    arrivalTime: '12:50 PM',
    duration: '5h 20m',
    distanceKm: 346,
    offDay: 'No Off Day',
    locomotive: 'EMD 3000 Class',
    coaches: 16,
    image: IMAGES.sunriseExpress,
    amenities: ['Non-Stop Flagship', 'Wi-Fi Lounge Access', 'Onboard Pantry'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1450, availableSeats: 12 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 855, availableSeats: 49 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 450, availableSeats: 88 },
    ],
    stops: [
      { station: 'Chattogram', arrival: 'Origin', departure: '07:30 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Feni', arrival: '08:48 AM', departure: '08:50 AM', halt: '2m', kmFromOrigin: 107 },
      { station: 'Cumilla', arrival: '09:42 AM', departure: '09:45 AM', halt: '3m', kmFromOrigin: 168 },
      { station: 'Dhaka Airport', arrival: '12:22 PM', departure: '12:25 PM', halt: '3m', kmFromOrigin: 328 },
      { station: 'Dhaka (Kamalapur)', arrival: '12:50 PM', departure: 'Destination', halt: '—', kmFromOrigin: 346 },
    ],
  },
  {
    id: 'turna-nishitha',
    number: '742',
    name: 'Turna Express',
    nameBn: 'তূর্ণা এক্সপ্রেস',
    category: 'Night Mail',
    from: 'Dhaka',
    to: 'Chattogram',
    departureTime: '11:15 PM',
    arrivalTime: '06:20 AM',
    duration: '7h 05m',
    distanceKm: 346,
    offDay: 'No Off Day',
    locomotive: 'EMD 3000 Class',
    coaches: 18,
    image: IMAGES.sonarBangla,
    amenities: ['Overnight Sleeper', 'Dining Car', 'Security Escort'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1450, availableSeats: 18 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 855, availableSeats: 44 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 450, availableSeats: 92 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '11:15 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Bhairab Bazar', arrival: '12:40 AM', departure: '12:43 AM', halt: '3m', kmFromOrigin: 85 },
      { station: 'Brahmanbaria', arrival: '01:12 AM', departure: '01:15 AM', halt: '3m', kmFromOrigin: 112 },
      { station: 'Akhaura', arrival: '01:40 AM', departure: '01:43 AM', halt: '3m', kmFromOrigin: 134 },
      { station: 'Cumilla', arrival: '02:32 AM', departure: '02:35 AM', halt: '3m', kmFromOrigin: 178 },
      { station: 'Laksam', arrival: '03:04 AM', departure: '03:06 AM', halt: '2m', kmFromOrigin: 204 },
      { station: 'Feni', arrival: '03:45 AM', departure: '03:48 AM', halt: '3m', kmFromOrigin: 239 },
      { station: 'Chattogram', arrival: '06:20 AM', departure: 'Destination', halt: '—', kmFromOrigin: 346 },
    ],
  },
  {
    id: 'parabat-express',
    number: '709',
    name: 'Parabat Express',
    nameBn: 'পারাবত এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Sylhet',
    departureTime: '06:30 AM',
    arrivalTime: '01:00 PM',
    duration: '6h 30m',
    distanceKm: 319,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2900 Series',
    coaches: 15,
    image: IMAGES.mohanagarProvati,
    featuredOnHome: true,
    amenities: ['Tea Garden Panorama', 'Breakfast Service', 'Family Compartments'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1294, availableSeats: 16 },
      { code: 'AC_S', name: 'AC Seat', fare: 863, availableSeats: 20 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 719, availableSeats: 34 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 375, availableSeats: 76 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '06:30 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Bhairab Bazar', arrival: '08:05 AM', departure: '08:08 AM', halt: '3m', kmFromOrigin: 85 },
      { station: 'Brahmanbaria', arrival: '08:38 AM', departure: '08:40 AM', halt: '2m', kmFromOrigin: 112 },
      { station: 'Azampur', arrival: '09:12 AM', departure: '09:14 AM', halt: '2m', kmFromOrigin: 138 },
      { station: 'Nayapara', arrival: '09:58 AM', departure: '10:00 AM', halt: '2m', kmFromOrigin: 176 },
      { station: 'Shaistaganj', arrival: '10:42 AM', departure: '10:45 AM', halt: '3m', kmFromOrigin: 210 },
      { station: 'Sreemangal', arrival: '11:32 AM', departure: '11:36 AM', halt: '4m', kmFromOrigin: 244 },
      { station: 'Kulaura', arrival: '12:12 PM', departure: '12:15 PM', halt: '3m', kmFromOrigin: 276 },
      { station: 'Sylhet', arrival: '01:00 PM', departure: 'Destination', halt: '—', kmFromOrigin: 319 },
    ],
  },
  {
    id: 'chitra-express',
    number: '763',
    name: 'Chitra Express',
    nameBn: 'চিত্রা এক্সপ্রেস',
    category: 'Night Mail',
    from: 'Dhaka',
    to: 'Khulna',
    departureTime: '07:00 PM',
    arrivalTime: '03:40 AM',
    duration: '8h 40m',
    distanceKm: 334,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6500 Series',
    coaches: 14,
    image: IMAGES.sunsetBridge,
    featuredOnHome: true,
    amenities: ['Hardinge Bridge Crossing', 'Private Sleeping Cabins', 'Security Escort'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1520, availableSeats: 11 },
      { code: 'F_BERTH', name: 'First Class Berth', fare: 1015, availableSeats: 19 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 965, availableSeats: 31 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 505, availableSeats: 65 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '07:00 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Tangail', arrival: '08:42 PM', departure: '08:45 PM', halt: '3m', kmFromOrigin: 92 },
      { station: 'Jamtail', arrival: '10:30 PM', departure: '10:33 PM', halt: '3m', kmFromOrigin: 138 },
      { station: 'Ishwardi', arrival: '12:10 AM', departure: '12:20 AM', halt: '10m', kmFromOrigin: 198 },
      { station: 'Chuadanga', arrival: '01:36 AM', departure: '01:39 AM', halt: '3m', kmFromOrigin: 244 },
      { station: 'Jashore', arrival: '02:35 AM', departure: '02:38 AM', halt: '3m', kmFromOrigin: 282 },
      { station: 'Khulna', arrival: '03:40 AM', departure: 'Destination', halt: '—', kmFromOrigin: 334 },
    ],
  },
  {
    id: 'rangpur-express',
    number: '771',
    name: 'Rangpur Express',
    nameBn: 'রংপুর এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Rangpur',
    departureTime: '09:10 AM',
    arrivalTime: '07:00 PM',
    duration: '9h 50m',
    distanceKm: 378,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6600 Series',
    coaches: 14,
    image: IMAGES.padmaExpress,
    featuredOnHome: true,
    amenities: ['Northern Corridor Express', 'AC Sleeper Cabins', 'Dining Car'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 2013, availableSeats: 13 },
      { code: 'AC_S', name: 'AC Seat', fare: 1346, availableSeats: 18 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 1122, availableSeats: 37 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 585, availableSeats: 78 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '09:10 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '09:35 AM', departure: '09:40 AM', halt: '5m', kmFromOrigin: 18 },
      { station: 'BBSetu East', arrival: '11:45 AM', departure: '11:48 AM', halt: '3m', kmFromOrigin: 118 },
      { station: 'Natore', arrival: '01:48 PM', departure: '01:51 PM', halt: '3m', kmFromOrigin: 216 },
      { station: 'Santahar', arrival: '02:55 PM', departure: '03:00 PM', halt: '5m', kmFromOrigin: 258 },
      { station: 'Bogura', arrival: '03:46 PM', departure: '03:50 PM', halt: '4m', kmFromOrigin: 292 },
      { station: 'Gaibandha', arrival: '05:18 PM', departure: '05:21 PM', halt: '3m', kmFromOrigin: 336 },
      { station: 'Rangpur', arrival: '07:00 PM', departure: 'Destination', halt: '—', kmFromOrigin: 378 },
    ],
  },
  {
    id: 'parjotak-express',
    number: '816',
    name: 'Parjotak Express',
    nameBn: 'পর্যটক এক্সপ্রেস',
    category: 'Scenic Coastal',
    from: "Cox's Bazar",
    to: 'Dhaka',
    departureTime: '08:00 PM',
    arrivalTime: '04:30 AM',
    duration: '8h 30m',
    distanceKm: 414,
    offDay: 'No Off Day',
    locomotive: 'Hyundai Rotem / LHB High-Speed Rake',
    coaches: 18,
    image: IMAGES.coxsBazar,
    amenities: ['Tourist Express', 'Panoramic Windows', 'Fresh Pantry Meals'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1725, availableSeats: 9 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 1105, availableSeats: 31 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 695, availableSeats: 62 },
    ],
    stops: [
      { station: "Cox's Bazar", arrival: 'Origin', departure: '08:00 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Chattogram', arrival: '10:50 PM', departure: '11:15 PM', halt: '25m', kmFromOrigin: 100 },
      { station: 'Feni', arrival: '12:38 AM', departure: '12:40 AM', halt: '2m', kmFromOrigin: 175 },
      { station: 'Cumilla', arrival: '01:28 AM', departure: '01:30 AM', halt: '2m', kmFromOrigin: 236 },
      { station: 'Dhaka Airport', arrival: '03:55 AM', departure: '04:00 AM', halt: '5m', kmFromOrigin: 396 },
      { station: 'Dhaka (Kamalapur)', arrival: '04:30 AM', departure: 'Destination', halt: '—', kmFromOrigin: 414 },
    ],
  },
  {
    id: 'silk-city-express',
    number: '753',
    name: 'Silk City Express',
    nameBn: 'সিল্ক সিটি এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Rajshahi',
    departureTime: '02:30 PM',
    arrivalTime: '08:20 PM',
    duration: '5h 50m',
    distanceKm: 256,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6600 Series',
    coaches: 14,
    image: IMAGES.padmaExpress,
    amenities: ['Daytime Padma Views', 'AC Chair Coaches', 'Onboard Snacks'],
    classes: [
      { code: 'AC_S', name: 'AC Seat', fare: 870, availableSeats: 24 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 725, availableSeats: 48 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 380, availableSeats: 90 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '02:30 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Gazipur (Joydebpur)', arrival: '03:18 PM', departure: '03:20 PM', halt: '2m', kmFromOrigin: 34 },
      { station: 'Tangail', arrival: '04:12 PM', departure: '04:14 PM', halt: '2m', kmFromOrigin: 92 },
      { station: 'BBSetu East', arrival: '04:50 PM', departure: '04:52 PM', halt: '2m', kmFromOrigin: 118 },
      { station: 'Ishwardi Bypass', arrival: '06:28 PM', departure: '06:30 PM', halt: '2m', kmFromOrigin: 195 },
      { station: 'Rajshahi', arrival: '08:20 PM', departure: 'Destination', halt: '—', kmFromOrigin: 256 },
    ],
  },
  {
    id: 'sonargaon-shuttle',
    number: '741',
    name: 'Sonargaon Heritage Link',
    nameBn: 'সোনারগাঁও হেরিটেজ লিংক',
    category: 'Scenic Coastal',
    from: 'Dhaka',
    to: 'Sonargaon',
    departureTime: '08:15 AM',
    arrivalTime: '09:45 AM',
    duration: '1h 30m',
    distanceKm: 42,
    offDay: 'No Off Day',
    locomotive: 'DEMU Modern Commuter',
    coaches: 8,
    image: IMAGES.sunriseExpress,
    amenities: ['Weekend Heritage Tour', 'Panoramic Windows', 'Express Boarding'],
    classes: [
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 280, availableSeats: 42 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 140, availableSeats: 110 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '08:15 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Gandaria', arrival: '08:30 AM', departure: '08:32 AM', halt: '2m', kmFromOrigin: 6 },
      { station: 'Chashara', arrival: '09:05 AM', departure: '09:07 AM', halt: '2m', kmFromOrigin: 18 },
      { station: 'Narayanganj', arrival: '09:18 AM', departure: '09:20 AM', halt: '2m', kmFromOrigin: 22 },
      { station: 'Sonargaon', arrival: '09:45 AM', departure: 'Destination', halt: '—', kmFromOrigin: 42 },
    ],
  },
  {
    id: 'ekota-express',
    number: '705',
    name: 'Ekota Express',
    nameBn: 'একতা এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Panchagarh',
    departureTime: '10:15 AM',
    arrivalTime: '09:00 PM',
    duration: '10h 45m',
    distanceKm: 492,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6600 Series',
    coaches: 15,
    image: IMAGES.padmaExpress,
    amenities: ['Northern Flagship', 'AC Sleeper Berths', 'Dining Car'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1940, availableSeats: 10 },
      { code: 'AC_S', name: 'AC Seat', fare: 1295, availableSeats: 22 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 1150, availableSeats: 40 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 605, availableSeats: 82 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '10:15 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '10:38 AM', departure: '10:43 AM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Gazipur (Joydebpur)', arrival: '11:08 AM', departure: '11:10 AM', halt: '2m', kmFromOrigin: 34 },
      { station: 'Tangail', arrival: '12:04 PM', departure: '12:06 PM', halt: '2m', kmFromOrigin: 92 },
      { station: 'BBSetu East', arrival: '12:40 PM', departure: '12:42 PM', halt: '2m', kmFromOrigin: 118 },
      { station: 'Ullapara', arrival: '01:25 PM', departure: '01:28 PM', halt: '3m', kmFromOrigin: 154 },
      { station: 'Santahar', arrival: '03:05 PM', departure: '03:12 PM', halt: '7m', kmFromOrigin: 258 },
      { station: 'Parbatipur', arrival: '05:18 PM', departure: '05:28 PM', halt: '10m', kmFromOrigin: 356 },
      { station: 'Saidpur', arrival: '05:54 PM', departure: '05:57 PM', halt: '3m', kmFromOrigin: 378 },
      { station: 'Dinajpur', arrival: '06:55 PM', departure: '07:03 PM', halt: '8m', kmFromOrigin: 416 },
      { station: 'Panchagarh', arrival: '09:00 PM', departure: 'Destination', halt: '—', kmFromOrigin: 492 },
    ],
  },
  {
    id: 'benapole-express',
    number: '795',
    name: 'Benapole Express',
    nameBn: 'বেনাপোল এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Benapole',
    departureTime: '11:45 PM',
    arrivalTime: '07:15 AM',
    duration: '7h 30m',
    distanceKm: 288,
    offDay: 'No Off Day',
    locomotive: 'Padma Rail Link Broad-Gauge',
    coaches: 14,
    image: IMAGES.sunsetBridge,
    amenities: ['Padma Bridge Rail Link', 'Border Express', 'AC Sleeper Cabins'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1480, availableSeats: 12 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 955, availableSeats: 36 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 500, availableSeats: 74 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '11:45 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Bhanga', arrival: '12:55 AM', departure: '12:58 AM', halt: '3m', kmFromOrigin: 78 },
      { station: 'Faridpur', arrival: '01:36 AM', departure: '01:39 AM', halt: '3m', kmFromOrigin: 108 },
      { station: 'Rajbari', arrival: '02:14 AM', departure: '02:20 AM', halt: '6m', kmFromOrigin: 138 },
      { station: 'Kushtia Court', arrival: '03:45 AM', departure: '03:48 AM', halt: '3m', kmFromOrigin: 192 },
      { station: 'Jashore', arrival: '06:02 AM', departure: '06:06 AM', halt: '4m', kmFromOrigin: 252 },
      { station: 'Benapole', arrival: '07:15 AM', departure: 'Destination', halt: '—', kmFromOrigin: 288 },
    ],
  },
  {
    id: 'upakul-express',
    number: '712',
    name: 'Upakul Express',
    nameBn: 'উপকূল এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Noakhali',
    departureTime: '03:10 PM',
    arrivalTime: '08:40 PM',
    duration: '5h 30m',
    distanceKm: 224,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2900 Series',
    coaches: 14,
    image: IMAGES.sonarBangla,
    amenities: ['Coastal Delta Route', 'AC Chair Coaches', 'Onboard Pantry'],
    classes: [
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 585, availableSeats: 39 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 305, availableSeats: 78 },
      { code: 'SHOVON', name: 'Shovon', fare: 255, availableSeats: 96 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '03:10 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '03:32 PM', departure: '03:37 PM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Narsingdi', arrival: '04:22 PM', departure: '04:24 PM', halt: '2m', kmFromOrigin: 53 },
      { station: 'Bhairab Bazar', arrival: '05:00 PM', departure: '05:03 PM', halt: '3m', kmFromOrigin: 85 },
      { station: 'Brahmanbaria', arrival: '05:32 PM', departure: '05:35 PM', halt: '3m', kmFromOrigin: 112 },
      { station: 'Akhaura', arrival: '06:00 PM', departure: '06:03 PM', halt: '3m', kmFromOrigin: 134 },
      { station: 'Cumilla', arrival: '06:48 PM', departure: '06:51 PM', halt: '3m', kmFromOrigin: 178 },
      { station: 'Laksam', arrival: '07:20 PM', departure: '07:25 PM', halt: '5m', kmFromOrigin: 204 },
      { station: 'Noakhali', arrival: '08:40 PM', departure: 'Destination', halt: '—', kmFromOrigin: 224 },
    ],
  },
  {
    id: 'tista-express',
    number: '707',
    name: 'Tista Express',
    nameBn: 'তিস্তা এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Jamalpur',
    departureTime: '07:30 AM',
    arrivalTime: '11:40 AM',
    duration: '4h 10m',
    distanceKm: 178,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2900 Series',
    coaches: 14,
    image: IMAGES.mohanagarProvati,
    amenities: ['Morning Brahmaputra Express', 'AC Chair Coaches', 'Refreshments'],
    classes: [
      { code: 'AC_S', name: 'AC Seat', fare: 575, availableSeats: 20 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 480, availableSeats: 42 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 250, availableSeats: 88 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '07:30 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '07:52 AM', departure: '07:57 AM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Gazipur (Joydebpur)', arrival: '08:22 AM', departure: '08:25 AM', halt: '3m', kmFromOrigin: 34 },
      { station: 'Mymensingh', arrival: '10:25 AM', departure: '10:30 AM', halt: '5m', kmFromOrigin: 123 },
      { station: 'Jamalpur', arrival: '11:40 AM', departure: 'Destination', halt: '—', kmFromOrigin: 178 },
    ],
  },
  {
    id: 'haor-express',
    number: '777',
    name: 'Haor Express',
    nameBn: 'হাওর এক্সপ্রেস',
    category: 'Night Mail',
    from: 'Dhaka',
    to: 'Netrokona',
    departureTime: '10:15 PM',
    arrivalTime: '02:45 AM',
    duration: '4h 30m',
    distanceKm: 164,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2900 Series',
    coaches: 12,
    image: IMAGES.mohanagarProvati,
    amenities: ['Haor Wetland Gateway', 'AC Berths', 'Family Cabins'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 865, availableSeats: 14 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 490, availableSeats: 38 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 255, availableSeats: 76 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '10:15 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '10:38 PM', departure: '10:42 PM', halt: '4m', kmFromOrigin: 18 },
      { station: 'Gazipur (Joydebpur)', arrival: '11:10 PM', departure: '11:13 PM', halt: '3m', kmFromOrigin: 34 },
      { station: 'Mymensingh', arrival: '01:20 AM', departure: '01:28 AM', halt: '8m', kmFromOrigin: 123 },
      { station: 'Netrokona', arrival: '02:45 AM', departure: 'Destination', halt: '—', kmFromOrigin: 164 },
    ],
  },
  {
    id: 'egarosindhur-express',
    number: '737',
    name: 'Egarosindhur Provati',
    nameBn: 'এগারোসিন্ধুর প্রভাতী',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Kishoreganj',
    departureTime: '07:15 AM',
    arrivalTime: '11:05 AM',
    duration: '3h 50m',
    distanceKm: 148,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2700 Series',
    coaches: 12,
    image: IMAGES.sunriseExpress,
    amenities: ['Historic Morning Run', 'Snigdha Coaches', 'Tea Service'],
    classes: [
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 430, availableSeats: 36 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 225, availableSeats: 84 },
      { code: 'SHOVON', name: 'Shovon', fare: 190, availableSeats: 102 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '07:15 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '07:38 AM', departure: '07:42 AM', halt: '4m', kmFromOrigin: 18 },
      { station: 'Narsingdi', arrival: '08:30 AM', departure: '08:33 AM', halt: '3m', kmFromOrigin: 53 },
      { station: 'Bhairab Bazar', arrival: '09:18 AM', departure: '09:28 AM', halt: '10m', kmFromOrigin: 85 },
      { station: 'Kishoreganj', arrival: '11:05 AM', departure: 'Destination', halt: '—', kmFromOrigin: 148 },
    ],
  },
  {
    id: 'kurigram-express',
    number: '797',
    name: 'Kurigram Express',
    nameBn: 'কুড়িগ্রাম এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Kurigram',
    departureTime: '08:00 PM',
    arrivalTime: '05:45 AM',
    duration: '9h 45m',
    distanceKm: 416,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6600 Series',
    coaches: 14,
    image: IMAGES.padmaExpress,
    amenities: ['Northernmost Express', 'Sleeper Berths', 'Dining Car'],
    classes: [
      { code: 'AC_B', name: 'AC Berth', fare: 1790, availableSeats: 12 },
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 1120, availableSeats: 38 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 580, availableSeats: 80 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '08:00 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Cantonment', arrival: '08:22 PM', departure: '08:25 PM', halt: '3m', kmFromOrigin: 14 },
      { station: 'BBSetu East', arrival: '10:35 PM', departure: '10:38 PM', halt: '3m', kmFromOrigin: 118 },
      { station: 'Santahar', arrival: '01:05 AM', departure: '01:12 AM', halt: '7m', kmFromOrigin: 258 },
      { station: 'Bogura', arrival: '01:58 AM', departure: '02:02 AM', halt: '4m', kmFromOrigin: 292 },
      { station: 'Gaibandha', arrival: '03:24 AM', departure: '03:27 AM', halt: '3m', kmFromOrigin: 336 },
      { station: 'Rangpur', arrival: '04:42 AM', departure: '04:46 AM', halt: '4m', kmFromOrigin: 378 },
      { station: 'Lalmonirhat', arrival: '05:15 AM', departure: '05:18 AM', halt: '3m', kmFromOrigin: 396 },
      { station: 'Kurigram', arrival: '05:45 AM', departure: 'Destination', halt: '—', kmFromOrigin: 416 },
    ],
  },
  {
    id: 'banalata-express',
    number: '791',
    name: 'Banalata Express',
    nameBn: 'বনলতা এক্সপ্রেস',
    category: 'Non-Stop Express',
    from: 'Dhaka',
    to: 'Chapainawabganj',
    departureTime: '01:30 PM',
    arrivalTime: '07:15 PM',
    duration: '5h 45m',
    distanceKm: 304,
    offDay: 'No Off Day',
    locomotive: 'Indonesian Modern Broad-Gauge',
    coaches: 12,
    image: IMAGES.padmaExpress,
    amenities: ['Non-Stop to Rajshahi', 'Mango Country Express', 'Complimentary Snack'],
    classes: [
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 810, availableSeats: 44 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 425, availableSeats: 86 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '01:30 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Dhaka Airport', arrival: '01:52 PM', departure: '01:57 PM', halt: '5m', kmFromOrigin: 18 },
      { station: 'Rajshahi', arrival: '06:00 PM', departure: '06:10 PM', halt: '10m', kmFromOrigin: 256 },
      { station: 'Chapainawabganj', arrival: '07:15 PM', departure: 'Destination', halt: '—', kmFromOrigin: 304 },
    ],
  },
  {
    id: 'tungipara-express',
    number: '783',
    name: 'Tungipara Express',
    nameBn: 'টুঙ্গিপাড়া এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Dhaka',
    to: 'Gopalganj',
    departureTime: '08:40 AM',
    arrivalTime: '11:50 AM',
    duration: '3h 10m',
    distanceKm: 158,
    offDay: 'No Off Day',
    locomotive: 'Broad-Gauge 6500 Series',
    coaches: 10,
    image: IMAGES.sunsetBridge,
    amenities: ['Padma Bridge Crossing', 'AC Chair Coaches', 'Panoramic Windows'],
    classes: [
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 510, availableSeats: 34 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 265, availableSeats: 78 },
    ],
    stops: [
      { station: 'Dhaka (Kamalapur)', arrival: 'Origin', departure: '08:40 AM', halt: '—', kmFromOrigin: 0 },
      { station: 'Bhanga', arrival: '09:50 AM', departure: '09:54 AM', halt: '4m', kmFromOrigin: 78 },
      { station: 'Gopalganj', arrival: '11:50 AM', departure: 'Destination', halt: '—', kmFromOrigin: 158 },
    ],
  },
  {
    id: 'meghna-express',
    number: '729',
    name: 'Meghna Express',
    nameBn: 'মেঘনা এক্সপ্রেস',
    category: 'Intercity Express',
    from: 'Chattogram',
    to: 'Chandpur',
    departureTime: '05:15 PM',
    arrivalTime: '09:25 PM',
    duration: '4h 10m',
    distanceKm: 174,
    offDay: 'No Off Day',
    locomotive: 'Meter-Gauge 2900 Series',
    coaches: 12,
    image: IMAGES.sonarBangla,
    amenities: ['Evening River Port Link', 'Launch Terminal Access', 'Tea Pantry'],
    classes: [
      { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 440, availableSeats: 32 },
      { code: 'S_CHAIR', name: 'Shovon Chair', fare: 230, availableSeats: 72 },
      { code: 'SHOVON', name: 'Shovon', fare: 195, availableSeats: 96 },
    ],
    stops: [
      { station: 'Chattogram', arrival: 'Origin', departure: '05:15 PM', halt: '—', kmFromOrigin: 0 },
      { station: 'Feni', arrival: '06:42 PM', departure: '06:46 PM', halt: '4m', kmFromOrigin: 107 },
      { station: 'Laksam', arrival: '07:45 PM', departure: '07:52 PM', halt: '7m', kmFromOrigin: 142 },
      { station: 'Chandpur', arrival: '09:25 PM', departure: 'Destination', halt: '—', kmFromOrigin: 174 },
    ],
  },
];

export const RAILWAY_HISTORY_MILESTONES = [
  {
    year: '1862',
    yearBn: '১৮৬২',
    title: 'First Steel Track Laid',
    titleBn: 'প্রথম স্টিলের রেললাইন স্থাপন',
    subtitle: 'Darshana — Jagati (53 km)',
    subtitleBn: 'দর্শনা — জগতি (৫৩ কিমি)',
    description:
      'Eastern Bengal Railway inaugurated the first broad-gauge railway line in the region on 15 November 1862, connecting Kushtia to Kolkata.',
    descriptionBn:
      '১৮৬২ সালের ১৫ নভেম্বর ইস্টার্ন বেঙ্গল রেলওয়ে কুষ্টিয়ার জগতি থেকে দর্শনা পর্যন্ত এই অঞ্চলের প্রথম ব্রডগেজ রেলপথ চালু করে।',
  },
  {
    year: '1915',
    yearBn: '১৯১৫',
    title: 'Hardinge Bridge Opens',
    titleBn: 'হার্ডিঞ্জ ব্রিজ উদ্বোধন',
    subtitle: '1.8 km Steel Truss Marvel',
    subtitleBn: '১.৮ কিমি ঐতিহাসিক স্টিল সেতু',
    description:
      'Spanning the mighty Padma River at Paksey, this iconic 15-span steel truss bridge unified northern and southern rail corridors.',
    descriptionBn:
      'পাকশীতে পদ্মা নদীর ওপর নির্মিত ১৫ স্প্যানের এই ঐতিহাসিক সেতু উত্তর ও দক্ষিণবঙ্গের রেল যোগাযোগকে একত্রিত করে।',
  },
  {
    year: '1971',
    yearBn: '১৯৭১',
    title: 'Birth of Bangladesh Railway',
    titleBn: 'বাংলাদেশ রেলওয়ের জন্ম',
    subtitle: 'National Rail Network',
    subtitleBn: 'জাতীয় রেলওয়ে নেটওয়ার্ক',
    description:
      'Following independence, the national network was rebuilt and dedicated to connecting every district and revitalizing commerce.',
    descriptionBn:
      'মহান স্বাধীনতার পর দেশের প্রতিটি জেলা ও বাণিজ্যিক কেন্দ্রকে যুক্ত করতে জাতীয় রেল নেটওয়ার্ক পুনর্গঠন করা হয়।',
  },
  {
    year: '2023',
    yearBn: '২০২৩',
    title: 'Padma Rail Link & Cox’s Bazar',
    titleBn: 'পদ্মা রেল লিংক ও কক্সবাজার',
    subtitle: 'Oyster Terminal Era',
    subtitleBn: 'আধুনিক উপকূলীয় রেল যুগ',
    description:
      'Inauguration of the Dhaka–Cox’s Bazar scenic rail line and Padma Bridge rail link ushered in modern tourist coaches and non-stop expresses.',
    descriptionBn:
      'ঢাকা–কক্সবাজার পর্যটন রেললাইন এবং পদ্মা সেতু রেল সংযোগ চালুর মাধ্যমে আধুনিক ট্যুরিস্ট কোচ ও নন-স্টপ এক্সপ্রেস যুগ শুরু হয়।',
  },
];

export const FAQS = [
  {
    question: 'How early can I book intercity train tickets online?',
    questionBn: 'যাত্রার কতদিন আগে অনলাইনে আন্তঃনগর ট্রেনের টিকিট বুক করা যায়?',
    answer:
      'Tickets for all Bangladesh Railway intercity trains are released up to 7 days prior to the journey date starting at 8:00 AM.',
    answerBn:
      'বাংলাদেশ রেলওয়ের সকল আন্তঃনগর ট্রেনের টিকিট যাত্রার তারিখের সর্বোচ্চ ৭ দিন আগে সকাল ৮:০০টা থেকে অনলাইনে বুক করা যায়।',
  },
  {
    question: 'What documents do I need while boarding with an e-ticket?',
    questionBn: 'ই-টিকিট নিয়ে ট্রেনে ওঠার সময় কী কী কাগজপত্র সাথে রাখতে হবে?',
    answer:
      'Carry either a printed copy or digital PDF/QR pass of your e-ticket along with a valid National ID (NID), Birth Certificate, or Passport matching the passenger name.',
    answerBn:
      'যাত্রীর নামের সাথে মিল রেখে প্রিন্ট করা কপি অথবা ডিজিটাল QR/PDF ই-টিকিট এবং মূল জাতীয় পরিচয়পত্র (NID), জন্ম নিবন্ধন বা পাসপোর্ট সাথে রাখতে হবে।',
  },
  {
    question: 'How many seats can be reserved in a single booking?',
    questionBn: 'একটি বুকিংয়ে সর্বোচ্চ কয়টি আসন রিজার্ভ করা যায়?',
    answer:
      'A single passenger account can reserve up to 5 seats per journey across any available coach class.',
    answerBn:
      'একটি যাত্রী অ্যাকাউন্ট থেকে এক যাত্রায় যেকোনো শ্রেণির কোচে সর্বোচ্চ ৫টি আসন বুক করা যায়।',
  },
  {
    question: 'What is the refund policy for cancelled train tickets?',
    questionBn: 'টিকিট বাতিল করলে রিফান্ড নীতিমালা কী?',
    answer:
      'Confirmed e-tickets cancelled from your Passenger Dashboard before departure receive an automatic 85% fare refund directly to your payment method.',
    answerBn:
      'যাত্রা শুরুর আগে প্যাসেঞ্জার ড্যাশবোর্ড থেকে কনফার্মড টিকিট বাতিল করলে ৮৫% ভাড়া স্বয়ংক্রিয়ভাবে আপনার পেমেন্ট মাধ্যমে ফেরত দেওয়া হয়।',
  },
];

export interface PopularCorridorFare {
  id: string;
  from: string;
  to: string;
  distanceKm: number;
  duration: string;
  durationBn: string;
  trains: string;
  trainsBn: string;
  fares: {
    S_CHAIR: number;
    SNIGDHA: number;
    AC_S: number;
    AC_B: number;
  };
}

export const POPULAR_CORRIDORS: PopularCorridorFare[] = [
  {
    id: 'dhaka-ctg',
    from: 'Dhaka',
    to: 'Chattogram',
    distanceKm: 346,
    duration: '4h 55m – 6h 15m',
    durationBn: '৪ ঘণ্টা ৫৫ মি. – ৬ ঘণ্টা ১৫ মি.',
    trains: 'Sonar Bangla, Suborno, Turna, Mohanagar',
    trainsBn: 'সোনার বাংলা, সুবর্ণ, তূর্ণা, মহানগর',
    fares: { S_CHAIR: 450, SNIGDHA: 855, AC_S: 1025, AC_B: 1535 },
  },
  {
    id: 'dhaka-cox',
    from: 'Dhaka',
    to: "Cox's Bazar",
    distanceKm: 414,
    duration: '8h 30m – 8h 50m',
    durationBn: '৮ ঘণ্টা ৩০ মি. – ৮ ঘণ্টা ৫০ মি.',
    trains: "Cox's Bazar Express, Parjotak Express",
    trainsBn: 'কক্সবাজার এক্সপ্রেস, পর্যটক এক্সপ্রেস',
    fares: { S_CHAIR: 695, SNIGDHA: 1325, AC_S: 1590, AC_B: 2380 },
  },
  {
    id: 'dhaka-syl',
    from: 'Dhaka',
    to: 'Sylhet',
    distanceKm: 319,
    duration: '6h 30m – 7h 15m',
    durationBn: '৬ ঘণ্টা ৩০ মি. – ৭ ঘণ্টা ১৫ মি.',
    trains: 'Parabat, Jayantika, Upaban, Kalni',
    trainsBn: 'পারাবত, জয়ন্তিকা, উপবন, কালনী',
    fares: { S_CHAIR: 375, SNIGDHA: 719, AC_S: 863, AC_B: 1294 },
  },
  {
    id: 'dhaka-raj',
    from: 'Dhaka',
    to: 'Rajshahi',
    distanceKm: 256,
    duration: '4h 30m – 5h 50m',
    durationBn: '৪ ঘণ্টা ৩০ মি. – ৫ ঘণ্টা ৫০ মি.',
    trains: 'Banalata, Padma, Silk City, Dhumketu',
    trainsBn: 'বনলতা, পদ্মা, সিল্ক সিটি, ধূমকেতু',
    fares: { S_CHAIR: 450, SNIGDHA: 863, AC_S: 1035, AC_B: 1547 },
  },
  {
    id: 'dhaka-khl',
    from: 'Dhaka',
    to: 'Khulna',
    distanceKm: 334,
    duration: '7h 30m – 8h 40m',
    durationBn: '৭ ঘণ্টা ৩০ মি. – ৮ ঘণ্টা ৪০ মি.',
    trains: 'Chitra Express, Sundarban Express',
    trainsBn: 'চিত্রা এক্সপ্রেস, সুন্দরবন এক্সপ্রেস',
    fares: { S_CHAIR: 505, SNIGDHA: 965, AC_S: 1155, AC_B: 1520 },
  },
  {
    id: 'dhaka-rng',
    from: 'Dhaka',
    to: 'Rangpur',
    distanceKm: 378,
    duration: '9h 20m – 9h 50m',
    durationBn: '৯ ঘণ্টা ২০ মি. – ৯ ঘণ্টা ৫০ মি.',
    trains: 'Rangpur Express, Kurigram Express',
    trainsBn: 'রংপুর এক্সপ্রেস, কুড়িগ্রাম এক্সপ্রেস',
    fares: { S_CHAIR: 585, SNIGDHA: 1122, AC_S: 1346, AC_B: 2013 },
  },
];

export interface PopularRouteCard {
  id: string;
  from: string;
  to: string;
  tag: string;
  tagBn: string;
  distanceKm: number;
  duration: string;
  startingFare: number;
  dailyDepartures: number;
  highlights: string;
  highlightsBn: string;
  featuredTrainId: string;
  image: string;
}

export const POPULAR_ROUTES: PopularRouteCard[] = [
  {
    id: 'route-dhaka-ctg',
    from: 'Dhaka',
    to: 'Chattogram',
    tag: 'Eastern Port Corridor',
    tagBn: 'পূর্বাঞ্চলীয় বন্দর করিডোর',
    distanceKm: 346,
    duration: '4h 55m',
    startingFare: 450,
    dailyDepartures: 6,
    highlights: 'Sonar Bangla, Suborno, Mohanagar & Turna Expresses',
    highlightsBn: 'সোনার বাংলা, সুবর্ণ, মহানগর ও তূর্ণা এক্সপ্রেস',
    featuredTrainId: 'sonar-bangla',
    image: IMAGES.sonarBangla,
  },
  {
    id: 'route-dhaka-syl',
    from: 'Dhaka',
    to: 'Sylhet',
    tag: 'Surma Valley Tea Route',
    tagBn: 'সুরমা উপত্যকা ও চা বাগান রুট',
    distanceKm: 319,
    duration: '6h 30m',
    startingFare: 375,
    dailyDepartures: 4,
    highlights: 'Scenic Sreemangal hills & tea gardens aboard Parabat Express',
    highlightsBn: 'পারাবত এক্সপ্রেসে শ্রীমঙ্গলের সবুজ পাহাড় ও চা বাগান',
    featuredTrainId: 'parabat-express',
    image: IMAGES.mohanagarProvati,
  },
  {
    id: 'route-dhaka-raj',
    from: 'Dhaka',
    to: 'Rajshahi',
    tag: 'Padma Broad-Gauge',
    tagBn: 'পদ্মা ব্রড-গেজ করিডোর',
    distanceKm: 256,
    duration: '5h 20m',
    startingFare: 380,
    dailyDepartures: 4,
    highlights: 'Padma, Silk City & Banalata Express across Jamuna Rail Bridge',
    highlightsBn: 'যমুনা রেল সেতু হয়ে পদ্মা, সিল্ক সিটি ও বনলতা এক্সপ্রেস',
    featuredTrainId: 'padma-express',
    image: IMAGES.padmaExpress,
  },
  {
    id: 'route-dhaka-khl',
    from: 'Dhaka',
    to: 'Khulna',
    tag: 'Sundarbans Gateway',
    tagBn: 'সুন্দরবন গেটওয়ে',
    distanceKm: 334,
    duration: '8h 40m',
    startingFare: 505,
    dailyDepartures: 2,
    highlights: 'Historic Hardinge Bridge crossing on Chitra Express',
    highlightsBn: 'চিত্রা এক্সপ্রেসে ঐতিহাসিক হার্ডিঞ্জ ব্রিজ অতিক্রম',
    featuredTrainId: 'chitra-express',
    image: IMAGES.sunsetBridge,
  },
  {
    id: 'route-dhaka-rng',
    from: 'Dhaka',
    to: 'Rangpur',
    tag: 'Northern Teesta Line',
    tagBn: 'উত্তরাঞ্চলীয় তিস্তা লাইন',
    distanceKm: 378,
    duration: '9h 50m',
    startingFare: 585,
    dailyDepartures: 2,
    highlights: 'Direct intercity sleeper & AC cabins to Rangpur Division',
    highlightsBn: 'রংপুর বিভাগে সরাসরি আন্তঃনগর স্লিপার ও এসি কেবিন',
    featuredTrainId: 'rangpur-express',
    image: IMAGES.padmaExpress,
  },
  {
    id: 'route-dhaka-cox',
    from: 'Dhaka',
    to: "Cox's Bazar",
    tag: 'Oyster Coastal Express',
    tagBn: 'উপকূলীয় পর্যটন এক্সপ্রেস',
    distanceKm: 414,
    duration: '8h 50m',
    startingFare: 695,
    dailyDepartures: 2,
    highlights: 'Modern LHB tourist coaches direct to Oyster Terminal',
    highlightsBn: 'আধুনিক ট্যুরিস্ট কোচে সরাসরি কক্সবাজার ঝিনুক টার্মিনালে',
    featuredTrainId: 'coxs-bazar-express',
    image: IMAGES.coxsBazar,
  },
];

const STATION_BN_MAP: Record<string, string> = {
  'Dhaka (Kamalapur)': 'ঢাকা (কমলাপুর)',
  Dhaka: 'ঢাকা',
  'Dhaka Airport': 'ঢাকা বিমানবন্দর',
  'Dhaka Cantonment': 'ঢাকা ক্যান্টনমেন্ট',
  Chattogram: 'চট্টগ্রাম',
  "Cox's Bazar": 'কক্সবাজার',
  Cumilla: 'কুমিল্লা',
  Sylhet: 'সিলেট',
  Rajshahi: 'রাজশাহী',
  Khulna: 'খুলনা',
  Rangpur: 'রংপুর',
  Bogura: 'বগুড়া',
  Sreemangal: 'শ্রীমঙ্গল',
  Brahmanbaria: 'ব্রাহ্মণবাড়িয়া',
  Feni: 'ফেনী',
  Akhaura: 'আখাউড়া',
  Azampur: 'আজমপুর',
  'Bhairab Bazar': 'ভৈরব বাজার',
  Bhanga: 'ভাঙ্গা',
  Benapole: 'বেনাপোল',
  'BBSetu East': 'ব.ব.সেতু পূর্ব',
  Chakaria: 'চকরিয়া',
  Chandpur: 'চাঁদপুর',
  Chapainawabganj: 'চাঁপাইনবাবগঞ্জ',
  Chashara: 'চাষাড়া',
  Chuadanga: 'চুয়াডাঙ্গা',
  Dinajpur: 'দিনাজপুর',
  Dohazari: 'দোহাজারী',
  Faridpur: 'ফরিদপুর',
  Gaibandha: 'গাইবান্ধা',
  Gandaria: 'গেন্ডারিয়া',
  'Gazipur (Joydebpur)': 'গাজীপুর (জয়দেবপুর)',
  Gopalganj: 'গোপালগঞ্জ',
  Ishwardi: 'ঈশ্বরদী',
  'Ishwardi Bypass': 'ঈশ্বরদী বাইপাস',
  Jamalpur: 'জামালপুর',
  Jamtail: 'জামতৈল',
  Jashore: 'যশোর',
  Kishoreganj: 'কিশোরগঞ্জ',
  Kulaura: 'কুলাউড়া',
  Kurigram: 'কুড়িগ্রাম',
  'Kushtia Court': 'কুষ্টিয়া কোর্ট',
  Laksam: 'লাকসাম',
  Lalmonirhat: 'লালমনিরহাট',
  Mymensingh: 'ময়মনসিংহ',
  Narayanganj: 'নারায়ণগঞ্জ',
  Narsingdi: 'নরসিংদী',
  Natore: 'নাটোর',
  Nayapara: 'নয়াপাড়া',
  Netrokona: 'নেত্রকোনা',
  Noakhali: 'নোয়াখালী',
  Panchagarh: 'পঞ্চগড়',
  Parbatipur: 'পার্বতীপুর',
  Rajbari: 'রাজবাড়ী',
  Saidpur: 'সৈয়দপুর',
  Santahar: 'সান্তাহার',
  Shaistaganj: 'শায়েস্তাগঞ্জ',
  Sonargaon: 'সোনারগাঁও',
  Tangail: 'টাঙ্গাইল',
  Ullapara: 'উল্লাপাড়া',
};

const CATEGORY_BN_MAP: Record<string, string> = {
  'Non-Stop Express': 'নন-স্টপ এক্সপ্রেস',
  'Intercity Express': 'আন্তঃনগর এক্সপ্রেস',
  'Scenic Coastal': 'উপকূলীয় পর্যটন এক্সপ্রেস',
  'Night Mail': 'নাইট মেইল',
};

const DAY_BN_MAP: Record<string, string> = {
  Saturday: 'শনিবার',
  Sunday: 'রবিবার',
  Monday: 'সোমবার',
  Tuesday: 'মঙ্গলবার',
  Wednesday: 'বুধবার',
  Thursday: 'বৃহস্পতিবার',
  Friday: 'শুক্রবার',
  'No Off Day': 'সাপ্তাহিক ছুটি নেই (প্রতিদিন চালু)',
  None: 'নেই (প্রতিদিন চালু)',
};

export function getStationCoords(station: string): { lat: number; lng: number } {
  const direct = STATION_COORDINATES[station];
  if (direct) return direct;
  const cleaned = station.replace(/\s*\([^)]*\)/g, '').trim();
  return STATION_COORDINATES[cleaned] || { lat: 23.8103, lng: 90.4125 };
}

const CORRIDOR_WAYPOINTS: Record<string, Array<{ lat: number; lng: number }>> = {
  'Dhaka (Kamalapur)|Dhaka Airport': [
    { lat: 23.7545, lng: 90.4025 },
    { lat: 23.7945, lng: 90.4045 },
  ],
  'Dhaka Airport|Bhairab Bazar': [
    { lat: 23.9022, lng: 90.406 },
    { lat: 23.9375, lng: 90.514 },
    { lat: 23.9201, lng: 90.7176 },
    { lat: 23.989, lng: 90.875 },
  ],
  'Dhaka (Kamalapur)|Narsingdi': [
    { lat: 23.7945, lng: 90.4045 },
    { lat: 23.9022, lng: 90.406 },
    { lat: 23.9375, lng: 90.514 },
  ],
  'Narsingdi|Bhairab Bazar': [{ lat: 23.989, lng: 90.875 }],
  'Bhairab Bazar|Brahmanbaria': [
    { lat: 24.041, lng: 91.003 },
    { lat: 24.011, lng: 91.062 },
  ],
  'Akhaura|Cumilla': [
    { lat: 23.758, lng: 91.195 },
    { lat: 23.621, lng: 91.178 },
  ],
  'Dhaka Airport|Cumilla': [
    { lat: 23.9022, lng: 90.406 },
    { lat: 23.989, lng: 90.875 },
    { lat: 23.8758, lng: 91.2102 },
    { lat: 23.621, lng: 91.178 },
  ],
  'Feni|Chattogram': [
    { lat: 22.842, lng: 91.522 },
    { lat: 22.618, lng: 91.662 },
    { lat: 22.465, lng: 91.732 },
  ],
  'Chattogram|Dohazari': [
    { lat: 22.304, lng: 91.874 },
    { lat: 22.256, lng: 91.964 },
  ],
  'Dohazari|Chakaria': [
    { lat: 22.025, lng: 92.078 },
    { lat: 21.882, lng: 92.084 },
  ],
  "Chakaria|Cox's Bazar": [
    { lat: 21.622, lng: 92.069 },
    { lat: 21.452, lng: 92.088 },
  ],
  "Cox's Bazar|Chattogram": [
    { lat: 21.452, lng: 92.088 },
    { lat: 21.7712, lng: 92.0785 },
    { lat: 22.1592, lng: 92.0631 },
    { lat: 22.304, lng: 91.874 },
  ],
  'Dhaka Airport|Tangail': [
    { lat: 23.9022, lng: 90.406 },
    { lat: 23.9985, lng: 90.4202 },
    { lat: 24.132, lng: 90.155 },
  ],
  'Dhaka (Kamalapur)|Tangail': [
    { lat: 23.8513, lng: 90.4083 },
    { lat: 23.9985, lng: 90.4202 },
    { lat: 24.132, lng: 90.155 },
  ],
  'Tangail|BBSetu East': [{ lat: 24.335, lng: 89.865 }],
  'BBSetu East|Jamtail': [{ lat: 24.399, lng: 89.765 }],
  'BBSetu East|Ullapara': [
    { lat: 24.399, lng: 89.765 },
    { lat: 24.4162, lng: 89.6621 },
  ],
  'Ishwardi|Chuadanga': [
    { lat: 24.064, lng: 89.03 },
    { lat: 23.903, lng: 89.012 },
    { lat: 23.765, lng: 88.912 },
  ],
  'Chuadanga|Jashore': [
    { lat: 23.512, lng: 88.802 },
    { lat: 23.402, lng: 88.972 },
    { lat: 23.298, lng: 89.092 },
  ],
  'Jashore|Khulna': [
    { lat: 23.028, lng: 89.386 },
    { lat: 22.912, lng: 89.494 },
  ],
  'Dhaka (Kamalapur)|Bhanga': [
    { lat: 23.635, lng: 90.382 },
    { lat: 23.475, lng: 90.262 },
    { lat: 23.442, lng: 90.142 },
  ],
  'Santahar|Bogura': [{ lat: 24.812, lng: 89.185 }],
  'Bogura|Gaibandha': [
    { lat: 25.045, lng: 89.442 },
    { lat: 25.195, lng: 89.512 },
  ],
  'Gaibandha|Rangpur': [
    { lat: 25.485, lng: 89.485 },
    { lat: 25.635, lng: 89.365 },
  ],
  'Dhaka Airport|Rajshahi': [
    { lat: 23.9985, lng: 90.4202 },
    { lat: 24.2513, lng: 89.9167 },
    { lat: 24.3958, lng: 89.8112 },
    { lat: 24.1678, lng: 89.0846 },
    { lat: 24.4102, lng: 89.0076 },
  ],
};

export function getSegmentPathPoints(fromStation: string, toStation: string): Array<{ lat: number; lng: number }> {
  const start = getStationCoords(fromStation);
  const end = getStationCoords(toStation);
  const key = `${fromStation}|${toStation}`;
  const reverseKey = `${toStation}|${fromStation}`;
  let mids: Array<{ lat: number; lng: number }> = [];

  if (CORRIDOR_WAYPOINTS[key]) {
    mids = CORRIDOR_WAYPOINTS[key];
  } else if (CORRIDOR_WAYPOINTS[reverseKey]) {
    mids = [...CORRIDOR_WAYPOINTS[reverseKey]].reverse();
  }

  return [start, ...mids, end];
}

export function localizeStation(station: string, language: 'en' | 'bn'): string {
  if (language === 'en') return station;
  return STATION_BN_MAP[station] || station;
}

export function localizeCategory(category: string, language: 'en' | 'bn'): string {
  if (language === 'en') return category;
  return CATEGORY_BN_MAP[category] || category;
}

export function localizeOffDay(offDay: string, language: 'en' | 'bn'): string {
  if (language === 'en') return offDay;
  return DAY_BN_MAP[offDay] || offDay;
}

function normalizeStationExact(raw: string): string {
  return raw.toLowerCase().replace(/\s+/g, ' ').trim();
}

function normalizeStationBaseOnly(raw: string): string {
  return raw.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
}

function extractParenAlias(raw: string): string {
  const m = raw.match(/\(([^)]+)\)/);
  return m ? m[1].toLowerCase().replace(/\s+/g, ' ').trim() : '';
}

export function findStopIndex(
  stops: Array<{ station: string }>,
  query: string
): number {
  const qExact = normalizeStationExact(query);
  if (!qExact) return -1;
  const qBase = normalizeStationBaseOnly(query);

  // 1. Exact full match (e.g. "Dhaka Airport" -> "Dhaka Airport")
  const exactIdx = stops.findIndex((s) => normalizeStationExact(s.station) === qExact);
  if (exactIdx !== -1) return exactIdx;

  // 2. Base name match when query has no parenthetical qualifier or matches base (e.g. "Dhaka" -> "Dhaka (Kamalapur)")
  const baseIdx = stops.findIndex(
    (s) =>
      normalizeStationBaseOnly(s.station) === qBase ||
      extractParenAlias(s.station) === qExact
  );
  if (baseIdx !== -1) return baseIdx;

  return -1;
}

export interface ResolvedTrainSegment {
  fromStation: string;
  toStation: string;
  departureTime: string;
  arrivalTime: string;
  segmentKm: number;
  isFullRoute: boolean;
  isValid: boolean;
}

export function resolveTrainSegment(
  train: TrainItem,
  requestedFrom?: string,
  requestedTo?: string
): ResolvedTrainSegment {
  const stops = train.stops && train.stops.length >= 2
    ? train.stops
    : [
        { station: train.from, arrival: 'Origin', departure: train.departureTime, halt: '—', kmFromOrigin: 0 },
        { station: train.to, arrival: train.arrivalTime, departure: 'Destination', halt: '—', kmFromOrigin: train.distanceKm },
      ];

  const reqFrom = requestedFrom?.trim() || '';
  const reqTo = requestedTo?.trim() || '';

  const rawFromIdx = reqFrom ? findStopIndex(stops, reqFrom) : 0;
  const rawToIdx = reqTo ? findStopIndex(stops, reqTo) : stops.length - 1;

  const isValid =
    (!reqFrom || rawFromIdx >= 0) &&
    (!reqTo || rawToIdx >= 0) &&
    (rawFromIdx >= 0 ? rawFromIdx : 0) < (rawToIdx >= 0 ? rawToIdx : stops.length - 1);

  const fromIdx = rawFromIdx >= 0 ? rawFromIdx : 0;
  const toIdx = rawToIdx > fromIdx ? rawToIdx : stops.length - 1;

  const fromStop = stops[fromIdx] || stops[0];
  const toStop = stops[toIdx] || stops[stops.length - 1];

  const hasClock = (val?: string) => Boolean(val && /\d{1,2}:\d{2}/.test(val));
  const departureTime = hasClock(fromStop?.departure)
    ? fromStop.departure
    : hasClock(fromStop?.arrival)
    ? fromStop.arrival
    : train.departureTime;
  const arrivalTime = hasClock(toStop?.arrival)
    ? toStop.arrival
    : hasClock(toStop?.departure)
    ? toStop.departure
    : train.arrivalTime;

  const fromKm = typeof fromStop?.kmFromOrigin === 'number' ? fromStop.kmFromOrigin : 0;
  const toKm = typeof toStop?.kmFromOrigin === 'number' ? toStop.kmFromOrigin : train.distanceKm;
  const segmentKm = toKm > fromKm ? toKm - fromKm : Math.max(1, train.distanceKm);
  const isFullRoute = fromIdx === 0 && toIdx === stops.length - 1;

  return {
    fromStation: fromStop?.station || train.from,
    toStation: toStop?.station || train.to,
    departureTime,
    arrivalTime,
    segmentKm,
    isFullRoute,
    isValid,
  };
}

export function computeSegmentFare(
  baseClassFare: number,
  train: TrainItem,
  requestedFrom?: string,
  requestedTo?: string
): number {
  const seg = resolveTrainSegment(train, requestedFrom, requestedTo);
  if (seg.isFullRoute || !train.distanceKm || train.distanceKm <= 0) {
    return baseClassFare;
  }
  const ratio = Math.max(0.25, Math.min(1, seg.segmentKm / train.distanceKm));
  return Math.max(50, Math.round((baseClassFare * ratio) / 5) * 5);
}

export const COPY = {
  en: {
    brand: 'Bangladesh Railway',
    tagline: 'Safe Journey, Better Bangladesh',
    nav: {
      home: 'Home',
      'book-ticket': 'Book Ticket',
      trains: 'Trains',
      services: 'Services',
      about: 'About',
    },
    bookingBar: {
      labelTop: 'BOOK',
      labelMid: 'YOUR',
      labelBot: 'TICKET',
      from: 'From',
      fromPlaceholder: 'Select departure',
      to: 'To',
      toPlaceholder: 'Select destination',
      date: 'Journey Date',
      datePlaceholder: 'Select date',
      classLabel: 'Class',
      searchBtn: 'Search Trains',
    },
    popular: {
      kicker: 'POPULAR TRAINS',
      title: 'Our Most Loved Trains',
      subtitle: 'Comfortable, reliable and on time — discover Bangladesh with our popular routes.',
      viewAll: 'View All Trains',
    },
    services: {
      kicker: 'OUR SERVICES',
      title: 'Why Travel by Train',
      subtitle: "More than just a journey — it's a better way to see Bangladesh.",
      items: [
        {
          title: 'Safe & Secure',
          desc: 'Trusted, well-maintained and professionally managed.',
        },
        {
          title: 'Comfortable Seats',
          desc: 'Clean, spacious and climate-controlled.',
        },
        {
          title: 'Greener Travel',
          desc: 'A smaller footprint for a cleaner tomorrow.',
        },
        {
          title: 'Nationwide Network',
          desc: 'Connecting cities, towns and hidden gems.',
        },
      ],
    },
    footer: {
      quickLinks: 'Quick Links',
      helpSupport: 'Help & Support',
      allAboard: 'All Aboard',
      brighter: 'A Brighter Bangladesh',
      copyright: '© 2025 Bangladesh Railway. All rights reserved.',
    },
  },
  bn: {
    brand: 'বাংলাদেশ রেলওয়ে',
    tagline: 'নিরাপদ যাত্রা, সুন্দর বাংলাদেশ',
    nav: {
      home: 'হোম',
      'book-ticket': 'টিকিট বুকিং',
      trains: 'ট্রেনসমূহ',
      services: 'সেবাসমূহ',
      about: 'আমাদের সম্পর্কে',
    },
    bookingBar: {
      labelTop: 'টিকিট',
      labelMid: 'বুকিং',
      labelBot: 'করুন',
      from: 'প্রস্থান স্টেশন',
      fromPlaceholder: 'স্টেশন বাছুন',
      to: 'গন্তব্য স্টেশন',
      toPlaceholder: 'গন্তব্য বাছুন',
      date: 'ভ্রমণের তারিখ',
      datePlaceholder: 'তারিখ বাছুন',
      classLabel: 'আসন শ্রেণি',
      searchBtn: 'ট্রেন খুঁজুন',
    },
    popular: {
      kicker: 'জনপ্রিয় ট্রেন',
      title: 'আমাদের সবচেয়ে প্রিয় ট্রেনসমূহ',
      subtitle: 'আরামদায়ক, নির্ভরযোগ্য ও সময়নিষ্ঠ — জনপ্রিয় রুটে ঘুরে দেখুন বাংলাদেশ।',
      viewAll: 'সকল ট্রেন দেখুন',
    },
    services: {
      kicker: 'আমাদের সেবা',
      title: 'কেন ট্রেনে ভ্রমণ করবেন',
      subtitle: 'শুধু একটি যাত্রা নয় — বাংলাদেশকে দেখার সেরা মাধ্যম।',
      items: [
        {
          title: 'নিরাপদ ও সুরক্ষিত',
          desc: 'বিশ্বস্ত, সু-রক্ষণাবেক্ষণকৃত ও পেশাদার পরিচালনায়।',
        },
        {
          title: 'আরামদায়ক আসন',
          desc: 'পরিচ্ছন্ন, প্রশস্ত এবং শীতাতপ নিয়ন্ত্রিত কোচ।',
        },
        {
          title: 'পরিবেশবান্ধব যাত্রা',
          desc: 'আগামীর সবুজ বাংলাদেশের জন্য কম কার্বন নিঃসরণ।',
        },
        {
          title: 'দেশব্যাপী নেটওয়ার্ক',
          desc: 'শহর, জনপদ এবং প্রাকৃতিক দর্শনীয় স্থানের সংযোগ।',
        },
      ],
    },
    footer: {
      quickLinks: 'দ্রুত লিংক',
      helpSupport: 'সহায়তা ও তথ্য',
      allAboard: 'সবাই উঠুন',
      brighter: 'উজ্জ্বলতর বাংলাদেশ',
      copyright: '© ২০২৫ বাংলাদেশ রেলওয়ে। সর্বস্বত্ব সংরক্ষিত।',
    },
  },
};
