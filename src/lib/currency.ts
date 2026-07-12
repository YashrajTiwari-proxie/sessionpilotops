import type { Currency } from './types';

const LOCALE_BY_CURRENCY: Record<Currency, string> = {
	SEK: 'sv-SE',
	EUR: 'nl-NL'
};

const SYMBOL_BY_CURRENCY: Record<Currency, string> = {
	SEK: 'kr',
	EUR: '€'
};

/** The unit symbol alone, e.g. for labeling an input like "Hourly rate (kr)" / "Hourly rate (€)". */
export function currencySymbol(currency: Currency = 'SEK'): string {
	return SYMBOL_BY_CURRENCY[currency];
}

/** Formats an amount in the restaurant's chosen currency, e.g. 1234.5 SEK -> "1 234,50 kr", 1234.5 EUR -> "€ 1.234,50". */
export function formatCurrency(value: number | null | undefined, currency: Currency = 'SEK', decimals = 2): string {
	if (value === null || value === undefined || Number.isNaN(value)) return '—';
	const formatted = value.toLocaleString(LOCALE_BY_CURRENCY[currency], {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals
	});
	return currency === 'EUR' ? `${SYMBOL_BY_CURRENCY[currency]} ${formatted}` : `${formatted} ${SYMBOL_BY_CURRENCY[currency]}`;
}
