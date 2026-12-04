'use client';

import {useSyncExternalStore} from 'react';
import {EMPTY_PREFERENCES, PREFERENCES_KEY, favoritesKey, parseFavorites, parsePreferences, toggleSaved, withoutLegacyFavorites} from './preferences-model.mjs';
import {getSessionCustomer, subscribeSession} from '@/features/authentication/session-store';
import {synthesize} from './audio/synthetic';

type Preferences = ReturnType<typeof parsePreferences>;
type SavedProduct = Preferences['saved'][number];

/**
 * Sonido: preferencia del navegador (`PREFERENCES_KEY`). Favoritos: una lista por cuenta (ECOMM-140), que solo se lee
 * con sesión; sin sesión, la lista está vacía y el corazón pide iniciar sesión.
 */
const listeners = new Set<() => void>();
let current: Preferences = EMPTY_PREFERENCES as Preferences;
let cachedRaw: string | null | undefined;
let cachedFavorites: string | null | undefined;
let cachedKey: string | null | undefined;
let persistent = true;
let legacyChecked = false;

function read(key: string) {
    return localStorage.getItem(key);
}

function write(key: string, value: string) {
    try { localStorage.setItem(key, value); } catch { persistent = false; }
}

function removeLegacyFavorites() {
    if (legacyChecked) return;
    legacyChecked = true;
    try {
        const cleaned = withoutLegacyFavorites(read(PREFERENCES_KEY));
        if (cleaned !== null) write(PREFERENCES_KEY, cleaned);
    } catch { /* sin almacenamiento: nada que limpiar */ }
}

function getSnapshot(): Preferences {
    if (!persistent) return current;
    try {
        removeLegacyFavorites();
        const raw = read(PREFERENCES_KEY);
        const key = favoritesKey(getSessionCustomer());
        const favorites = key ? read(key) : null;
        if (raw !== cachedRaw || favorites !== cachedFavorites || key !== cachedKey) {
            const {sound, soundChosen} = parsePreferences(raw);
            current = {sound, soundChosen, saved: key ? parseFavorites(favorites) : []};
            cachedRaw = raw;
            cachedFavorites = favorites;
            cachedKey = key;
        }
    } catch {
        persistent = false;
    }
    return current;
}

function notify() {
    listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    const unsubscribeSession = subscribeSession(listener);
    return () => { listeners.delete(listener); window.removeEventListener('storage', listener); unsubscribeSession(); };
}

export function useShoppingPreferences() {
    return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_PREFERENCES as Preferences);
}

export function primeFeedback() { /* Audio starts only on an opted-in interaction. */ }
export function playFeedback(kind: 'click' | 'success' | 'error' | 'cash') {
    if (getSnapshot().sound) synthesize(kind);
}

export function toggleSound() {
    const state = getSnapshot();
    const next = {sound: !state.sound, soundChosen: true};
    current = {...state, ...next};
    cachedRaw = JSON.stringify(next);
    write(PREFERENCES_KEY, cachedRaw);
    notify();
    primeFeedback();
    playFeedback('click');
}

/** Marca o quita un favorito de la cuenta con sesión. Sin sesión no guarda nada. */
export function toggleSavedProduct(product: SavedProduct) {
    const key = favoritesKey(getSessionCustomer());
    if (!key) return;
    const state = getSnapshot();
    const saved = toggleSaved(state.saved, product);
    current = {...state, saved};
    cachedFavorites = JSON.stringify(saved);
    cachedKey = key;
    write(key, cachedFavorites);
    notify();
    primeFeedback();
    playFeedback('click');
}
