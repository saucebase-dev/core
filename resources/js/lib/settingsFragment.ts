/**
 * Whether the settings modal is open, which section it shows, and how to change
 * either — all held in the URL fragment, e.g. `#settings/profile`.
 *
 * A fragment is used rather than a route because settings open *over* whatever
 * page the user is on: it never reaches the server, so no navigation happens and
 * the page behind the modal is left untouched. It still gives shareable links
 * and working back/forward buttons.
 */
export const PREFIX = 'settings';

/** Parse `#settings/profile` into its section, or null when not a settings link. */
export function parse(hash: string): { open: boolean; section: string | null } {
    const value = hash.replace(/^#/, '');

    if (value !== PREFIX && !value.startsWith(`${PREFIX}/`)) {
        return { open: false, section: null };
    }

    const section = value.slice(PREFIX.length + 1);

    return { open: true, section: section === '' ? null : section };
}

/** Settings were closed again before the browser announced that they opened. */
let openingCancelled = false;

/** Called when closing settings whose opening is still to be announced. */
export function cancelOpening(): void {
    openingCancelled = true;
}

/**
 * Put back a fragment that was dropped before the browser announced it.
 *
 * Setting a fragment changes the address at once, but `hashchange` fires later. Inertia
 * can write its own URL, without the fragment, in between: on the first page load it
 * does. The event still holds the address that was asked for. Only when opening: after
 * a section change, no fragment means the user closed settings.
 */
export function keepOpening(event: HashChangeEvent): void {
    const cancelled = openingCancelled;
    openingCancelled = false;

    const asked = new URL(event.newURL).hash;
    const opening =
        parse(asked).open && !parse(new URL(event.oldURL).hash).open;

    if (opening && !cancelled && window.location.hash === '') {
        window.history.replaceState(
            window.history.state,
            '',
            window.location.pathname + window.location.search + asked,
        );
    }
}
