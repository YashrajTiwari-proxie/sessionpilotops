import { chromium } from 'playwright';
import { renderHrfSwedenHtml, type HrfSwedenBusinessInfo } from './contractTemplates/hrfSweden';

// Renders the exact HTML/CSS style from the offline ContractMaker tool -
// per explicit requirement, this is the ONLY style used, not a generic
// pdfkit layout. A future agreement type needs its own template file here
// and a new entry in this map, not a rewrite of the renderer itself.
const TEMPLATE_RENDERERS: Record<string, (data: Record<string, unknown>, business: HrfSwedenBusinessInfo) => string> = {
	hrf_sweden: renderHrfSwedenHtml
};

export interface EmployeeContractBusinessInfo extends HrfSwedenBusinessInfo {}

export async function renderEmployeeContractPdf(
	agreementType: string,
	data: Record<string, unknown>,
	business: EmployeeContractBusinessInfo
): Promise<Buffer> {
	const render = TEMPLATE_RENDERERS[agreementType];
	if (!render) throw new Error(`No PDF template for agreement type "${agreementType}"`);

	const html = render(data, business);

	const browser = await chromium.launch({ args: ['--no-sandbox'] });
	try {
		const page = await browser.newPage();
		await page.setContent(html, { waitUntil: 'load' });
		await page.emulateMedia({ media: 'print' });
		const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '8mm', bottom: '8mm', left: '8mm', right: '8mm' } });
		return Buffer.from(pdf);
	} finally {
		await browser.close();
	}
}
