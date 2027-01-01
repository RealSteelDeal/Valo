// „Kein Test ohne ausgeführte Prüfung“ (BACKLOG, Reste zu Paket G): Ein grüner Test, in dem kein einziges `expect` lief
// (z. B. weil alle Prüfungen in einem Zweig stehen, der nicht betreten wurde), prüft nichts. Der Lauf scheitert dann.
const hasExpect = (steps = []) => steps.some((s) => s.category === 'expect' || hasExpect(s.steps));

export default class CheckedReporter {
	empty = [];
	printsToStdio() { return false; }
	onTestEnd(test, result) {
		if (result.status === 'passed' && !hasExpect(result.steps)) this.empty.push(`${test.location.file.split('/').pop()}:${test.location.line} ${test.title}`);
	}
	async onEnd() {
		if (!this.empty.length) return undefined;
		console.error(`\nGrün, aber ohne eine ausgeführte Prüfung (expect):\n  ${this.empty.join('\n  ')}`);
		return { status: 'failed' };
	}
}
