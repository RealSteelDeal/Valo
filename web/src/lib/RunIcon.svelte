<script>
	// Laufen (Aktivität außerhalb des Studios): dieselbe Läuferfigur wie „Laufen (draußen)“ der Cardio-Aktivitäten
	// (activityIcons.js), damit Laufen überall gleich aussieht und nicht dem Tab „Körper“ (`person-arms-spread`) gleicht.
	import ActivityIcon from './ActivityIcon.svelte';

	let { class: cls = '' } = $props();
</script>

<ActivityIcon key="laufen" class={cls} />
