import PDFDocument from 'pdfkit';
import type { Invoice } from '$lib/types';
import { formatCurrency } from '$lib/currency';
import { DM_SANS_BOLD_BASE64, DM_SANS_REGULAR_BASE64 } from './dmSansFont';

interface CompanySnapshot {
	legal_name?: string;
	address_line1?: string;
	address_line2?: string;
	postal_code?: string;
	city?: string;
	country?: string;
	kvk_number?: string;
	vat_number?: string;
	bank_name?: string;
	iban?: string;
	bic?: string;
	email?: string;
	phone?: string;
}

interface CustomerSnapshot {
	legal_name?: string;
	display_name?: string;
	country?: string;
	org_number?: string;
	kvk_number?: string;
}

export function renderInvoicePdf(invoice: Invoice): Promise<Buffer> {
	const company = (invoice.company_snapshot ?? {}) as CompanySnapshot;
	const customer = (invoice.customer_snapshot ?? {}) as CustomerSnapshot;

	return new Promise((resolve, reject) => {
		const doc = new PDFDocument({ size: 'A4', margin: 56 });
		doc.registerFont('DMSans', Buffer.from(DM_SANS_REGULAR_BASE64, 'base64'));
		doc.registerFont('DMSans-Bold', Buffer.from(DM_SANS_BOLD_BASE64, 'base64'));
		doc.font('DMSans');

		const chunks: Buffer[] = [];
		doc.on('data', (chunk) => chunks.push(chunk));
		doc.on('end', () => resolve(Buffer.concat(chunks)));
		doc.on('error', reject);

		doc.font('DMSans-Bold').fontSize(18).text(company.legal_name ?? 'SessionPilot', { continued: false });
		doc.font('DMSans').fontSize(9).fillColor('#555');
		if (company.address_line1) doc.text(company.address_line1);
		if (company.address_line2) doc.text(company.address_line2);
		const cityLine = [company.postal_code, company.city].filter(Boolean).join(' ');
		if (cityLine) doc.text(cityLine);
		if (company.country) doc.text(company.country);
		if (company.kvk_number) doc.text(`KVK: ${company.kvk_number}`);
		if (company.vat_number) doc.text(`BTW: ${company.vat_number}`);
		if (company.email) doc.text(company.email);
		doc.fillColor('#000');

		doc.moveDown(1.5);
		doc.font('DMSans-Bold').fontSize(22).text('INVOICE', { align: 'right' });
		doc.font('DMSans').fontSize(10).fillColor('#555');
		doc.text(`Invoice number: ${invoice.invoice_number}`, { align: 'right' });
		doc.text(`Issue date: ${invoice.issue_date}`, { align: 'right' });
		if (invoice.due_date) doc.text(`Due date: ${invoice.due_date}`, { align: 'right' });
		doc.fillColor('#000');

		doc.moveDown(1.5);
		doc.font('DMSans-Bold').fontSize(11).text('Bill to', { underline: true });
		doc.font('DMSans').fontSize(10);
		doc.text(customer.legal_name ?? customer.display_name ?? 'Customer');
		if (customer.country === 'SE' && customer.org_number) doc.text(`Org number: ${customer.org_number}`);
		if (customer.country === 'NL' && customer.kvk_number) doc.text(`KVK: ${customer.kvk_number}`);

		doc.moveDown(1.5);
		const tableTop = doc.y;
		doc.font('DMSans-Bold').fontSize(10).text('Description', 56, tableTop, { width: 340 });
		doc.text('Amount', 396, tableTop, { width: 140, align: 'right' });
		doc.moveTo(56, tableTop + 16).lineTo(536, tableTop + 16).strokeColor('#ccc').stroke();

		const rowY = tableTop + 24;
		doc.font('DMSans');
		doc.text(`SessionPilot OPS subscription\n${invoice.period_start} to ${invoice.period_end}`, 56, rowY, { width: 340 });
		doc.text(formatCurrency(invoice.amount, invoice.currency), 396, rowY, { width: 140, align: 'right' });

		const totalY = rowY + 48;
		doc.moveTo(56, totalY).lineTo(536, totalY).strokeColor('#ccc').stroke();
		doc.font('DMSans-Bold').fontSize(11).text('Total', 56, totalY + 10, { width: 340 });
		doc.text(formatCurrency(invoice.amount, invoice.currency), 396, totalY + 10, { width: 140, align: 'right' });

		doc.x = 56;
		doc.moveDown(4);
		doc.font('DMSans').fontSize(9).fillColor('#555');
		doc.text('Please pay by bank transfer, referencing the invoice number.', 56);
		if (company.bank_name) doc.text(`Bank: ${company.bank_name}`, 56);
		if (company.iban) doc.text(`IBAN: ${company.iban}`, 56);
		if (company.bic) doc.text(`BIC: ${company.bic}`, 56);

		doc.end();
	});
}
