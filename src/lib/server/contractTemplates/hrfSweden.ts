// Verbatim HTML/CSS from ContractMaker/onboarding document generator .html -
// the offline HRF Sweden employment-certificate tool. Per explicit mandate,
// the generated PDF must use ONLY this exact style, so this file changes
// nothing about the markup or CSS - it only injects real field values into
// the same input/checkbox/radio elements the original tool has, so
// rendering it through a headless browser produces the same output the
// tool's own "print to PDF" button would.
import { IBM_PLEX_SANS_BASE64 } from './ibmPlexSansFont';

export interface HrfSwedenBusinessInfo {
	namn: string;
	telefon: string;
	adress: string;
	orgnr: string;
	arbetsplats: string;
}

function esc(value: unknown): string {
	if (value === null || value === undefined) return '';
	return String(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function checked(condition: boolean): string {
	return condition ? 'checked' : '';
}

export function renderHrfSwedenHtml(data: Record<string, unknown>, business: HrfSwedenBusinessInfo): string {
	const v = (key: string) => esc(data[key] ?? '');
	const anstform = String(data.anstform ?? '');
	const dateFor = (formKey: string, dateKey: string) => (anstform === formKey ? v(dateKey) : '');
	const grupp = String(data.grupp ?? '');
	const arbetstidTyp = String(data.arbetstid_typ ?? '');
	const kostTyp = String(data.kost_typ ?? '');
	const yrkesvanaTyp = String(data.yrkesvana_typ ?? '');

	return `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="UTF-8">
<title>Anställningsbevis</title>
<style>
  @font-face {
    font-family: 'IBM Plex Sans';
    font-style: normal;
    font-weight: 400 600;
    src: url(data:font/woff2;base64,${IBM_PLEX_SANS_BASE64}) format('woff2');
  }

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #f0ece4;
    --surface: #faf8f4;
    --border: #c8bfaa;
    --border-dark: #8a7d6a;
    --text: #1a1612;
    --text-muted: #6b5f52;
    --accent: #1a3a5c;
    --accent-light: #e8eef5;
    --check: #1a3a5c;
    --font: 'IBM Plex Sans', sans-serif;
    --mono: 'IBM Plex Mono', monospace;
  }

  body {
    font-family: var(--font);
    background: white;
    color: var(--text);
    min-height: 100vh;
    padding: 0;
  }

  .doc-wrapper {
    max-width: 860px;
    margin: 0 auto;
    padding: 0;
  }

  #document {
    background: var(--surface);
    border: 1px solid #999;
    width: 100%;
    font-size: 11px;
  }

  .doc-header {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0;
    border-bottom: 3px solid var(--text);
    padding: 16px 28px;
    align-items: start;
  }
  .company-name-display {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    text-align: left;
  }

  .section {
    border-bottom: 2px solid var(--text);
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .section-title {
    background: var(--text);
    color: #fff;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    padding: 4px 8px;
  }
  .section-body { padding: 0; }

  .field-grid {
    display: grid;
    border-top: 1px solid var(--border);
  }
  .field-grid.cols-1 { grid-template-columns: 1fr; }
  .field-grid.cols-2 { grid-template-columns: 1fr 1fr; }
  .field-grid.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
  .field-grid.cols-2-1 { grid-template-columns: 2fr 1fr; }
  .field-grid.cols-1-1-1r { grid-template-columns: 1fr 1fr 1fr; }
  .field-grid.cols-addr { grid-template-columns: 2fr 1fr 2fr; }

  .field {
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    padding: 4px 8px 5px;
    min-height: 36px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .field:last-child { border-right: none; }

  .field-label {
    font-size: 8px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    margin-bottom: 3px;
  }

  .field input[type="text"] {
    font-family: var(--font);
    font-size: 11px;
    font-weight: 400;
    border: none;
    background: transparent;
    color: var(--text);
    outline: none;
    width: 100%;
    padding: 1px 0;
  }

  .check-section { padding: 0; }
  .check-row {
    display: grid;
    grid-template-columns: 28px 200px 1fr 1fr;
    align-items: center;
    border-bottom: 1px solid var(--border);
    min-height: 26px;
    padding: 3px 8px;
    gap: 8px;
    font-size: 11px;
  }
  .check-row.indent { padding-left: 36px; grid-template-columns: 28px 180px 1fr 1fr; }
  .check-row.header-row { background: #f5f2ee; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted); }
  .check-row label { font-size: 11px; }
  .date-range { display: flex; align-items: center; gap: 4px; font-size: 10px; color: var(--text-muted); }
  .date-range input { width: 90px; font-size: 10px; font-family: var(--font); border: none; background: transparent; }

  .check-box {
    width: 11px; height: 11px;
    border: 1.5px solid var(--border-dark);
    background: #fff;
    appearance: none;
    -webkit-appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .check-box:checked { background: var(--check); border-color: var(--check); }
  .check-box:checked::after {
    content: '';
    display: block;
    width: 8px; height: 5px;
    border-left: 2px solid #fff;
    border-bottom: 2px solid #fff;
    transform: rotate(-45deg) translate(1px, -1px);
  }

  .radio-box {
    appearance: none; -webkit-appearance: none;
    width: 11px; height: 11px;
    border: 1.5px solid var(--border-dark);
    border-radius: 50%;
    background: #fff;
    flex-shrink: 0;
  }
  .radio-box:checked { background: var(--check); border-color: var(--check); }

  .group-select {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 8px 10px;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .group-option { display: flex; align-items: center; gap: 8px; font-size: 11px; }

  .time-field {
    display: flex;
    flex-direction: column;
    padding: 8px 10px;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    gap: 4px;
  }
  .tid-options { display: flex; gap: 16px; margin-top: 4px; }
  .tid-option { display: flex; align-items: center; gap: 6px; font-size: 11px; }
  .deltid-input { width: 50px; font-size: 11px; font-family: var(--font); border: none; background: transparent; }

  .salary-grid {
    display: grid;
    grid-template-columns: 1.2fr 1fr 1fr 1.2fr;
    border-top: 1px solid var(--border);
  }
  .kost-field, .yrkes-field {
    padding: 8px 10px;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .kost-options, .yrkes-options { display: flex; flex-direction: column; gap: 4px; margin-top: 4px; }
  .yrkes-options { flex-direction: row; flex-wrap: wrap; gap: 16px; }
  .kost-option, .yrkes-option { display: flex; align-items: center; gap: 8px; font-size: 11px; }
  .kost-amount, .yrkes-years { width: 60px; font-size: 11px; font-family: var(--font); border: none; background: transparent; }

  .notes-field {
    padding: 10px 10px;
    border-bottom: 1px solid var(--border);
    min-height: 40px;
  }
  .notes-field div { font-size: 11px; white-space: pre-wrap; }

  .sig-block {
    padding: 16px 10px 10px;
    border-bottom: 1px solid var(--border);
    font-size: 11px;
  }
  .sig-date { margin-bottom: 16px; display: flex; align-items: center; gap: 8px; }
  .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 8px; }
  .sig-line { border-top: 1px solid var(--text); padding-top: 4px; font-size: 10px; color: var(--text-muted); margin-top: 32px; }

  .doc-footer {
    padding: 8px 28px;
    font-size: 9px;
    color: var(--text-muted);
    text-align: center;
    line-height: 1.5;
    border-top: 1px solid var(--border);
  }

  @page { size: A4 portrait; margin: 8mm; }
</style>
</head>
<body>

<div class="doc-wrapper">
<div id="document">

  <div class="doc-header">
    <div class="company-name-display">${esc(business.namn) || 'HOTELL OCH RESTAURANG FACKET'}</div>
  </div>

  <div class="section">
    <div class="section-title">Företag</div>
    <div class="section-body">
      <div class="field-grid cols-2-1">
        <div class="field"><span class="field-label">Namn</span><input type="text" readonly value="${esc(business.namn)}" /></div>
        <div class="field"><span class="field-label">Telefon</span><input type="text" readonly value="${esc(business.telefon)}" /></div>
      </div>
      <div class="field-grid cols-2-1">
        <div class="field"><span class="field-label">Adress</span><input type="text" readonly value="${esc(business.adress)}" /></div>
        <div class="field"><span class="field-label">Organisationsnummer</span><input type="text" readonly value="${esc(business.orgnr)}" /></div>
      </div>
      <div class="field-grid cols-1">
        <div class="field"><span class="field-label">Arbetsplats</span><input type="text" readonly value="${esc(business.arbetsplats)}" /></div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Personuppgifter</div>
    <div class="section-body">
      <div class="field-grid cols-1-1-1r">
        <div class="field"><span class="field-label">Förnamn</span><input type="text" readonly value="${v('anst_fornamn')}" /></div>
        <div class="field"><span class="field-label">Efternamn</span><input type="text" readonly value="${v('anst_efternamn')}" /></div>
        <div class="field"><span class="field-label">Personnummer</span><input type="text" readonly value="${v('anst_personnummer')}" /></div>
      </div>
      <div class="field-grid cols-addr">
        <div class="field"><span class="field-label">Adress</span><input type="text" readonly value="${v('anst_adress')}" /></div>
        <div class="field"><span class="field-label">Postnummer</span><input type="text" readonly value="${v('anst_postnummer')}" /></div>
        <div class="field"><span class="field-label">Postadress</span><input type="text" readonly value="${v('anst_postadress')}" /></div>
      </div>
      <div class="field-grid cols-2-1">
        <div class="field"><span class="field-label">E-post</span><input type="text" readonly value="${v('anst_epost')}" /></div>
        <div class="field"><span class="field-label">Telefon</span><input type="text" readonly value="${v('anst_telefon')}" /></div>
      </div>
      <div class="field-grid cols-2-1">
        <div class="field"><span class="field-label">Anställningsnummer</span><input type="text" readonly value="${v('anst_nummer')}" /></div>
        <div class="field"><span class="field-label">Mobilnummer</span><input type="text" readonly value="${v('anst_mobil')}" /></div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Anställningsform (ange endast ett alternativ)</div>
    <div class="check-section">
      <div class="check-row">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'prov')} />
        <label>Provanställning</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('prov', 'anstform_from')}" /></div>
        <div class="date-range"><span>Tom</span><input type="text" readonly value="${dateFor('prov', 'anstform_tom')}" /></div>
      </div>
      <div class="check-row">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'tillsv')} />
        <label>Tillsvidareanställning</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('tillsv', 'anstform_from')}" /></div>
        <div class="date-range"></div>
      </div>

      <div class="check-row header-row"><span></span><span>Tidsbegränsade anställningar</span><span></span><span></span></div>

      <div class="check-row indent">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'allman')} />
        <label>Allmän visstidsanställning</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('allman', 'anstform_from')}" /></div>
        <div class="date-range"><span>Tom</span><input type="text" readonly value="${dateFor('allman', 'anstform_tom')}" /></div>
      </div>
      <div class="check-row indent">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'vikariat')} />
        <label>Vikariat</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('vikariat', 'anstform_from')}" /></div>
        <div class="date-range"><span>Tom</span><input type="text" readonly value="${dateFor('vikariat', 'anstform_tom')}" /></div>
      </div>
      <div class="check-row indent" style="grid-template-columns:28px 180px 1fr; gap:8px;">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'ejvikariat')} />
        <label>Icke tidsbestämt vikariat</label>
        <div style="display:flex;align-items:center;gap:8px;font-size:10px;color:var(--text-muted);flex-wrap:wrap;">
          <span>Från</span><input type="text" readonly value="${dateFor('ejvikariat', 'anstform_from')}" style="width:90px;font-size:11px;font-family:var(--font);border:none;background:transparent;" />
          <span>till dess namn/befattning</span><input type="text" readonly value="${anstform === 'ejvikariat' ? v('anstform_vikariat_for') : ''}" style="width:120px;font-size:11px;font-family:var(--font);border:none;background:transparent;" />
          <span>återkommer i tjänst dock längst till</span><input type="text" readonly value="${anstform === 'ejvikariat' ? v('anstform_max_tom') : ''}" style="width:90px;font-size:11px;font-family:var(--font);border:none;background:transparent;" />
        </div>
      </div>
      <div class="check-row indent">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'sason')} />
        <label>Säsongsarbete</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('sason', 'anstform_from')}" /></div>
        <div class="date-range"><span>Tom</span><input type="text" readonly value="${dateFor('sason', 'anstform_tom')}" /></div>
      </div>
      <div class="check-row indent">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'over67')} />
        <label>Arbetstagare som har fyllt 67 år</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('over67', 'anstform_from')}" /></div>
        <div class="date-range"><span>Tom</span><input type="text" readonly value="${dateFor('over67', 'anstform_tom')}" /></div>
      </div>
      <div class="check-row indent">
        <input type="checkbox" class="check-box" disabled ${checked(anstform === 'enstaka')} />
        <label>Anställning för enstaka dagar</label>
        <div class="date-range"><span>Från</span><input type="text" readonly value="${dateFor('enstaka', 'anstform_from')}" /></div>
        <div class="date-range"></div>
      </div>
    </div>
  </div>

  <div class="section work-section">
    <div class="section-title">Arbetstider och uppgifter om anställningen</div>
    <div style="display:grid;grid-template-columns:1fr 2fr 1fr;border-top:1px solid var(--border);">
      <div class="group-select">
        <span class="field-label">Anställning</span>
        <label class="group-option"><input type="radio" class="radio-box" disabled ${checked(grupp === 'grupp1')} /> Grupp 1, kvalificerat yrkesarbete</label>
        <label class="group-option"><input type="radio" class="radio-box" disabled ${checked(grupp === 'grupp2')} /> Grupp 2, yrkesarbete</label>
        <label class="group-option"><input type="radio" class="radio-box" disabled ${checked(grupp === 'grupp3')} /> Grupp 3, yrkesarbetare, ej fyllda 20 år</label>
      </div>
      <div style="border-right:1px solid var(--border);border-bottom:1px solid var(--border);padding:8px 10px;">
        <div class="field-label">Yrkesbenämning eller tjänstetitel</div>
        <input type="text" readonly value="${v('yrkesbenamning')}" style="font-family:var(--font);font-size:12px;font-weight:500;border:none;background:transparent;color:var(--text);width:100%;margin-top:4px;" />
        <div class="field-label" style="margin-top:12px;">Huvudsakliga arbetsuppgifter</div>
        <input type="text" readonly value="${v('huvudsakliga_arbetsuppgifter')}" style="font-family:var(--font);font-size:11px;border:none;background:transparent;color:var(--text);width:100%;margin-top:4px;" />
      </div>
      <div class="time-field">
        <span class="field-label">Genomsnittlig veckoarbetstid</span>
        <div class="tid-options"><label class="tid-option"><input type="radio" class="radio-box" disabled ${checked(arbetstidTyp === 'heltid')} /> Heltid</label></div>
        <div class="tid-options" style="margin-top:4px;">
          <label class="tid-option"><input type="radio" class="radio-box" disabled ${checked(arbetstidTyp === 'deltid')} /> Deltid</label>
          <input class="deltid-input" type="text" readonly value="${v('arbetstid_deltid_tim')}" />
          <span style="font-size:10px;color:var(--text-muted);">tim/v</span>
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Vid anställningens tillträde gäller</div>
    <div class="salary-grid">
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Månadslön</span><input type="text" readonly value="${v('manadslon')}" /></div>
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Timlön</span><input type="text" readonly value="${v('timlon')}" /></div>
      <div class="kost-field">
        <span class="field-label">Kost</span>
        <div class="kost-options">
          <label class="kost-option"><input type="radio" class="radio-box" disabled ${checked(kostTyp === 'kost')} /> Kost <input class="kost-amount" type="text" readonly value="${v('kost_belopp')}" /> kr/dag</label>
          <label class="kost-option"><input type="radio" class="radio-box" disabled ${checked(kostTyp === 'ejkost')} /> Ej kost</label>
        </div>
      </div>
      <div class="yrkes-field">
        <span class="field-label">Styrkt yrkesvana</span>
        <div class="yrkes-options">
          <label class="yrkes-option"><input type="radio" class="radio-box" disabled ${checked(yrkesvanaTyp === 'ja')} /> Ja <input class="yrkes-years" type="text" readonly value="${v('yrkesvana_ar')}" /> år</label>
          <label class="yrkes-option"><input type="radio" class="radio-box" disabled ${checked(yrkesvanaTyp === 'nej')} /> Nej</label>
        </div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;border-top:1px solid var(--border);">
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Uppflyttningsregler</span><input type="text" readonly value="${v('uppflyttningsregler') || 'HRF'}" /></div>
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Semester</span><input type="text" readonly value="${v('semester') || '25 sem.dagar enligt kollektivavtal'}" /></div>
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Arbetstillstånd / Uppehållstillstånd</span><input type="text" readonly value="${v('arbetstillstand')}" /></div>
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Läkarintyg / Friskintyg</span><input type="text" readonly value="${v('lakarintyg')}" /></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;border-top:1px solid var(--border);">
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Yrkeskod</span><input type="text" readonly value="${v('yrkeskod')}" /></div>
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Löneutbetalningsdag</span><input type="text" readonly value="${v('loneutbetalningsdag')}" /></div>
      <div class="field" style="border-bottom:1px solid var(--border);"><span class="field-label">Lönekontonummer</span><input type="text" readonly value="${v('lonekontonummer')}" /></div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Övriga villkor för anställningen</div>
    <div class="notes-field"><div>${v('ovriga_villkor')}</div></div>
  </div>

  <div class="section">
    <div class="sig-block">
      <div class="sig-date"><span>Ort och datum:</span><input type="text" readonly value="${v('ort_datum')}" style="width:220px;font-family:var(--font);font-size:11px;border:none;background:transparent;" /></div>
      <div class="sig-grid">
        <div><div class="sig-line">Arbetsgivarens underskrift</div></div>
        <div><div class="sig-line">Arbetstagarens underskrift</div></div>
      </div>
    </div>
  </div>

  <div class="doc-footer">
    Anställningen gäller i övrigt kollektivavtal för hotell- och restaurangpersonal träffat mellan VISITA och Hotell- och restaurangfacket (HRF)
  </div>

</div>
</div>
</body>
</html>`;
}
