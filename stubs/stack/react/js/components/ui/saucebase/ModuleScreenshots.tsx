import { Button } from '@/components/ui/button';
import { useT } from '@saucebase/react/i18n';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Screenshot } from './index';

export function ModuleScreenshots({
    title,
    screenshots,
}: {
    title: string;
    screenshots: Screenshot[];
}) {
    const t = useT();
    const track = useRef<HTMLDivElement>(null);
    const [current, setCurrent] = useState(0);

    // Native scroll snapping does the sliding: swipe, trackpad and keys work without a library.
    // The scroll alone sets `current`: setting it here too made the count flick back
    // while the smooth scroll was still short of halfway.
    function go(index: number) {
        const el = track.current;
        if (!el) return;
        el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
    }

    function onScroll() {
        const el = track.current;
        if (el?.clientWidth)
            setCurrent(Math.round(el.scrollLeft / el.clientWidth));
    }

    const alt = (n: number) =>
        screenshots[n].caption ?? `${title}, ${n + 1} / ${screenshots.length}`;

    return (
        <section
            aria-label={t('Screenshots of :title', { title })}
            aria-roledescription="carousel"
            className="flex flex-col gap-2"
        >
            <div className="relative">
                <div
                    ref={track}
                    // Focusable, so the arrow keys scroll it.
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                    tabIndex={0}
                    className="bg-muted flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-lg border"
                    onScroll={onScroll}
                >
                    {screenshots.map((shot, n) => (
                        <figure
                            key={shot.light}
                            role="group"
                            aria-roledescription="slide"
                            aria-label={`${n + 1} / ${screenshots.length}`}
                            aria-hidden={n !== current}
                            className="relative w-full shrink-0 snap-center"
                        >
                            {/* The one for the app's theme; the other isn't loaded while hidden. */}
                            <img
                                src={shot.light}
                                alt={alt(n)}
                                loading="lazy"
                                className="aspect-[16/10] w-full object-cover object-top dark:hidden"
                            />
                            <img
                                src={shot.dark}
                                alt={alt(n)}
                                loading="lazy"
                                className="hidden aspect-[16/10] w-full object-cover object-top dark:block"
                            />
                            {/* Two layers, so hover can fade the gradient into a solid bar (a gradient can't transition).
                                The solid one starts 12px down: the same padding above the text as below.
                                No backdrop blur: Chrome lets a backdrop filter escape the track's rounded corners. */}
                            {shot.caption && (
                                <figcaption className="absolute inset-x-0 bottom-0 isolate px-3 pt-6 pb-3 text-sm text-white before:absolute before:inset-0 before:-z-10 before:bg-linear-to-t before:from-black/70 before:to-transparent before:transition-opacity before:duration-300 after:absolute after:inset-x-0 after:top-3 after:bottom-0 after:-z-10 after:bg-black/70 after:opacity-0 after:transition-opacity after:duration-300 hover:before:opacity-0 hover:after:opacity-100">
                                    {shot.caption}
                                </figcaption>
                            )}
                        </figure>
                    ))}
                </div>

                {/* shadcn's carousel arrows (base style), on the image rather than outside the modal. */}
                {screenshots.length > 1 && (
                    <>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            className="absolute inset-y-0 left-3 my-auto touch-manipulation rounded-full"
                            aria-label={t('Previous screenshot')}
                            disabled={current === 0}
                            onClick={() => go(current - 1)}
                        >
                            <ChevronLeft aria-hidden="true" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            className="absolute inset-y-0 right-3 my-auto touch-manipulation rounded-full"
                            aria-label={t('Next screenshot')}
                            disabled={current === screenshots.length - 1}
                            onClick={() => go(current + 1)}
                        >
                            <ChevronRight aria-hidden="true" />
                        </Button>
                    </>
                )}
            </div>

            {screenshots.length > 1 && (
                <p className="text-muted-foreground text-center text-sm tabular-nums">
                    {current + 1} / {screenshots.length}
                </p>
            )}
        </section>
    );
}
