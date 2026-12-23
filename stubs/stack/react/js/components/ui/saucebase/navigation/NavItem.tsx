import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroupLabel,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import { useT } from '@saucebase/react/i18n';
import { handleAction } from '@saucebase/react/lib/navigation';
import type { MenuBadge, MenuItem } from '@saucebase/core/types';
import { Link } from '@inertiajs/react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import NavIcon from './NavIcon';

interface NavItemProps {
    item: MenuItem;
}

export function getBadgeConfig(item: MenuItem): MenuBadge | null {
    if (!item.badge) return null;
    return item.badge === true
        ? { content: undefined }
        : (item.badge as MenuBadge);
}

function isItemActive(item: MenuItem): boolean {
    if (item.active !== undefined) return item.active;
    if (!item.route) return false;
    try {
        return route().current(item.route);
    } catch {
        return false;
    }
}

export function NavBadge({
    badge,
    beforeIcon = false,
}: {
    badge: MenuBadge | null;
    beforeIcon?: boolean;
}) {
    if (!badge) return null;
    return (
        <Badge
            variant={badge.variant}
            className={`ml-auto ${beforeIcon ? 'mr-1' : ''} ${badge.class ?? ''}`}
        >
            {badge.content ?? (
                <span className="size-1.5 rounded-xl bg-current" />
            )}
        </Badge>
    );
}

/** Icon, title and badge; an item opening in a new tab ends on an arrow, pushed right like the badge. */
function NavLinkContent({ item }: { item: MenuItem }) {
    const badge = getBadgeConfig(item);
    const newTab = item.newPage === true;

    return (
        <>
            <NavIcon icon={item.icon} />
            <span>{useT()(item.title)}</span>
            <NavBadge badge={badge} beforeIcon={newTab} />
            {newTab && !badge && <span className="ml-auto" />}
            {newTab && <ArrowUpRight className="size-4" />}
        </>
    );
}

export default function NavItem({ item }: NavItemProps) {
    const t = useT();

    // Decoration only, so screen readers don't count it as an item.
    if (item.type === 'separator') {
        return (
            <SidebarMenuItem aria-hidden="true">
                <Separator />
            </SidebarMenuItem>
        );
    }

    if (item.type === 'label') {
        return (
            <SidebarMenuItem>
                <SidebarGroupLabel>{t(item.title)}</SidebarGroupLabel>
            </SidebarMenuItem>
        );
    }

    if (item.children?.length) {
        const isActive = isItemActive(item);
        return (
            <Collapsible
                asChild
                defaultOpen={isActive}
                className="group/collapsible"
            >
                <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                            tooltip={t(item.title)}
                            className={item.class}
                        >
                            <NavLinkContent item={item} />
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <SidebarMenuSub>
                            {item.children.map((child) => (
                                <SidebarMenuSubItem
                                    key={child.id ?? child.title}
                                >
                                    <SidebarMenuSubButton
                                        asChild
                                        isActive={
                                            child.active !== undefined
                                                ? child.active
                                                : !!(
                                                      child.route &&
                                                      route().current(
                                                          child.route,
                                                      )
                                                  )
                                        }
                                    >
                                        {child.external ? (
                                            <a
                                                href={child.url ?? '#'}
                                                target={
                                                    child.newPage
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                rel={
                                                    child.newPage
                                                        ? 'noopener noreferrer'
                                                        : undefined
                                                }
                                                className={child.class}
                                            >
                                                <NavLinkContent item={child} />
                                            </a>
                                        ) : (
                                            <Link
                                                href={child.url ?? '#'}
                                                target={
                                                    child.newPage
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                className={child.class}
                                            >
                                                <NavLinkContent item={child} />
                                            </Link>
                                        )}
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            ))}
                        </SidebarMenuSub>
                    </CollapsibleContent>
                </SidebarMenuItem>
            </Collapsible>
        );
    }

    if (item.action) {
        return (
            <SidebarMenuItem>
                <SidebarMenuButton
                    tooltip={t(item.title)}
                    className={item.class}
                    onClick={(e) =>
                        handleAction(item.action!, e as unknown as MouseEvent)
                    }
                >
                    <NavLinkContent item={item} />
                </SidebarMenuButton>
            </SidebarMenuItem>
        );
    }

    const isActive = isItemActive(item);

    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                asChild
                isActive={isActive}
                tooltip={t(item.title)}
            >
                {item.external ? (
                    <a
                        href={item.url ?? '#'}
                        target={item.newPage ? '_blank' : undefined}
                        rel={item.newPage ? 'noopener noreferrer' : undefined}
                        className={item.class}
                    >
                        <NavLinkContent item={item} />
                    </a>
                ) : (
                    <Link
                        href={item.url ?? '#'}
                        target={item.newPage ? '_blank' : undefined}
                        className={item.class}
                    >
                        <NavLinkContent item={item} />
                    </Link>
                )}
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}
