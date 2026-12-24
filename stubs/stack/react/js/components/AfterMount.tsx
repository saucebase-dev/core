import {
    executeAfterMountCallbacks,
    type discoverModuleSetups,
} from '@saucebase/react/lib/moduleSetup';
import { useEffect, type ReactNode } from 'react';

/**
 * Runs the modules' afterMount() once the tree has mounted. It goes round the
 * whole app: the outermost component's effect runs after every effect below
 * it, and never on the server.
 */
export function AfterMount({
    setups,
    children,
}: {
    setups: ReturnType<typeof discoverModuleSetups>;
    children: ReactNode;
}) {
    useEffect(() => {
        executeAfterMountCallbacks(setups).catch(console.error);
    }, [setups]);

    return children;
}
