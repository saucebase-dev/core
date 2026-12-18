import { describe, expect, it, vi } from 'vitest';
import {
    getGlobalComponents,
    hasGlobalComponent,
    registerGlobalComponent,
    type GlobalComponentSlot,
} from './globalComponents';
import { executeModuleSetups } from './moduleSetup';
import {
    handleAction,
    registerAction,
    registerIcon,
    resolveIcon,
} from './navigation';

// Core's tests run without the framework installed: the corners' own rendering is covered
// in an app, by the E2E tests of the modules that use them.
vi.mock('./corners', () => ({ Corners: () => null }));

const Component = () => null;

describe('global components', () => {
    it('keeps what each slot was given', () => {
        expect(hasGlobalComponent('app::page.before')).toBe(false);

        registerGlobalComponent('app::page.before', Component);

        expect(hasGlobalComponent('app::page.before')).toBe(true);
        expect(getGlobalComponents('app::page.before')).toEqual([Component]);
        expect(getGlobalComponents('app::page.after')).toEqual([]);
    });

    it('renders lower order first, ties in registration order, default 100', () => {
        const First = () => null;
        const Default = () => null;
        const SameAsDefault = () => null;
        const Last = () => null;

        registerGlobalComponent('home::content.after', Last, { order: 200 });
        registerGlobalComponent('home::content.after', Default);
        registerGlobalComponent('home::content.after', SameAsDefault, {
            order: 100,
        });
        registerGlobalComponent('home::content.after', First, { order: 10 });

        expect(getGlobalComponents('home::content.after')).toEqual([
            First,
            Default,
            SameAsDefault,
            Last,
        ]);
    });

    it('keeps one entry when an edited component registers again', () => {
        // The dev server re-reads an edited file into a new component for the same file.
        // Left beside the old one, the server renders both and the browser hydrates one:
        // the other stays on the page, dead, over the live one.
        const before = { name: 'Launcher', __file: '/modules/x/Launcher.vue' };
        const after = { name: 'Launcher', __file: '/modules/x/Launcher.vue' };
        const other = { name: 'Other', __file: '/modules/x/Other.vue' };

        registerGlobalComponent('dashboard::content.before', before);
        registerGlobalComponent('dashboard::content.before', other);
        registerGlobalComponent('dashboard::content.before', after);

        expect(getGlobalComponents('dashboard::content.before')).toEqual([
            other,
            after,
        ]);
        expect(getGlobalComponents('dashboard::content.before')[1]).toBe(after);
    });

    it('keeps one entry when a component registers again', () => {
        // The dev server re-runs module setups on the server after an edit.
        const Banner = () => null;
        const Other = () => null;

        registerGlobalComponent('site::header.before', Banner, { order: 10 });
        registerGlobalComponent('site::header.before', Other, { order: 20 });
        registerGlobalComponent('site::header.before', Banner, { order: 30 });

        expect(getGlobalComponents('site::header.before')).toEqual([
            Other,
            Banner,
        ]);
    });

    it('accepts a slot a module declares itself', () => {
        const slot = 'blog::post.after' as GlobalComponentSlot;

        expect(getGlobalComponents(slot)).toEqual([]);

        registerGlobalComponent(slot, Component);

        expect(getGlobalComponents(slot)).toEqual([Component]);
    });
});

describe('navigation', () => {
    it('runs the handler registered for an action', () => {
        const handler = vi.fn();
        const event = {} as MouseEvent;

        registerAction('billing.portal', handler);
        handleAction('billing.portal', event);

        expect(handler).toHaveBeenCalledWith(event);
    });

    it('starts with no actions or icons of its own', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        handleAction('ui.theme.toggle', {} as MouseEvent);

        expect(warn).toHaveBeenCalledWith(
            'No handler registered for action: ui.theme.toggle',
        );
        expect(resolveIcon('dashboard')).toBeUndefined();
        warn.mockRestore();
    });

    it('resolves a registered icon', () => {
        registerIcon('billing', Component);

        expect(resolveIcon('billing')).toBe(Component);
    });
});

describe('the corners of the window', () => {
    // From core's own code, not the app's: an app made before the corners existed gets
    // them with a core update, where a module's floating component would otherwise not render.
    it('are rendered by core in a slot every app already has', async () => {
        const before = getGlobalComponents('app::page.after').length;

        await executeModuleSetups({});
        await executeModuleSetups({});

        expect(getGlobalComponents('app::page.after')).toHaveLength(before + 1);
    });
});
