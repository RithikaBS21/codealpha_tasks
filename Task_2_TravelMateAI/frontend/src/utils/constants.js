export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');

export const STORAGE_KEYS = {
  COLOR_SCHEME: 'travelmate-color-scheme',
  CHAT_HISTORY: 'travelmate-chat-history-v1',
  PRIVACY_MODE: 'travelmate-privacy-mode',
  ADMIN_TOKEN: 'travelmate-admin-token',
  ADMIN_USER: 'travelmate-admin-user',
};

export const WELCOME_MESSAGE =
  "Hello, traveller! I'm TravelMate AI, your intelligent travel FAQ assistant. Ask me about flights, visas, passports, hotels, baggage or anything in my travel knowledge base.";

export const CATEGORY_META = {
  'Flights and Airports': {
    short: 'Flights & Airports',
    description: 'Check-in windows, DigiYatra, PNRs, layovers, delays, and boarding passes.',
    color: 'text-ocean bg-ocean/10 dark:bg-ocean/20 dark:text-sky-300',
  },
  'Baggage and Luggage': {
    short: 'Baggage & Luggage',
    description: 'Cabin vs checked limits, power banks, 100 ml liquids, and lost bags.',
    color: 'text-teal-700 bg-teal-50 dark:bg-teal-900/30 dark:text-teal-300',
  },
  'Visa and Immigration': {
    short: 'Visa & Immigration',
    description: 'Transit visas, e-Visas, Schengen, OCI cards, biometrics, and border control.',
    color: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 dark:text-indigo-300',
  },
  'Passport and Travel Documents': {
    short: 'Passport & Docs',
    description: 'Six-month rule, Passport Seva, Tatkaal, domestic IDs, and IDP.',
    color: 'text-sky-700 bg-sky-50 dark:bg-sky-900/30 dark:text-sky-300',
  },
  'Hotels and Accommodation': {
    short: 'Hotels & Stays',
    description: 'Check-in IDs, security deposits, meal plans, cancellations, and city tax.',
    color: 'text-amber-700 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-300',
  },
  'Local Transportation': {
    short: 'Local Transit',
    description: 'Airport transfers, metro cards, IRCTC rail, RAC/WL, and rental cars.',
    color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-300',
  },
  'Travel Insurance': {
    short: 'Travel Insurance',
    description: 'Medical cover, cashless hospitalization, claims, deductibles, and delays.',
    color: 'text-rose-700 bg-rose-50 dark:bg-rose-900/30 dark:text-rose-300',
  },
  'Currency and Forex': {
    short: 'Currency & Forex',
    description: 'Forex cards, DCC traps, RBI cash rules, LRS/TCS, and UPI Global.',
    color: 'text-cyan-700 bg-cyan-50 dark:bg-cyan-900/30 dark:text-cyan-300',
  },
  'Travel Safety and Emergencies': {
    short: 'Safety & Emergencies',
    description: 'Medical help abroad, Indian embassies, MADAD portal, scams, and 112/911.',
    color: 'text-red-700 bg-red-50 dark:bg-red-900/30 dark:text-red-300',
  },
  'International Travel': {
    short: 'International Travel',
    description: 'eSIMs, adapters, jet lag, vaccines, cultural etiquette, and OTPs abroad.',
    color: 'text-blue-700 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-300',
  },
  'Booking, Cancellation and Refunds': {
    short: 'Bookings & Refunds',
    description: '24-hour look-in, OTAs vs direct, fare classes, name typos, and credit shells.',
    color: 'text-violet-700 bg-violet-50 dark:bg-violet-900/30 dark:text-violet-300',
  },
  'Travel Preparation': {
    short: 'Trip Preparation',
    description: 'First international trip, packing checklists, offline maps, and slow travel.',
    color: 'text-teal-700 bg-teal-50 dark:bg-teal-900/30 dark:text-teal-300',
  },
  'Airport Security': {
    short: 'Airport Security',
    description: 'BCAS rules, electronics trays, sharp items, STEB bags, and screening.',
    color: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
  },
  'Customs and Duty-Free Shopping': {
    short: 'Customs & Duty-Free',
    description: 'Green vs Red Channel, Indian baggage rules, gold, VAT refunds, and Atithi.',
    color: 'text-purple-700 bg-purple-50 dark:bg-purple-900/30 dark:text-purple-300',
  },
  'Solo Travel': {
    short: 'Solo Travel',
    description: 'Safety tips, hostels vs hotels, single supplements, and night arrivals.',
    color: 'text-orange-700 bg-orange-50 dark:bg-orange-900/30 dark:text-orange-300',
  },
  'Travel with Children and Pets': {
    short: 'Family & Pets',
    description: 'Cabin/cargo pets, Indian Railways pet rules, bassinets, and consent letters.',
    color: 'text-pink-700 bg-pink-50 dark:bg-pink-900/30 dark:text-pink-300',
  },
};

export const POPULAR_STARTER_QUESTIONS = [
  'What is a transit visa?',
  'How early should I reach the airport?',
  'What happens if I lose my passport abroad?',
  'What is the difference between cabin and checked baggage?',
  'What is a forex card?',
  'Can I cancel a flight ticket?',
];

export function formatMatchPercent(score) {
  if (typeof score !== 'number' || Number.isNaN(score)) return 0;
  return Math.round(score * 100);
}
