// Widget „Valo heute“ auffrischen (iPhone-App): sammelt den Stand aus dem Gerätespeicher und legt ihn ab. Eine Quelle für
// alle Anlässe: Start, gespeicherte Einheit, Aktivität und jedes Verlassen der App (Plan, Routinen, Pause, Design geändert).
import { pb } from './pb.js';
import { cachedCatalog, routines } from './data.js';
import { readOutbox, readUploaded, recentUploads } from './outbox.js';
import { readActivityQueue, readUploadedActivities, recentActivityUploads } from './activityOutbox.js';
import { cachedStatsData, buildEntries, buildActivities, weekSummary } from './stats.js';
import { goalLog, goalOf } from './goal.js';
import { progress, pausedDays, breakGoal } from './progressField.js';
import { hiddenIds } from './deleteHidden.js';
import { readNotify } from './notify.js';
import { parsePbDate } from './legacy.js';
import { weekSlots } from './today.js';
import { cssToHex } from './liveActivity.js';
import { pushWidget, widgetSupported } from './widgetData.js';

/** Kraft und Ausdauer in den Farben der Ringe auf Start (WeekRings). */
function tint() {
	const css = globalThis.getComputedStyle?.(document.documentElement);
	return css ? { kraft: cssToHex(css.getPropertyValue('--primary')), ausdauer: cssToHex(css.getPropertyValue('--info')) } : null;
}

export async function syncWidget(now = new Date()) {
	if (!widgetSupported() || !pb.authStore.isValid) return false;
	const catalog = cachedCatalog();
	if (!catalog.templates.length) return false;
	const user = pb.authStore.record, cache = cachedStatsData(), hidden = hiddenIds(), prog = progress.get();
	const entries = buildEntries(cache, [...readOutbox(), ...recentUploads(readUploaded(), cache?.at)], catalog).filter((e) => !hidden.has(e.id));
	const activities = buildActivities(cache, readActivityQueue(), recentActivityUploads(readUploadedActivities(), cache?.at));
	const plan = readNotify(user?.notify).plan, list = routines(catalog.templates), paused = pausedDays(prog);
	const created = parsePbDate(user?.created);
	const slots = weekSlots({ entries, plan, list, now, activities, paused, since: Number.isFinite(created) ? new Date(created) : null });
	const week = weekSummary(entries, { goal: breakGoal(goalOf(goalLog.get(), catalog.templates), prog), now, weeks: 1, activities }).at(-1);
	return pushWidget({ plan, list, slots, week, now, paused, tint: tint() });
}
