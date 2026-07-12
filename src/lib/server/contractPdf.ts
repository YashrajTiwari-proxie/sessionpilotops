import PDFDocument from 'pdfkit';
import type { Contract } from '$lib/types';
import { buildContractContent, type ContractContent } from './contractData';
import { CONTRACT_SECTIONS_PART1, CONTRACT_SECTIONS_PART2, LICENSE_FEE_HEADING, LICENSE_FEE_PAYMENT_TERMS, type ContractSection } from './contractSections';
import { DM_SANS_BOLD_BASE64, DM_SANS_REGULAR_BASE64 } from './dmSansFont';

const LEFT = 56;
const RIGHT = 536;
const PAGE_WIDTH = RIGHT - LEFT;

function partyLines(party: ContractContent['licensor']): string {
	return [party.name, ...party.idLines, ...party.addressLines].join('\n');
}

function renderSections(doc: PDFKit.PDFDocument, sections: ContractSection[], content: ContractContent) {
	for (const section of sections) {
		doc.font('DMSans-Bold').fontSize(10.5).text(section.heading, LEFT, doc.y, { width: PAGE_WIDTH });
		doc.moveDown(0.2);
		doc.font('DMSans').fontSize(9.5);
		for (const block of section.body(content)) {
			if (block.type === 'p') {
				doc.text(block.text, LEFT, doc.y, { width: PAGE_WIDTH, align: 'justify' });
				doc.moveDown(0.3);
			} else {
				for (const item of block.items) {
					doc.text(`•  ${item}`, LEFT + 10, doc.y, { width: PAGE_WIDTH - 10 });
				}
				doc.moveDown(0.3);
			}
		}
		doc.moveDown(0.4);
	}
}

export function renderContractPdf(contract: Contract): Promise<Buffer> {
	const content = buildContractContent(contract);

	return new Promise((resolve, reject) => {
		const doc = new PDFDocument({ size: 'A4', margin: LEFT });
		doc.registerFont('DMSans', Buffer.from(DM_SANS_REGULAR_BASE64, 'base64'));
		doc.registerFont('DMSans-Bold', Buffer.from(DM_SANS_BOLD_BASE64, 'base64'));

		const chunks: Buffer[] = [];
		doc.on('data', (chunk) => chunks.push(chunk));
		doc.on('end', () => resolve(Buffer.concat(chunks)));
		doc.on('error', reject);

		doc.font('DMSans-Bold').fontSize(16).text('ANNUAL SOFTWARE LICENSE AGREEMENT', LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });
		doc.font('DMSans').fontSize(11).text('SessionPilot OPS', LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });
		doc.moveDown(0.3);
		doc.fontSize(9).fillColor('#555').text(`Effective Date: ${content.effectiveDate}`, LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });
		if (content.version > 1) {
			doc.text(`Version ${content.version} - supersedes the previous agreement`, LEFT, doc.y, { width: PAGE_WIDTH, align: 'center' });
		}
		doc.fillColor('#000');
		doc.moveDown(1);

		doc.fontSize(9.5).text(`This Annual Software License Agreement ("Agreement") is entered into on ${content.effectiveDate} by and between:`, LEFT, doc.y, {
			width: PAGE_WIDTH
		});
		doc.moveDown(0.6);

		const colWidth = 220;
		const startY = doc.y;
		doc.font('DMSans-Bold').fontSize(9.5).text('Licensor', LEFT, startY, { width: colWidth });
		doc.font('DMSans').text(partyLines(content.licensor), LEFT, doc.y, { width: colWidth });
		const licensorEndY = doc.y;
		doc.font('DMSans-Bold').fontSize(9.5).text('Licensee', LEFT + 260, startY, { width: colWidth });
		doc.font('DMSans').text(partyLines(content.licensee), LEFT + 260, doc.y, { width: colWidth });
		const licenseeEndY = doc.y;

		// Absolute-positioned text leaves doc.x wherever the last column was - reset
		// to the page's left margin before resuming normal flowing text, otherwise
		// every paragraph after this point silently inherits that column's x offset.
		doc.x = LEFT;
		doc.y = Math.max(licensorEndY, licenseeEndY) + 10;

		doc.fontSize(9.5).text('The Licensor and the Licensee are collectively referred to as the "Parties."', LEFT, doc.y, { width: PAGE_WIDTH });
		doc.moveDown(1);

		renderSections(doc, CONTRACT_SECTIONS_PART1, content);

		// License Fee table
		doc.font('DMSans-Bold').fontSize(10.5).text(LICENSE_FEE_HEADING, LEFT, doc.y, { width: PAGE_WIDTH });
		doc.moveDown(0.4);

		const tableTop = doc.y;
		const col1 = LEFT;
		const col2 = LEFT + 340;
		const col3 = LEFT + 410;
		const rowHeight = 20;

		doc.font('DMSans-Bold').fontSize(9);
		doc.text('Description', col1, tableTop, { width: 330 });
		doc.text('Qty', col2, tableTop, { width: 60 });
		doc.text(`Annual Fee (${contract.currency})`, col3, tableTop, { width: 126, align: 'right' });
		doc.moveTo(LEFT, tableTop + 16).lineTo(RIGHT, tableTop + 16).strokeColor('#ccc').stroke();

		const row1Y = tableTop + 16 + 6;
		doc.font('DMSans').fontSize(9);
		doc.text(content.feeDescription, col1, row1Y, { width: 330 });
		doc.text('1', col2, row1Y, { width: 60 });
		doc.text(content.annualFeeLabel, col3, row1Y, { width: 126, align: 'right' });

		const totalY = row1Y + rowHeight;
		doc.moveTo(LEFT, totalY).lineTo(RIGHT, totalY).strokeColor('#ccc').stroke();
		doc.font('DMSans-Bold').fontSize(9.5);
		doc.text('Total Annual License Fee', col1, totalY + 8, { width: 330 });
		doc.text(content.annualFeeLabel, col3, totalY + 8, { width: 126, align: 'right' });

		doc.x = LEFT;
		doc.y = totalY + 8 + 20;

		doc.font('DMSans-Bold').fontSize(9.5).text('Payment Terms', LEFT, doc.y, { width: PAGE_WIDTH });
		doc.moveDown(0.2);
		doc.font('DMSans').fontSize(9.5);
		for (const item of LICENSE_FEE_PAYMENT_TERMS) {
			doc.text(`•  ${item}`, LEFT + 10, doc.y, { width: PAGE_WIDTH - 10 });
		}
		doc.moveDown(0.8);

		renderSections(doc, CONTRACT_SECTIONS_PART2, content);

		doc.addPage();
		doc.x = LEFT;
		doc.font('DMSans-Bold').fontSize(10.5).text('20. Signatures', LEFT, doc.y, { width: PAGE_WIDTH });
		doc.moveDown(0.5);
		doc.font('DMSans').fontSize(9.5);
		for (const name of [content.licensor.name, content.licensee.name]) {
			doc.text(`For ${name}`, LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(1.2);
			doc.text('Name: _______________________________________', LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(0.6);
			doc.text('Title: ________________________________________', LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(0.6);
			doc.text('Signature: ___________________________________', LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(0.6);
			doc.text('Date: ________________________________________', LEFT, doc.y, { width: PAGE_WIDTH });
			doc.moveDown(1.6);
		}

		doc.end();
	});
}
