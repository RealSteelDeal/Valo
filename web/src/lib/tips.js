import { userField } from './userField.js';

// Zustand der Tipps und ausgeblendeten Plan-Check-Hinweise (users.tips), am Konto und offline nachgereicht.
// { v: 1, on, cats: { … }, seen: { '<tipId>' | 'plan:<key>': { first, state: 'shown'|'ok'|'never', until? } } }

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const STATES = ['shown', 'ok', 'never'];
const MAX_SEEN = 300;

export function validTips(v) {
	const o = isObj(v) ? { ...v } : {};
	const seen = {};
	for (const [k, e] of Object.entries(isObj(o.seen) ? o.seen : {})) {
		if (!isObj(e) || !STATES.includes(e.state)) continue;
		const x = { state: e.state };
		if (typeof e.first === 'string') x.first = e.first;
		if (typeof e.until === 'string') x.until = e.until;
		seen[k] = x;
	}
	const keys = Object.keys(seen);
	if (keys.length > MAX_SEEN) {
		// älteste „shown“ zuerst entfernen
		const drop = keys.filter((k) => seen[k].state === 'shown').sort((a, b) => String(seen[a].first).localeCompare(String(seen[b].first)));
		for (const k of drop.slice(0, keys.length - MAX_SEEN)) delete seen[k];
	}
	o.seen = seen;
	return o;
}

export const tipsState = userField('tips', {}, validTips);

/** Plan-Check-Hinweise ausblenden (Schlüssel aus plancheck.hideKeysOf). */
export function hide(keys, now = new Date()) {
	const st = tipsState.get();
	const seen = { ...st.seen };
	for (const k of [].concat(keys)) seen[`plan:${k}`] = { first: now.toISOString(), state: 'never' };
	return tipsState.set({ v: 1, ...st, seen });
}

export const isHidden = (key, state = tipsState.get()) => state?.seen?.[`plan:${key}`]?.state === 'never';

/** Ausgeblendete Plan-Check-Schlüssel als neues Set (nicht als $state halten). */
export const hiddenOf = (state = tipsState.get()) =>
	new Set(Object.entries(state?.seen || {}).filter(([k, e]) => k.startsWith('plan:') && e.state === 'never').map(([k]) => k.slice(5)));
