import PDFDocument from 'pdfkit';
import type { ContractTypeDef } from '$lib/contractTypes';
import { DM_SANS_BOLD_BASE64, DM_SANS_REGULAR_BASE64 } from './dmSansFont';

const LEFT = 56;
const RIGHT = 536;
const PAGE_WIDTH = RIGHT - LEFT;

function fieldValueLabel(field: ContractTypeDef['sections'][number]['fields'][number], value: unknown): string {
	if (value === null || value === undefined || value === '') return '—';
	if (field.type === 'radio' || field.type === 'select') {
		const opt = field.options?.find((o) => o.value === value);
		return opt?.label ?? String(value);
	}
	return String(value);
}

export interface EmployeeContractPdfMeta {
	employeeName: string;
	companyName: string;
	version: number;
	generatedAt: string;
}

export function renderEmployeeContractPdf(
	data: Record<string, unknown>,
	contractType: ContractTypeDef,
	meta: EmployeeContractPdfMeta
): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const doc = new PDFDocument({ size: 'A4', margin: LEFT });
		doc.registerFont('DMSans', Buffer.from(DM_SANS_REGULAR_BASE64, 'base64'));
		doc.registerFont('DMSans-Bold', Buffer.from(DM_SANS_BOLD_BASE64, 'base64'));

		const chunks: Buffer[] = [];
		doc.on('data', (chunk) => chunks.push(chunk));
		doc.on('end', () => resolve(Buffer.concat(chunks)));
		doc.on('error', reject);

		doc.font('DMSans-Bold').fontSize(16).text(contractType.label, LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });
		doc.font('DMSans').fontSize(11).text(meta.companyName, LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });
		doc.moveDown(0.3);
		doc
			.fontSize(9)
			.fillColor('#555')
			.text(`${meta.employeeName} · Version ${meta.version} · Generated ${meta.generatedAt}`, LEFT, doc.y, {
				width: PAGE_WIDTH,
				align: 'center'
			});
		doc.fillColor('#000');
		doc.moveDown(1);

		for (const section of contractType.sections) {
			if (doc.y > 700) doc.addPage();

			doc.font('DMSans-Bold').fontSize(10.5).text(section.heading, LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(0.2);
			doc.moveTo(LEFT, doc.y).lineTo(RIGHT, doc.y).strokeColor('#ccc').stroke();
			doc.moveDown(0.3);

			for (const field of section.fields) {
				if (doc.y > 730) doc.addPage();
				const value = fieldValueLabel(field, data[field.key]);
				doc.font('DMSans-Bold').fontSize(8.5).fillColor('#666').text(field.label.toUpperCase(), LEFT, doc.y, { width: PAGE_WIDTH });
				doc.font('DMSans').fontSize(10).fillColor('#000').text(value, LEFT, doc.y, { width: PAGE_WIDTH });
				doc.moveDown(0.5);
			}
			doc.moveDown(0.5);
		}

		if (doc.y > 680) doc.addPage();
		doc.font('DMSans-Bold').fontSize(10.5).text('Underskrift', LEFT, doc.y, { width: PAGE_WIDTH });
		doc.moveDown(0.8);
		doc.font('DMSans').fontSize(9.5);
		for (const label of ['Arbetsgivarens underskrift', 'Arbetstagarens underskrift']) {
			doc.text('_______________________________________', LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(0.3);
			doc.fillColor('#666').text(label, LEFT, doc.y, { width: PAGE_WIDTH }).fillColor('#000');
			doc.moveDown(1.2);
		}

		doc.moveDown(0.8);
		doc.fontSize(8).fillColor('#666').text(contractType.footerText, LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });

		doc.end();
	});
}
