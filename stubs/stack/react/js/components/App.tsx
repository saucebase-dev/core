import { listenForToasts } from '@saucebase/react/lib/toastActions';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import DynamicDialog from './DynamicDialog';
import SettingsModal from './SettingsModal';
import { Toaster } from './ui/sonner';

interface AppProps {
    children: ReactNode;
}

export default function App({ children }: AppProps) {
    useEffect(() => listenForToasts(), []);

    return (
        <>
            <Toaster />
            <DynamicDialog />
            <SettingsModal />
            {children}
        </>
    );
}
