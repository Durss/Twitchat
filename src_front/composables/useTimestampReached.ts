import { onScopeDispose, readonly, ref, watch, type Ref } from "vue";

//setTimeout overflows above this delay (~24.8 days) and fires immediately
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/**
 * Reactive flag that turns true once Date.now() reaches the timestamp (ms)
 * returned by the getter. A non-finite timestamp counts as reached.
 *
 * Schedules a single timeout instead of polling on every frame, so a template
 * reading it only re-renders when the flag actually flips.
 * Re-evaluated whenever the getter's value changes (ex: duration extended).
 */
export function useTimestampReached(getTimestamp: () => number): Readonly<Ref<boolean>> {
	const reached = ref(false);
	let timeout = -1;

	function update(timestamp: number): void {
		clearTimeout(timeout);
		const remaining = timestamp - Date.now();
		//"!(x > 0)" so NaN counts as reached
		reached.value = !(remaining > 0);
		if (!reached.value) {
			timeout = window.setTimeout(
				() => update(timestamp),
				Math.min(remaining, MAX_TIMEOUT_MS),
			);
		}
	}

	watch(getTimestamp, update, { immediate: true });

	onScopeDispose(() => clearTimeout(timeout));

	return readonly(reached);
}
