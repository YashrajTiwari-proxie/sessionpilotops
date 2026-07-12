// Agreement-type registry for Contract Maker. Each entry is a self-contained
// schema (sections -> fields) that both the employee-page form and the PDF
// renderer walk generically - adding a new agreement type later means adding
// a new object here, not touching the form or PDF code.

export interface ContractFieldOption {
	value: string;
	label: string;
}

export interface ContractField {
	key: string;
	label: string;
	type: 'text' | 'date' | 'number' | 'select' | 'radio' | 'textarea';
	options?: ContractFieldOption[];
	placeholder?: string;
	default?: string;
}

export interface ContractSection {
	heading: string;
	fields: ContractField[];
}

export interface ContractTypeDef {
	key: string;
	label: string;
	sections: ContractSection[];
	/** Static legal boilerplate printed at the bottom of the generated PDF. */
	footerText: string;
}

// Field labels are kept in Swedish, matching the real HRF ("Hotell och
// Restaurang Facket") collective-agreement employment certificate exactly -
// translating them would misrepresent a legal document. Transcribed from
// ContractMaker/onboarding document generator .html.
const HRF_SWEDEN: ContractTypeDef = {
	key: 'hrf_sweden',
	label: 'HRF Sweden (Hotel & Restaurant)',
	footerText:
		'Anställningen gäller i övrigt kollektivavtal för hotell- och restaurangpersonal träffat mellan VISITA och Hotell- och restaurangfacket (HRF)',
	sections: [
		{
			heading: 'Företag',
			fields: [
				{ key: 'foretag_namn', label: 'Namn', type: 'text', placeholder: 'Företagsnamn' },
				{ key: 'foretag_telefon', label: 'Telefon', type: 'text', placeholder: '0XX XXX XXX' },
				{ key: 'foretag_adress', label: 'Adress', type: 'text', placeholder: 'Gatuadress, postnummer och ort' },
				{ key: 'foretag_orgnr', label: 'Organisationsnummer', type: 'text', placeholder: 'XXXXXX-XXXX' },
				{ key: 'foretag_arbetsplats', label: 'Arbetsplats', type: 'text', placeholder: 'Namn på arbetsplatsen' }
			]
		},
		{
			heading: 'Personuppgifter',
			fields: [
				{ key: 'anst_fornamn', label: 'Förnamn', type: 'text' },
				{ key: 'anst_efternamn', label: 'Efternamn', type: 'text' },
				{ key: 'anst_personnummer', label: 'Personnummer', type: 'text', placeholder: 'ÅÅÅÅMMDD-XXXX' },
				{ key: 'anst_adress', label: 'Adress', type: 'text', placeholder: 'Gatuadress' },
				{ key: 'anst_postnummer', label: 'Postnummer', type: 'text', placeholder: 'XXX XX' },
				{ key: 'anst_postadress', label: 'Postadress', type: 'text', placeholder: 'Ort' },
				{ key: 'anst_epost', label: 'E-post', type: 'text', placeholder: 'epost@exempel.se' },
				{ key: 'anst_telefon', label: 'Telefon', type: 'text', placeholder: '+46 XXX XXX XXX' },
				{ key: 'anst_nummer', label: 'Anställningsnummer', type: 'text' },
				{ key: 'anst_mobil', label: 'Mobilnummer', type: 'text', placeholder: '+46 7XX XXX XXX' }
			]
		},
		{
			heading: 'Anställningsform (ange endast ett alternativ)',
			fields: [
				{
					key: 'anstform',
					label: 'Anställningsform',
					type: 'radio',
					options: [
						{ value: 'prov', label: 'Provanställning' },
						{ value: 'tillsv', label: 'Tillsvidareanställning' },
						{ value: 'allman', label: 'Allmän visstidsanställning' },
						{ value: 'vikariat', label: 'Vikariat' },
						{ value: 'ejvikariat', label: 'Icke tidsbestämt vikariat' },
						{ value: 'sason', label: 'Säsongsarbete' },
						{ value: 'over67', label: 'Arbetstagare som har fyllt 67 år' },
						{ value: 'enstaka', label: 'Anställning för enstaka dagar' }
					]
				},
				{ key: 'anstform_from', label: 'Från', type: 'date' },
				{ key: 'anstform_tom', label: 'Till och med', type: 'date' },
				{
					key: 'anstform_vikariat_for',
					label: 'Till dess namn/befattning återkommer i tjänst (icke tidsbestämt vikariat)',
					type: 'text'
				},
				{
					key: 'anstform_max_tom',
					label: 'Dock längst till och med (icke tidsbestämt vikariat)',
					type: 'date'
				}
			]
		},
		{
			heading: 'Arbetstider och uppgifter om anställningen',
			fields: [
				{
					key: 'grupp',
					label: 'Anställning',
					type: 'radio',
					options: [
						{ value: 'grupp1', label: 'Grupp 1, kvalificerat yrkesarbete' },
						{ value: 'grupp2', label: 'Grupp 2, yrkesarbete' },
						{ value: 'grupp3', label: 'Grupp 3, yrkesarbetare, ej fyllda 20 år' }
					]
				},
				{ key: 'yrkesbenamning', label: 'Yrkesbenämning eller tjänstetitel', type: 'text', placeholder: 'T.ex. Head Chef – Indian Cuisine' },
				{ key: 'huvudsakliga_arbetsuppgifter', label: 'Huvudsakliga arbetsuppgifter', type: 'text', placeholder: 'T.ex. As per SSYK code 3451' },
				{
					key: 'arbetstid_typ',
					label: 'Genomsnittlig veckoarbetstid',
					type: 'radio',
					options: [
						{ value: 'heltid', label: 'Heltid' },
						{ value: 'deltid', label: 'Deltid' }
					]
				},
				{ key: 'arbetstid_deltid_tim', label: 'Deltid, timmar/vecka', type: 'number' }
			]
		},
		{
			heading: 'Vid anställningens tillträde gäller',
			fields: [
				{ key: 'manadslon', label: 'Månadslön', type: 'text', placeholder: 'T.ex. 42000 SEK' },
				{ key: 'timlon', label: 'Timlön', type: 'text' },
				{
					key: 'kost_typ',
					label: 'Kost',
					type: 'radio',
					options: [
						{ value: 'kost', label: 'Kost' },
						{ value: 'ejkost', label: 'Ej kost' }
					]
				},
				{ key: 'kost_belopp', label: 'Kost, kr/dag', type: 'number' },
				{
					key: 'yrkesvana_typ',
					label: 'Styrkt yrkesvana',
					type: 'radio',
					options: [
						{ value: 'ja', label: 'Ja' },
						{ value: 'nej', label: 'Nej' }
					]
				},
				{ key: 'yrkesvana_ar', label: 'Styrkt yrkesvana, antal år', type: 'number' },
				{ key: 'uppflyttningsregler', label: 'Uppflyttningsregler – se kollektivavtal', type: 'text', default: 'HRF' },
				{ key: 'semester', label: 'Semester', type: 'text', default: '25 sem.dagar enligt kollektivavtal' },
				{ key: 'arbetstillstand', label: 'Arbetstillstånd / Uppehållstillstånd', type: 'text' },
				{ key: 'lakarintyg', label: 'Läkarintyg / Friskintyg', type: 'text' },
				{ key: 'yrkeskod', label: 'Yrkeskod', type: 'text', placeholder: 'T.ex. 3451' },
				{ key: 'loneutbetalningsdag', label: 'Löneutbetalningsdag', type: 'text', placeholder: 'T.ex. 27th' },
				{ key: 'lonekontonummer', label: 'Lönekontonummer', type: 'text' }
			]
		},
		{
			heading: 'Övriga villkor för anställningen',
			fields: [{ key: 'ovriga_villkor', label: 'Övriga villkor', type: 'textarea' }]
		},
		{
			heading: 'Underskrift',
			fields: [{ key: 'ort_datum', label: 'Ort och datum', type: 'text', placeholder: 'T.ex. Umeå–2026-04-08' }]
		}
	]
};

export const CONTRACT_TYPES: ContractTypeDef[] = [HRF_SWEDEN];

export function getContractType(key: string): ContractTypeDef | undefined {
	return CONTRACT_TYPES.find((t) => t.key === key);
}

/** Flat list of every field across a type's sections, for building/reading form data. */
export function allFields(type: ContractTypeDef): ContractField[] {
	return type.sections.flatMap((s) => s.fields);
}
