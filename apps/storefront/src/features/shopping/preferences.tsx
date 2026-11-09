'use client';

import {useSyncExternalStore} from 'react';
import {EMPTY_PREFERENCES, parsePreferences, toggleSaved} from './preferences-model.mjs';
import {getAudioContext, playSound} from './audio/sound-engine';
import {clickSoftSound} from './audio/click-soft';
import {successChimeSound} from './audio/success-chime';

const key = 'cevallos.shopping.v1';
const listeners = new Set<() => void>();
let current = EMPTY_PREFERENCES as ReturnType<typeof parsePreferences>;
let cachedRaw: string | null | undefined;
let persistent = true;

function getSnapshot() {
    if (persistent) {
        try {
            const raw = localStorage.getItem(key);
            if (raw !== cachedRaw) {
                current = parsePreferences(raw);
                cachedRaw = raw;
            }
        } catch {
            persistent = false;
        }
    }
    return current;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => { listeners.delete(listener); window.removeEventListener('storage', listener); };
}

function save(next: ReturnType<typeof parsePreferences>) {
    current = next;
    cachedRaw = JSON.stringify(next);
    try { localStorage.setItem(key, cachedRaw); } catch { persistent = false; }
    listeners.forEach(listener => listener());
}

export function useShoppingPreferences() {
    return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_PREFERENCES);
}

export function primeFeedback() {
    if (!getSnapshot().sound) return;
    try { void getAudioContext().resume().catch(() => {}); } catch { /* Audio is optional. */ }
}

export function playFeedback(kind: 'click' | 'success') {
    if (!getSnapshot().sound) return;
    const sound = kind === 'success' ? successChimeSound : clickSoftSound;
    void playSound(sound.dataUri, {volume: 0.14}).catch(() => {});
}

export function toggleSound() {
    const state = getSnapshot();
    save({...state, sound: !state.sound});
    primeFeedback();
    playFeedback('click');
}

export function toggleSavedProduct(product: {id: string; name: string; slug: string}) {
    const state = getSnapshot();
    save({...state, saved: toggleSaved(state.saved, product)});
    primeFeedback();
    playFeedback('click');
}
