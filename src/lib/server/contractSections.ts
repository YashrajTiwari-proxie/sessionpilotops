import type { ContractContent } from './contractData';

export type ContractBlock = { type: 'p'; text: string } | { type: 'ul'; items: string[] };

export interface ContractSection {
	heading: string;
	body: (content: ContractContent) => ContractBlock[];
}

function p(text: string): ContractBlock {
	return { type: 'p', text };
}

function ul(items: string[]): ContractBlock {
	return { type: 'ul', items };
}

export const LICENSE_FEE_HEADING = '6. License Fee';

export const LICENSE_FEE_PAYMENT_TERMS = [
	'Payment is due within 14 days from the invoice date.',
	'All prices are exclusive of VAT/BTW where applicable.',
	'Failure to make payment may result in suspension of access to the software until payment has been received.'
];

/** Sections 2-5, rendered before the License Fee table. */
export const CONTRACT_SECTIONS_PART1: ContractSection[] = [
	{
		heading: '2. Purpose',
		body: (c) => [
			p(
				'The Licensor grants the Licensee a non-exclusive, non-transferable, revocable annual license to use the SessionPilot OPS web application for employee attendance management, time registration, working hour calculations, and automated timesheet generation.'
			),
			p('The software is provided as a cloud-hosted Software-as-a-Service (SaaS) solution and remains the property of the Licensor at all times.')
		]
	},
	{
		heading: '3. Software Description',
		body: () => [
			p('SessionPilot OPS is a secure web-based application designed to:'),
			ul([
				'Register employee attendance and time clock check-in/check-out.',
				'Record employee working hours.',
				'Automatically calculate employee working hours.',
				'Generate downloadable employee timesheets.',
				'Export attendance and working hour calculations.',
				'Provide managers with attendance and operations information through a secure web dashboard.'
			])
		]
	},
	{
		heading: '4. License Scope',
		body: (c) => [
			p('This Agreement includes:'),
			ul([
				'One (1) annual software license.',
				c.employeeLimit ? `Access for a maximum of ${c.employeeLimit} employees.` : 'Access for the number of employees agreed with the Licensor.',
				'Secure cloud hosting.',
				'Standard software updates released during the subscription period.',
				'Standard email support.',
				'Access to the SessionPilot OPS web management portal.'
			]),
			p(
				c.employeeLimit
					? `Any increase beyond ${c.employeeLimit} employees shall require an upgraded license or a separate written agreement.`
					: 'Any increase in scope shall require an upgraded license or a separate written agreement.'
			),
			p('The License granted under this Agreement is non-exclusive, non-transferable and may not be sublicensed.')
		]
	},
	{
		heading: '5. License Term',
		body: (c) => [
			p(`This Agreement commences on ${c.effectiveDate} and remains valid until ${c.termEndDate}, unless terminated earlier in accordance with this Agreement.`),
			p('The Agreement may be renewed for additional one-year periods upon mutual written agreement of the Parties.')
		]
	},
];

/** Sections 7-19, rendered after the License Fee table. */
export const CONTRACT_SECTIONS_PART2: ContractSection[] = [
	{
		heading: '7. Customer Responsibilities',
		body: () => [
			p('The Licensee shall:'),
			ul([
				'Maintain a stable and active internet connection.',
				'Provide a device positioned for employee check-in and check-out where relevant.',
				'Ensure employees correctly use the attendance system.',
				'Maintain accurate employee records within the software.',
				'Notify the Licensor of any issues affecting attendance registration.'
			]),
			p('The Licensor shall not be responsible for inaccurate attendance records caused by:'),
			ul([
				'Internet outages.',
				'Hardware failures.',
				'Power failures.',
				'Incorrect employee information.',
				'Failure of employees to check in or out correctly.',
				'Misuse of the software by the Licensee or its employees.'
			])
		]
	},
	{
		heading: '8. Availability',
		body: () => [
			p('The Licensor shall use commercially reasonable efforts to maintain continuous availability of the hosted platform.'),
			p('Temporary interruptions may occur due to:'),
			ul(['Scheduled maintenance.', 'Security updates.', 'Third-party hosting interruptions.', 'Internet outages.', 'Force majeure events.'])
		]
	},
	{
		heading: '9. Support',
		body: () => [
			p('The annual license includes standard email support during normal business hours. Support includes:'),
			ul(['Software guidance.', 'Bug fixes.', 'Assistance with normal software operation.']),
			p('Support excludes:'),
			ul(['Customer hardware.', 'Customer networking.', 'Internet connectivity.', 'Third-party software.', 'IT infrastructure not supplied by the Licensor.'])
		]
	},
	{
		heading: '10. Data Ownership',
		body: () => [
			p('All employee attendance records and operational data entered into the software remain the property of the Licensee.'),
			p('The Licensor shall process such data solely for the purpose of operating, maintaining, securing, backing up, and supporting the licensed software.'),
			p('Upon termination, the Licensee may request an export of its data in a commonly used electronic format.')
		]
	},
	{
		heading: '11. Confidentiality',
		body: () => [
			p('Each Party agrees to maintain the confidentiality of all technical, financial, commercial, and operational information received from the other Party.'),
			p('Neither Party shall disclose confidential information to any third party except where required by law or with the prior written consent of the other Party.'),
			p('These obligations shall survive termination of this Agreement.')
		]
	},
	{
		heading: '12. Intellectual Property',
		body: (c) => [
			p(
				`SessionPilot OPS, including all software, source code, databases, user interfaces, documentation, trademarks, logos, designs, and related intellectual property rights, remain the exclusive property of ${c.licensor.name}.`
			),
			p('The Licensee receives only the right to use the software during the subscription period. The Licensee shall not:'),
			ul(['Copy the software.', 'Modify the software.', 'Reverse engineer the software.', 'Attempt to access source code.', 'Resell, sublicense or distribute the software.'])
		]
	},
	{
		heading: '13. Limitation of Liability',
		body: (c) => [
			p('The Licensor shall not be liable for:'),
			ul([
				'Loss of profits.',
				'Business interruption.',
				'Loss of revenue.',
				'Indirect or consequential damages.',
				'Employee attendance disputes.',
				'Payroll discrepancies caused by incorrect employee usage.',
				'Downtime resulting from internet providers or third-party services.'
			]),
			p(`The Licensor's total liability under this Agreement shall not exceed the annual license fee paid under this Agreement (${c.annualFeeLabel}).`)
		]
	},
	{
		heading: '14. Force Majeure',
		body: () => [
			p('Neither Party shall be liable for failure or delay in performance caused by circumstances beyond its reasonable control, including but not limited to:'),
			ul(['Natural disasters.', 'Fire.', 'Flood.', 'War.', 'Government actions.', 'Cyberattacks.', 'Internet failures.', 'Labour disputes.', 'Failure of third-party hosting providers.'])
		]
	},
	{
		heading: '15. Marketing and Reference Rights',
		body: (c) => [
			p(`The Licensee grants the Licensor the right to identify ${c.licensee.name} as a customer of SessionPilot OPS.`),
			p('The Licensor may use the Licensee\'s company name, logo, publicly available branding, and a general description of the implemented solution for marketing and business development purposes.'),
			p(
				"The Licensor shall not disclose confidential information, pricing, employee data, financial information, or any non-public operational information without the prior written consent of the Licensee."
			),
			p("The Licensee may withdraw this permission by providing thirty (30) days' written notice. Materials published before such withdrawal may continue to be used.")
		]
	},
	{
		heading: '16. Privacy and GDPR',
		body: () => [
			p('The Parties shall comply with all applicable privacy and data protection laws, including the General Data Protection Regulation (EU) 2016/679 (GDPR).'),
			p('The Licensee acts as the Data Controller. The Licensor acts as the Data Processor solely for the purpose of providing the licensed services.'),
			p('Where legally required, the Parties agree to enter into a separate Data Processing Agreement (DPA).')
		]
	},
	{
		heading: '17. Termination',
		body: () => [
			p(
				'Either Party may terminate this Agreement if the other Party materially breaches this Agreement and fails to remedy such breach within thirty (30) days after receiving written notice.'
			),
			p('Upon termination:'),
			ul(['Access to the software may be suspended.', 'Outstanding invoices remain payable.', 'The Licensee may request an export of its data before account closure.'])
		]
	},
	{
		heading: '18. Governing Law',
		body: () => [
			p('This Agreement shall be governed by and construed in accordance with the laws of The Netherlands.'),
			p('Any dispute arising out of or in connection with this Agreement shall be submitted to the competent courts of The Netherlands.')
		]
	},
	{
		heading: '19. Entire Agreement',
		body: () => [
			p(
				'This Agreement constitutes the complete agreement between the Parties regarding the licensing of SessionPilot OPS and supersedes all previous discussions, proposals, or agreements relating to its subject matter.'
			),
			p('Any amendment to this Agreement must be made in writing and signed by both Parties.')
		]
	}
];
