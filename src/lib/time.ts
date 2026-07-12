import type { TimeFormat } from './types';

/** Formats a Date/ISO string's time-of-day per the restaurant's chosen format, e.g. "14:05" (24h) or "2:05 PM" (12h). */
export function formatTime(value: string | number | Date, format: TimeFormat = '24h'): string {
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return date.toLocaleTimeString([], {
		hour: format === '12h' ? 'numeric' : '2-digit',
		minute: '2-digit',
		hour12: format === '12h'
	});
}

export function formatTimeRange(start: string | number | Date, end: string | number | Date | null, format: TimeFormat = '24h'): string {
	const startLabel = formatTime(start, format);
	if (!end) return `${startLabel} → now`;
	return `${startLabel} → ${formatTime(end, format)}`;
}
