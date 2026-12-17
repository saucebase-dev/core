import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';

// The solid variants stand up from the page on an edge `--edge` high, in a darker shade of their own
// colour, and go down onto it when pressed. Ghost and link buttons stay flat. An outline button's edge
// stands in for its bottom border, so the line under it is as thick as under a solid one.
// Each edge class is written out whole: Tailwind only builds the classes it finds in the source.
const PUSH = 'active:translate-y-(--edge) active:shadow-none';

const buttonVariants = cva(
    "[--edge:3px] inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default: cn(
                    'bg-primary text-primary-foreground hover:bg-primary/90',
                    PUSH,
                    'shadow-[0_var(--edge)_0_color-mix(in_oklab,var(--primary),black_30%)]',
                ),
                destructive: cn(
                    'bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40',
                    PUSH,
                    'shadow-[0_var(--edge)_0_color-mix(in_oklab,var(--destructive),black_30%)]',
                ),
                outline: cn(
                    'border-2 border-b-0 active:border-b-2 bg-background hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
                    PUSH,
                    'shadow-[0_var(--edge)_0_var(--border)]',
                ),
                secondary: cn(
                    'bg-secondary text-secondary-foreground hover:bg-secondary/80',
                    PUSH,
                    'shadow-[0_var(--edge)_0_color-mix(in_oklab,var(--secondary),black_30%)]',
                ),
                ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50',
                link: 'text-primary underline-offset-4 hover:underline',
            },
            size: {
                default: 'h-9 px-4 py-2 has-[>svg]:px-3',
                xs: "[--edge:2px] h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
                sm: 'h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5',
                lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
                icon: 'size-9',
                'icon-xs':
                    "[--edge:2px] size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
                'icon-sm': 'size-8',
                'icon-lg': 'size-10',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

function Button({
    className,
    variant = 'default',
    size = 'default',
    asChild = false,
    ...props
}: React.ComponentProps<'button'> & {
    variant?: NonNullable<VariantProps<typeof buttonVariants>['variant']>;
    size?: NonNullable<VariantProps<typeof buttonVariants>['size']>;
    asChild?: boolean;
}) {
    const Comp = asChild ? Slot.Root : 'button';

    return (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };
