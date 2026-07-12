import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import type { Contract } from '$lib/types';
import { buildContractContent, type ContractContent } from './contractData';
import { CONTRACT_SECTIONS_PART1, CONTRACT_SECTIONS_PART2, LICENSE_FEE_HEADING, LICENSE_FEE_PAYMENT_TERMS, type ContractSection } from './contractSections';

function partyParagraphs(label: string, party: ContractContent['licensor']): Paragraph[] {
	return [
		new Paragraph({ children: [new TextRun({ text: label, bold: true })] }),
		new Paragraph({ text: party.name }),
		...party.idLines.map((line) => new Paragraph({ text: line })),
		...party.addressLines.map((line) => new Paragraph({ text: line }))
	];
}

function sectionParagraphs(sections: ContractSection[], content: ContractContent): Paragraph[] {
	const children: Paragraph[] = [];
	for (const section of sections) {
		children.push(new Paragraph({ text: section.heading, heading: HeadingLevel.HEADING_2 }));
		for (const block of section.body(content)) {
			if (block.type === 'p') {
				children.push(new Paragraph({ text: block.text }));
			} else {
				for (const item of block.items) {
					children.push(new Paragraph({ text: item, bullet: { level: 0 } }));
				}
			}
		}
		children.push(new Paragraph({ text: '' }));
	}
	return children;
}

function feeCell(text: string, opts: { bold?: boolean; alignRight?: boolean } = {}) {
	return new TableCell({
		children: [new Paragraph({ alignment: opts.alignRight ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text, bold: opts.bold })] })]
	});
}

function feeTable(content: ContractContent): Table {
	return new Table({
		width: { size: 100, type: WidthType.PERCENTAGE },
		rows: [
			new TableRow({
				children: [feeCell('Description', { bold: true }), feeCell('Qty', { bold: true }), feeCell('Annual Fee', { bold: true, alignRight: true })]
			}),
			new TableRow({
				children: [feeCell(content.feeDescription), feeCell('1'), feeCell(content.annualFeeLabel, { alignRight: true })]
			}),
			new TableRow({
				children: [feeCell('Total Annual License Fee', { bold: true }), feeCell(''), feeCell(content.annualFeeLabel, { bold: true, alignRight: true })]
			})
		]
	});
}

export async function renderContractDocx(contract: Contract): Promise<Buffer> {
	const content = buildContractContent(contract);

	const children: (Paragraph | Table)[] = [
		new Paragraph({ text: 'ANNUAL SOFTWARE LICENSE AGREEMENT', heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }),
		new Paragraph({ text: 'SessionPilot OPS', alignment: AlignmentType.CENTER }),
		new Paragraph({ text: `Effective Date: ${content.effectiveDate}`, alignment: AlignmentType.CENTER }),
		...(content.version > 1
			? [new Paragraph({ text: `Version ${content.version} - supersedes the previous agreement`, alignment: AlignmentType.CENTER })]
			: []),
		new Paragraph({ text: '' }),
		new Paragraph({
			text: `This Annual Software License Agreement ("Agreement") is entered into on ${content.effectiveDate} by and between:`
		}),
		new Paragraph({ text: '' }),
		...partyParagraphs('Licensor', content.licensor),
		new Paragraph({ text: '' }),
		...partyParagraphs('Licensee', content.licensee),
		new Paragraph({ text: '' }),
		new Paragraph({ text: 'The Licensor and the Licensee are collectively referred to as the "Parties."' }),
		new Paragraph({ text: '' }),
		...sectionParagraphs(CONTRACT_SECTIONS_PART1, content),
		new Paragraph({ text: LICENSE_FEE_HEADING, heading: HeadingLevel.HEADING_2 }),
		feeTable(content),
		new Paragraph({ text: '' }),
		new Paragraph({ children: [new TextRun({ text: 'Payment Terms', bold: true })] }),
		...LICENSE_FEE_PAYMENT_TERMS.map((item) => new Paragraph({ text: item, bullet: { level: 0 } })),
		new Paragraph({ text: '' }),
		...sectionParagraphs(CONTRACT_SECTIONS_PART2, content),
		new Paragraph({ text: '20. Signatures', heading: HeadingLevel.HEADING_2 })
	];

	for (const label of [content.licensor.name, content.licensee.name]) {
		children.push(new Paragraph({ children: [new TextRun({ text: `For ${label}`, bold: true })] }));
		children.push(new Paragraph({ text: 'Name: _______________________________________' }));
		children.push(new Paragraph({ text: 'Title: ________________________________________' }));
		children.push(new Paragraph({ text: 'Signature: ___________________________________' }));
		children.push(new Paragraph({ text: 'Date: ________________________________________' }));
		children.push(new Paragraph({ text: '' }));
	}

	const doc = new Document({
		styles: { default: { document: { run: { font: 'DM Sans' } } } },
		sections: [{ children }]
	});
	return Packer.toBuffer(doc);
}
