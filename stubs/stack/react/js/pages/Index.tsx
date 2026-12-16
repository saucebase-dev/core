import { GlobalComponents } from '@/components/GlobalComponents';
import { Button } from '@/components/ui/button';
import type { Module, SceneSlot } from '@/components/ui/saucebase';
import {
    customModule,
    ModuleCard,
    ModuleModal,
    ModuleScene,
    RotatingWord,
    useModuleList,
} from '@/components/ui/saucebase';
import { Skeleton } from '@/components/ui/skeleton';
import SiteLayout from '@/layouts/SiteLayout';
import { useSettings } from '@saucebase/react/hooks/useSettings';
import { useT } from '@saucebase/react/i18n';
import { BookOpen, Pause, Play } from 'lucide-react';
import { useState } from 'react';

// The verbs the headline goes through. Short, and about as wide as each other.
const VERBS = ['build', 'ship', 'launch', 'design', 'sell', 'create'];

export default function Index() {
    const t = useT();
    const settings = useSettings();
    // The site's modules, read in the browser; your own module's card comes first.
    const { modules, failed } = useModuleList();
    const custom = customModule();
    const [selectedMod, setSelectedMod] = useState<Module | null>(null);
    const [paused, setPaused] = useState(false);

    // The modules round the hub in the hero: the site's first eight. The bulb in the middle is the user's own idea.
    const slots: SceneSlot[] = (modules ?? []).slice(0, 8).map((module) => ({
        id: module.id,
        name: module.title,
        icon: module.icon,
    }));

    return (
        <SiteLayout title={settings.general.site_tagline ?? undefined}>
            <main className="w-full">
                <GlobalComponents position="home::content.before" />

                {/* The hero: the question on the left, the modules round the user's idea behind it. */}
                <section className="overflow-x-clip" data-testid="home-hero">
                    <div className="relative mx-auto flex w-full max-w-7xl flex-col px-6 pt-16 pb-20 md:px-8 lg:min-h-[38rem] lg:justify-center lg:py-24">
                        {/* The floor fills the section, clipped to it, and fades out towards the top, the left and the bottom. */}
                        <div className="relative order-last -mx-6 mt-10 h-96 overflow-hidden [mask-image:radial-gradient(closest-side,black_60%,transparent)] md:-mx-8 lg:absolute lg:inset-0 lg:order-none lg:m-0 lg:h-auto lg:[mask-image:linear-gradient(to_right,transparent_4%,black_62%),linear-gradient(to_bottom,transparent_6%,black_42%),linear-gradient(to_top,transparent_2%,black_24%)] lg:[mask-composite:intersect]">
                            <ModuleScene
                                slots={slots}
                                paused={paused}
                                className="absolute top-1/2 left-1/2 w-[26rem] -translate-1/2 lg:left-[71%] lg:w-[40rem]"
                                testId="home-hero-figure"
                                onRound={(rounds) =>
                                    rounds === 3 && setPaused(true)
                                }
                            />
                        </div>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            className="absolute right-6 bottom-6 z-10 md:right-8"
                            aria-label={t('Pause the animation')}
                            aria-pressed={paused}
                            data-testid="home-hero-pause"
                            onClick={() => setPaused(!paused)}
                        >
                            {paused ? (
                                <Play aria-hidden="true" />
                            ) : (
                                <Pause aria-hidden="true" />
                            )}
                        </Button>

                        <div className="relative z-10 flex max-w-xl min-w-0 flex-col">
                            {/* Three lines set as one block: the question, the verb that changes, and the day, bigger and in the serif. */}
                            <h1 className="text-[2.1875rem] leading-[1.05] font-medium tracking-[-0.04em] lg:text-[2.5rem]">
                                <span className="block">
                                    {t('What are you going')}
                                </span>
                                <span className="block text-[1.86em] leading-[1.1]">
                                    {t('to')}{' '}
                                    <RotatingWord
                                        words={VERBS.map((verb) => t(verb))}
                                        paused={paused}
                                        className="text-link"
                                    />
                                </span>
                                <span className="mt-1 block w-fit font-serif text-[2.65em] leading-[0.95] tracking-[-0.03em] italic">
                                    {t('today?')}
                                </span>
                            </h1>
                            <p className="text-muted-foreground mt-6 max-w-[40ch] text-[1.328rem] leading-normal font-medium tracking-[-0.025em]">
                                <span className="text-foreground">
                                    {t('Your foundation is ready.')}
                                </span>{' '}
                                {t(
                                    'Add the modules you need, and build the rest.',
                                )}
                            </p>
                            <div className="mt-12 flex flex-wrap items-center gap-3">
                                <Button size="lg" asChild>
                                    <a
                                        href="https://docs.saucebase.dev/"
                                        data-testid="home-read-docs"
                                    >
                                        <BookOpen aria-hidden="true" />
                                        {t('Read the docs')}
                                    </a>
                                </Button>
                                <Button size="lg" variant="outline" asChild>
                                    <a
                                        href="https://github.com/saucebase-dev/saucebase"
                                        data-testid="home-view-github"
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.3v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
                                        </svg>
                                        {t('View on GitHub')}
                                    </a>
                                </Button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* The modules: the installed ones marked, a click opens a module's details. */}
                <section
                    className="mx-auto w-full max-w-7xl px-6 pb-24 md:px-8"
                    data-testid="home-modules"
                >
                    <div className="mb-6 flex flex-col gap-1">
                        <h2 className="text-2xl font-semibold tracking-[-0.02em]">
                            {t('Modules')}
                        </h2>
                        <p className="text-muted-foreground">
                            {t(
                                'Pick one to see what it adds and how to install it.',
                            )}
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {[custom, ...(modules ?? [])].map((mod, index) => (
                            <ModuleCard
                                key={mod.id}
                                module={mod}
                                index={index}
                                onSelect={setSelectedMod}
                            />
                        ))}
                        {/* Room for the site's modules while they arrive, so the page doesn't jump. */}
                        {!modules &&
                            !failed &&
                            Array.from({ length: 7 }, (_, n) => (
                                <Skeleton
                                    key={n}
                                    className="h-[9.5rem] rounded-xl"
                                />
                            ))}
                    </div>
                    {failed && (
                        <p
                            className="text-muted-foreground mt-6 text-sm"
                            data-testid="home-modules-offline"
                        >
                            {t("Couldn't load the module list.")}{' '}
                            <a
                                href="https://saucebase.dev/modules"
                                className="text-link underline-offset-4 hover:underline"
                            >
                                {t('See every module on saucebase.dev')}
                            </a>
                        </p>
                    )}
                </section>

                <GlobalComponents position="home::content.after" />
            </main>

            <ModuleModal
                selectedMod={selectedMod}
                onClose={() => setSelectedMod(null)}
            />
        </SiteLayout>
    );
}
