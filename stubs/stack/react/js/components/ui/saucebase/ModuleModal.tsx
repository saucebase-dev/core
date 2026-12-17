import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@saucebase/react/i18n';
import { ArrowUpRight, BookOpen, Check } from 'lucide-react';
import { useState } from 'react';
import { CopyField } from './CopyField';
import type { Module } from './index';
import { ModuleScreenshots } from './ModuleScreenshots';

interface ModuleModalProps {
    selectedMod: Module | null;
    onClose: () => void;
}

// Seven fit without scrolling; more wait behind See all.
const SHOWN = 7;

/** What the commands do: create your own module, update one the app has, or add one. */
function lead(mod: Module, t: ReturnType<typeof useT>): string {
    if (!mod.url) return t('Create one in your app');

    return mod.added ? t('Update it in your app') : t('Run in your app');
}

export function ModuleModal({ selectedMod, onClose }: ModuleModalProps) {
    const t = useT();
    const [expanded, setExpanded] = useState(false);
    // Another module starts folded: reset during render, not in an effect, so it never shows unfolded.
    const [shownId, setShownId] = useState(selectedMod?.id);
    if (selectedMod?.id !== shownId) {
        setShownId(selectedMod?.id);
        setExpanded(false);
    }

    const mod = selectedMod;
    // An installed module is updated, not installed again.
    const commands = mod
        ? (mod.added ? mod.update : mod.install).split('\n')
        : [];
    const all = mod?.features ?? [];
    const features =
        expanded || all.length <= SHOWN ? all : all.slice(0, SHOWN);
    const Icon = mod?.icon;

    return (
        <Dialog open={mod !== null} onOpenChange={(open) => !open && onClose()}>
            {mod && Icon && (
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto sm:max-w-2xl">
                    <DialogHeader className="gap-3">
                        <div className="flex items-center gap-3">
                            <div className="bg-muted text-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
                                <Icon className="size-5" aria-hidden="true" />
                            </div>
                            <DialogTitle className="text-xl">
                                {mod.title}
                            </DialogTitle>
                            {mod.added && (
                                <Badge className="border-success/40 text-success bg-transparent">
                                    {t('Installed')}
                                </Badge>
                            )}
                        </div>
                        <DialogDescription className="text-base leading-relaxed">
                            {mod.tagline}
                        </DialogDescription>
                    </DialogHeader>

                    {mod.screenshots.length > 0 && (
                        <ModuleScreenshots
                            title={mod.title}
                            screenshots={mod.screenshots}
                        />
                    )}

                    <div className="flex flex-col gap-2">
                        <ul
                            id="module-features"
                            aria-label={t('Features')}
                            className="flex flex-col gap-2 text-sm"
                        >
                            {features.map((feature) => (
                                <li
                                    key={feature}
                                    className="flex items-start gap-2"
                                >
                                    <Check
                                        className="text-success mt-0.5 size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    {feature}
                                </li>
                            ))}
                        </ul>
                        {mod.features.length > SHOWN && (
                            <Button
                                variant="link"
                                size="sm"
                                className="text-link self-start px-0"
                                aria-controls="module-features"
                                aria-expanded={expanded}
                                onClick={() => setExpanded(!expanded)}
                            >
                                {expanded
                                    ? t('Show fewer')
                                    : t('See all :count features', {
                                          count: String(mod.features.length),
                                      })}
                            </Button>
                        )}
                    </div>

                    {/* One field a command, in the order they run. */}
                    <div className="flex flex-col gap-2">
                        <p className="text-muted-foreground text-sm font-medium">
                            {lead(mod, t)}
                        </p>
                        {commands.map((command, step) => (
                            <CopyField
                                key={command}
                                value={command}
                                testId={`module-install-command-${step}`}
                                label={t('Command :step of :count', {
                                    step: String(step + 1),
                                    count: String(commands.length),
                                })}
                                className="font-mono"
                            />
                        ))}
                    </div>

                    <DialogFooter className="gap-2">
                        {mod.url && (
                            <Button variant="outline" asChild>
                                <a href={mod.url}>
                                    {t('More on saucebase.dev')}
                                    <ArrowUpRight aria-hidden="true" />
                                </a>
                            </Button>
                        )}
                        {mod.docs && (
                            <Button asChild>
                                <a href={mod.docs}>
                                    <BookOpen aria-hidden="true" />
                                    {t('Documentation')}
                                </a>
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            )}
        </Dialog>
    );
}
