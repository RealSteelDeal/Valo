import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTitle } from '../../src/lib/fitLine.js';
import { lastSetLabel } from '../../src/lib/cardline.js';

test('Titel der Einheit: Name in Zeile 1, Zusatz (Klammer, Komma, „am …“, „sitzend“ …) in Zeile 2 (Lukas 18. 12. 2026)', () => {
	assert.deepEqual(splitTitle('Bankdrücken (Langhantel)'), { main: 'Bankdrücken', sub: '(Langhantel)', sep: ' ' });
	assert.deepEqual(splitTitle('Latzug, enger neutraler Griff'), { main: 'Latzug', sub: 'enger neutraler Griff', sep: ', ' });
	assert.deepEqual(splitTitle('Beinpresse'), { main: 'Beinpresse', sub: '', sep: '' });
	assert.deepEqual(splitTitle('Superman (Rückenstrecken am Boden)').main, 'Superman');
	// Klammer zuerst: Komma in der Klammer bleibt im Zusatz
	assert.deepEqual(splitTitle('Latzug (eng, neutral)'), { main: 'Latzug', sub: '(eng, neutral)', sep: ' ' });
	assert.deepEqual(splitTitle('Brustpresse am Kabelturm, stehend'), { main: 'Brustpresse', sub: 'am Kabelturm, stehend', sep: ' ' });
	assert.deepEqual(splitTitle('Hüftbeuger-Dehnung im Halbkniestand'), { main: 'Hüftbeuger-Dehnung', sub: 'im Halbkniestand', sep: ' ' });
	assert.deepEqual(splitTitle('Schulterdrücken sitzend (Kurzhantel)'), { main: 'Schulterdrücken', sub: 'sitzend (Kurzhantel)', sep: ' ' });
	assert.deepEqual(splitTitle('Brustpresse Maschine, neutraler Griff').main, 'Brustpresse');
	// Name und Zusatz ergeben zusammen wieder den ganzen Namen (Vorleser hört ihn vollständig)
	for (const n of ['Seitliche Ausfallschritte', 'Kreuzheben einbeinig', 'Dips an Bank oder Stuhl']) {
		const r = splitTitle(n);
		assert.equal(r.main + r.sep + r.sub, n);
	}
});

test('Letztes Mal je Satz: der passende Arbeitssatz vom letzten Mal, sonst null', () => {
	const sets = [{ kg: 30, reps: 12 }, { kg: 32.5, reps: 10 }];
	const format = (x) => `${x.kg} kg × ${x.reps}`;
	assert.deepEqual(lastSetLabel({ sets, index: 1, format }), { lead: 'Letztes Mal Satz 2:', value: '32.5 kg × 10' });
	assert.equal(lastSetLabel({ sets, index: 2, format }), null);
	assert.equal(lastSetLabel({ sets: [], index: 0, format }), null);
});
