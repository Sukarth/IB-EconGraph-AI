import { useCallback, useEffect, useState } from 'react';

/**
 * A boolean UI preference (a panel being open, say) that survives reloads.
 *
 * Stored in localStorage as "1"/"0". Reading or writing can throw (storage
 * disabled, private mode quotas), in which case it quietly behaves like plain
 * state with `fallback` as the initial value.
 *
 * Other tabs on the same origin pick up changes through the `storage` event,
 * so closing a panel in one tab doesn't leave it reopening in another.
 */
export function usePersistentToggle(
    key: string,
    fallback: boolean,
): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void] {
    const [value, setValue] = useState<boolean>(() => read(key, fallback));

    useEffect(() => {
        try {
            localStorage.setItem(key, value ? '1' : '0');
        } catch {
            // Not persisted; the in-memory state still works.
        }
    }, [key, value]);

    useEffect(() => {
        const onStorage = (e: StorageEvent) => {
            if (e.key !== key || e.storageArea !== localStorage) return;
            setValue(parse(e.newValue, fallback));
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [key, fallback]);

    const set = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
        setValue(prev => (typeof next === 'function' ? next(prev) : next));
    }, []);

    return [value, set];
}

function read(key: string, fallback: boolean): boolean {
    try {
        return parse(localStorage.getItem(key), fallback);
    } catch {
        return fallback;
    }
}

function parse(raw: string | null, fallback: boolean): boolean {
    if (raw === '1') return true;
    if (raw === '0') return false;
    return fallback;
}
