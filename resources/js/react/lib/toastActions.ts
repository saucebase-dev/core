import { router } from '@inertiajs/react';
import { toast } from 'sonner';

type ToastData = Saucebase.Core.Data.ToastData;

/** Where a toast's action button goes, by the type the server gave it. */
function handleToastAction(actionType: string, onClick: string): void {
    switch (actionType) {
        case 'route':
            router.visit(route(onClick));
            break;
        case 'url':
            router.visit(onClick);
            break;
        case 'external_url':
            window.location.href = onClick;
            break;
        default:
            console.warn(`Unknown toast action type: ${actionType}`);
    }
}

/** Shows the toast the server flashed, in the style its type names. */
export function showToast(toastProp: ToastData): void {
    if (!toastProp.message) return;

    const action = toastProp.action;
    const options = {
        description: toastProp.description,
        duration: toastProp.duration,
        position: toastProp.position,
        ...(action && {
            action: {
                label: action.label,
                onClick: () => {
                    if (action.onClick) {
                        handleToastAction(action.type || 'route', action.onClick);
                    }
                },
            },
        }),
    };

    switch (toastProp.type) {
        case 'success':
            toast.success(toastProp.message, options);
            break;
        case 'error':
            toast.error(toastProp.message, options);
            break;
        case 'info':
            toast.info(toastProp.message, options);
            break;
        case 'warning':
            toast.warning(toastProp.message, options);
            break;
        case 'loading':
            toast.loading(toastProp.message, options);
            break;
        default:
            toast(toastProp.message, options);
    }
}

/**
 * Shows the server's toasts: flashed on an Inertia visit (`page.flash`), or shared as
 * `props.toast` after a full redirect. Returns the function that stops listening.
 */
export function listenForToasts(): () => void {
    const stopFlash = router.on('flash', (event) => {
        const flashed = event.detail.flash.toast as ToastData | undefined;
        if (flashed) showToast(flashed);
    });
    const stopNavigate = router.on('navigate', (event) => {
        const shared = event.detail.page.props.toast as ToastData | undefined;
        if (shared) showToast(shared);
    });

    return () => {
        stopFlash();
        stopNavigate();
    };
}
