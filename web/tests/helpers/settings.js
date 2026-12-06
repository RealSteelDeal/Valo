import { expect } from '@playwright/test';

// E2 (Verschlanken N14): Die Einstellungen sind eine Seite mit Akkordeons. Ein Anker öffnet sein Akkordeon
// (`#pulsgurt` und `#health-puls` öffnen „Puls & Verbindungen“); mit `goto: false` klappt der Helfer es auf der
// offenen Seite über die Zeile auf. Rückgabe: das `details` des Akkordeons.
const HOST = { pulsgurt: 'puls', 'health-puls': 'puls' };

export async function openSetting(page, id, { goto = true } = {}) {
	const acc = page.locator(`details#${HOST[id] || id}`);
	if (goto) await page.goto(`/einstellungen#${id}`);
	else if ((await acc.getAttribute('open')) === null) await acc.locator(':scope > summary').click();
	await expect(acc).toHaveAttribute('open', '');
	return acc;
}
