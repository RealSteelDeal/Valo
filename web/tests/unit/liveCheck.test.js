// Prüfung nach dem Ausrollen (.github/scripts/live-check.sh): „nicht erreichbar“ ist etwas anderes als „falsche Version“.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = new URL('../../../', import.meta.url).pathname;
const SHA = 'abc123';

async function check(url) {
	const env = { ...process.env, NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1', APP_URL: url, TRIES: '4', CONNECT_TRIES: '2', PAUSE: '0' };
	const p = spawn(`${ROOT}.github/scripts/live-check.sh`, [SHA], { env });
	let out = '';
	p.stdout.on('data', (d) => (out += d));
	const [code] = await once(p, 'close');
	return { code, out };
}

/** Server, der je Pfad eine Liste von Antworten abarbeitet (die letzte bleibt). */
async function withServer(answers, run) {
	const server = createServer((req, res) => {
		const list = answers[req.url.split('?')[0]] || [[404, '']];
		const [status, body] = list.length > 1 ? list.shift() : list[0];
		res.writeHead(status);
		res.end(typeof body === 'string' ? body : JSON.stringify(body));
	});
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	const url = `http://127.0.0.1:${server.address().port}`;
	try { return await run(url); } finally { server.close(); }
}
const about = { operator_ok: true, ip_header: true, version: SHA };

test('live und in Ordnung: 0, auch nach 502 während des Neustarts und der alten Version', async () => {
	const r = await withServer({ '/version.json': [[502, ''], [200, { sha: 'alt' }], [200, { sha: SHA }]], '/api/about': [[502, ''], [200, about]] }, check);
	assert.equal(r.code, 0, r.out);
});

test('alte Version bleibt: 1 mit beiden Versionen', async () => {
	const r = await withServer({ '/version.json': [[200, { sha: 'alt' }]] }, check);
	assert.equal(r.code, 1);
	assert.match(r.out, /::error::.*'alt' statt abc123/);
});

test('Server antwortet nur mit Fehlern: 1, nicht „nicht erreichbar“', async () => {
	assert.equal((await withServer({ '/version.json': [[502, '']] }, check)).code, 1);
});

test('/api/about weicht ab: 1', async () => {
	const r = await withServer({ '/version.json': [[200, { sha: SHA }]], '/api/about': [[200, { ...about, ip_header: false }]] }, check);
	assert.equal(r.code, 1);
	assert.match(r.out, /::error::\/api\/about weicht ab/);
});

test('/api/about antwortet nie: 1', async () => {
	assert.equal((await withServer({ '/version.json': [[200, { sha: SHA }]], '/api/about': [[502, '']] }, check)).code, 1);
});

test('keine Verbindung: 3', async () => {
	const url = await withServer({}, async (u) => u);
	const r = await check(url);
	assert.equal(r.code, 3, r.out);
});

test('image.yml: zweiter Rechner nur bei „nicht erreichbar“, dann ohne Nachsicht', () => {
	const yml = readFileSync(`${ROOT}.github/workflows/image.yml`, 'utf8');
	const second = yml.slice(yml.indexOf('\n  live-check:'));
	assert.match(second, /needs: deploy\n\s+if: needs\.deploy\.outputs\.unreachable == 'true'/);
	assert.match(second, /exit "\$code"\n$/);
	assert.match(yml, /unreachable: \$\{\{ steps\.live\.outputs\.unreachable \}\}/);
});
