import { setTheme } from '@/hooks/useTheme';
import { registerAction, registerIcon } from '@saucebase/react/lib/navigation';
import {
    BookOpen,
    CircleHelp,
    LayoutDashboard,
    ShieldCheck,
    SquareTerminal,
} from 'lucide-react';
import IconGithub from '~icons/simple-icons/github';

/**
 * The app's own navigation actions and icons. Called once from the app entry, before
 * the modules register theirs.
 */
export function registerNavigationDefaults(): void {
    registerAction('ui.theme.toggle', (event: MouseEvent) => {
        event.preventDefault();
        const isDark = document.documentElement.classList.contains('dark');
        setTheme(isDark ? 'light' : 'dark', null, false);
    });

    registerIcon('dashboard', SquareTerminal);
    registerIcon('github', IconGithub);
    registerIcon('admin', ShieldCheck);
    registerIcon('documentation', CircleHelp);
    registerIcon('docs', BookOpen);
    registerIcon('home', LayoutDashboard);
}
