import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';

// How long a letter takes to come and to go, in milliseconds.
const TYPE = 90;
const ERASE = 45;

// The cursor: a bar after the last letter, a little apart, in the text's own colour. It blinks, with no fade.
const CURSOR_STYLE = `.sb-cursor{display:inline-block;width:.06em;height:.8em;margin-left:.14em;translate:0 .08em;background:color-mix(in oklab,var(--foreground) 80%,transparent);animation:sb-cursor-blink 1s steps(1) infinite}@keyframes sb-cursor-blink{50%{opacity:0}}@media (prefers-reduced-motion:reduce){.sb-cursor{animation:none}}`;
const CURSOR = <span className="sb-cursor" />;

/**
 * One word of a sentence, typed: written letter by letter with a cursor after it,
 * kept a while, deleted, and the next word written. Screen readers hear the first
 * word only, and readers who asked for less motion see it stay.
 */
export function RotatingWord({
    words,
    paused = false,
    seconds = 1.6,
    reserve = false,
    className,
}: {
    words: string[];
    /** Stops on a whole word: the one being written, or the next if one is being deleted. */
    paused?: boolean;
    /** How long each word stays once written. */
    seconds?: number;
    /** Keeps room for the longest word, so what stands round it never moves. */
    reserve?: boolean;
    className?: string;
}) {
    const calm = useReducedMotion();
    // Which word, how many of its letters show, and whether they are being deleted.
    const [{ index, shown, erasing }, setState] = useState({
        index: 0,
        shown: words[0].length,
        erasing: false,
    });
    const word = words[index];

    useEffect(() => {
        const full = shown === word.length;

        // A pause waits for a whole word: one half written or half deleted is finished first.
        if (calm || (paused && full && !erasing)) return;

        // A written word stays; otherwise the next letter comes or goes.
        let wait = full ? seconds * 1000 : TYPE;
        if (erasing) wait = ERASE;

        const timer = window.setTimeout(
            () =>
                setState((now) => {
                    if (!now.erasing) {
                        return full
                            ? { ...now, erasing: true }
                            : { ...now, shown: now.shown + 1 };
                    }

                    return now.shown > 0
                        ? { ...now, shown: now.shown - 1 }
                        : {
                              index: (now.index + 1) % words.length,
                              shown: 0,
                              erasing: false,
                          };
                }),
            wait,
        );

        return () => window.clearTimeout(timer);
    }, [calm, paused, seconds, words.length, word, shown, erasing]);

    return (
        <>
            {/* Hoisted to the head once, however many words there are. */}
            <style href="sb-cursor" precedence="default">
                {CURSOR_STYLE}
            </style>
            <span className="sr-only">{words[0]}</span>
            <span
                className={cn(
                    'whitespace-nowrap',
                    reserve && 'inline-grid text-left',
                    className,
                )}
                aria-hidden="true"
            >
                {reserve && (
                    <span className="invisible col-start-1 row-start-1">
                        {words.reduce(
                            (a, b) => (b.length > a.length ? b : a),
                            '',
                        )}
                        {CURSOR}
                    </span>
                )}
                <span className="col-start-1 row-start-1">
                    {word.slice(0, shown)}
                    {CURSOR}
                </span>
            </span>
        </>
    );
}
