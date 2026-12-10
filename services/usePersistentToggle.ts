import { useCallback, useEffect, useState } from 'react';

/**
 * A boolean UI preference (a panel being open, say) that survives reloads.
 *
 * Stored in localStorage as "1"/"0". Reading or writing can throw (storage
 * disabled, private mode quotas), in which case it quietly behaves like plain
 * state with `fallback` as the initial value.
 *
 * Storage is written only when the setter is called, never from an effect, so
 * mounting a component or receiving another tab's change can't write a stale
 * snapshot back over a newer value. Changes made in other tabs arrive through
 * the `storage` event; the handler re-reads storage rather than trusting the
 * event's `newValue`, which may already be outdated by the time it's delivered.
 */
export function usePersistentToggle(
    key: string,
    fallback: boolean,
): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void] {
    const [value, setValue] = useState<boolean>(() => read(key, fallback));

    // A different key is a different preference: load it instead of carrying
    // the previous key's value over (and never write that value into it).
    useEffect(() => {
        setValue(read(key, fallback));
    }, [key, fallback]);

    useEffect(() => {
        const onStorage = (e: StorageEvent) => {
            // key is null when another tab called localStorage.clear().
            if (e.storageArea !== localStorage || (e.key !== null && e.key !== key)) return;
            setValue(read(key, fallback));
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [key, fallback]);

    const set = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
        // Writing inside the updater keeps functional toggles (prev => !prev)
        // correct. StrictMode may run the updater twice; writing the same
        // value twice is harmless.
        setValue(prev => {
            const resolved = typeof next === 'function' ? next(prev) : next;
            write(key, resolved);
            return resolved;
        });
    }, [key]);

    return [value, set];
}

function read(key: string, fallback: boolean): boolean {
    try {
        const raw = localStorage.getItem(key);
        if (raw === '1') return true;
        if (raw === '0') return false;
    } catch {
        // Storage unavailable: fall through to the default.
    }
    return fallback;
}

function write(key: string, value: boolean): void {
    try {
        localStorage.setItem(key, value ? '1' : '0');
    } catch {
        // Not persisted; the in-memory state still works.
    }
}
