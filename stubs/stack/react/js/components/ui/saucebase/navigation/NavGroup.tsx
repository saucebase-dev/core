import { SidebarGroup, SidebarMenu } from '@/components/ui/sidebar';
import type { MenuItem } from '@saucebase/core/types';
import NavItem from './NavItem';

interface NavGroupProps {
    items: MenuItem[];
    className?: string;
}

export default function NavGroup({ items, className }: NavGroupProps) {
    // No links, no group: an empty one keeps its padding and pushes the next block down.
    if (items.length === 0) {
        return null;
    }

    return (
        <SidebarGroup className={className}>
            <SidebarMenu>
                {items.map((item) => (
                    <NavItem key={item.id ?? item.title} item={item} />
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
