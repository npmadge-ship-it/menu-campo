import type { TripDay } from '../types';
import { createId } from './textUtils';

const DAY_NAMES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

const SHORT_DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const SHORT_MONTH_NAMES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/**
 * Parses a YYYY-MM-DD string in local time without timezone shift.
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDayHeading(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return `${DAY_NAMES[dt.getDay()]} ${dt.getDate()}`;
}

export function formatShortDay(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return `${SHORT_DAY_NAMES[dt.getDay()]}`;
}

export function formatDateRange(startDate: string, endDate: string): string {
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  const startMonth = SHORT_MONTH_NAMES[start.getMonth()];
  const endMonth = SHORT_MONTH_NAMES[end.getMonth()];
  if (startDate === endDate) {
    return `${start.getDate()} ${startMonth}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${startMonth}`;
  }
  return `${start.getDate()} ${startMonth} – ${end.getDate()} ${endMonth}`;
}

/**
 * Generates an inclusive list of YYYY-MM-DD dates between startDate and endDate.
 * Clamped to max 31 days to prevent accidental runaway ranges.
 */
export function generateDateRange(startDate: string, endDate: string): string[] {
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return [formatISODate(new Date())];
  }
  if (end < start) {
    return [formatISODate(start)];
  }
  const dates: string[] = [];
  const cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 31) {
    dates.push(formatISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export function buildTripDays(
  startDate: string,
  endDate: string,
  defaultDiners: number,
  existingDays: TripDay[] = []
): TripDay[] {
  const existingMap = new Map(existingDays.map((d) => [d.date, d]));
  return generateDateRange(startDate, endDate).map((date) => {
    const existing = existingMap.get(date);
    if (existing) return existing;
    return {
      date,
      almuerzo: {
        id: createId('meal'),
        type: 'almuerzo',
        enabled: true,
        diners: defaultDiners,
        tag: '',
        ingredients: [],
      },
      cena: {
        id: createId('meal'),
        type: 'cena',
        enabled: true,
        diners: defaultDiners,
        tag: '',
        ingredients: [],
      },
    };
  });
}
