import AppLayout from '@/layouts/AppLayout';
import { useT } from '@saucebase/react/i18n';

const title = 'Dashboard';

export default function Dashboard() {
    const t = useT();

    return (
        <AppLayout title={t(title)} breadcrumbs={[{ title: t(title) }]}>
            {/* Placeholders, as in Laravel's starter kits: this page is yours to fill. */}
            <div
                className="flex flex-1 flex-col gap-4 p-6"
                data-testid="dashboard"
            >
                <div className="grid auto-rows-min gap-4 md:grid-cols-3">
                    {[1, 2, 3].map((n) => (
                        <div
                            key={n}
                            className="bg-muted/50 border-foreground/15 aspect-video rounded-xl border border-dashed"
                        />
                    ))}
                </div>
                <div className="bg-muted/50 border-foreground/15 h-40 rounded-xl border border-dashed" />
            </div>
        </AppLayout>
    );
}
