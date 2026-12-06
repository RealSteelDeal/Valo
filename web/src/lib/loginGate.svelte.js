// Nach dem Anmelden (Freunde F6, Review): bis der Stand der Einwilligung geklärt ist, zeigt Start weder Inhalt noch
// Tab-Leiste; fehlt A bzw. gibt es eine neue Fassung, geht es gleich zu /einwilligung statt nach einem Aufblitzen.
export const loginGate = $state({ pending: false });
