import {
    DocsContainer,
    type DocsContainerProps,
} from '@storybook/addon-docs/blocks';
import {
    createElement,
    type PropsWithChildren,
    useEffect,
    useState,
} from 'react';
import { GLOBALS_UPDATED } from 'storybook/internal/core-events';
import { create } from 'storybook/theming';

// Docs pages in the app's own fonts, not Storybook's.
const fonts = { fontBase: 'var(--font-sans)', fontCode: 'var(--font-mono)' };
const themes = {
    light: create({ base: 'light', ...fonts }),
    dark: create({ base: 'dark', ...fonts }),
};

type Globals = { theme?: string };

// The toolbar's value when the page opens. Docs contexts keep the globals in their store,
// which they don't declare: read it if it is there.
const initialTheme = (context: DocsContainerProps['context']) =>
    (context as unknown as { store?: { userGlobals?: { globals?: Globals } } })
        .store?.userGlobals?.globals?.theme;

/**
 * Every docs page in the toolbar's theme. The toolbar reaches a story through
 * withThemeByClassName, a decorator, so pages without stories (the design system's)
 * stayed light. Here Storybook's own blocks follow it through the docs theme, and the
 * app's tokens through `.dark` on <html>. A file of its own, the same in both stacks:
 * docs pages are React whatever the stack.
 */
export function DocsThemeContainer({
    context,
    children,
}: PropsWithChildren<DocsContainerProps>) {
    const [theme, setTheme] = useState(() => initialTheme(context));

    useEffect(() => {
        const follow = ({ globals }: { globals: Globals }) =>
            setTheme(globals.theme);
        context.channel.on(GLOBALS_UPDATED, follow);

        return () => context.channel.off(GLOBALS_UPDATED, follow);
    }, [context.channel]);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
    }, [theme]);

    return createElement(
        DocsContainer,
        { context, theme: themes[theme === 'dark' ? 'dark' : 'light'] },
        children,
    );
}
