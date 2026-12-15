/** Fisher-Yates: una copia barajada, sin cambiar la lista original. `random` se reemplaza en las pruebas. */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
