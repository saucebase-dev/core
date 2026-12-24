import { GlobalComponents } from '@/components/GlobalComponents';
import { SidebarResizer } from '@/components/SidebarResizer';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from '@/components/ui/sidebar';
import { useSidebarState } from '@/hooks/useSidebarState';
import { Head, usePage } from '@inertiajs/react';
import type { Breadcrumb as BreadcrumbType } from '@saucebase/core/types';
import { useT } from '@saucebase/react/i18n';
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import AppSidebar from './AppSidebar';

interface AppLayoutProps {
    title?: string;
    breadcrumbs?: BreadcrumbType[];
    /**
     * The sidebar's edge drags to resize it (a page whose sidebar holds long items,
     * like a chat list). Off: no handle, and the default width whatever was saved.
     */
    resizable?: boolean;
    /**
     * Open with the sidebar collapsed to its icons (a page with a panel of its own, like a
     * chat list). The trigger still opens it; neither is saved over the reader's choice.
     */
    collapseSidebar?: boolean;
    children: ReactNode;
}

export default function AppLayout({
    title,
    breadcrumbs,
    resizable = false,
    collapseSidebar = false,
    children,
}: AppLayoutProps) {
    const t = useT();
    const {
        isOpen: savedOpen,
        setIsOpen: setSavedOpen,
        width,
        setWidth,
    } = useSidebarState();
    const [pageOpen, setPageOpen] = useState(false);
    const isOpen = collapseSidebar ? pageOpen : savedOpen;
    const setIsOpen = collapseSidebar ? setPageOpen : setSavedOpen;
    const [resizing, setResizing] = useState(false);
    const page = usePage();

    const displayBreadcrumbs = breadcrumbs?.length
        ? breadcrumbs
        : ((page.props.breadcrumbs as BreadcrumbType[]) ?? []);

    return (
        // While dragging, the sidebar follows the pointer instead of easing after it.
        <SidebarProvider
            open={isOpen}
            onOpenChange={setIsOpen}
            style={
                resizable && width
                    ? ({ '--sidebar-width': `${width}px` } as CSSProperties)
                    : undefined
            }
            className={
                resizing
                    ? 'cursor-col-resize select-none [&_[data-slot=sidebar]_*]:transition-none'
                    : undefined
            }
        >
            <Head title={title} />
            <AppSidebar />
            {resizable && (
                <SidebarResizer
                    width={width}
                    onWidthChange={setWidth}
                    resizing={resizing}
                    onResizingChange={setResizing}
                />
            )}
            <SidebarInset>
                <GlobalComponents position="dashboard::header.before" />
                <header className="flex h-14 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-14">
                    <div className="flex items-center gap-2 px-4">
                        <SidebarTrigger className="-ml-1" />
                        <Separator
                            orientation="vertical"
                            className="mr-2 data-[orientation=vertical]:h-4"
                        />
                        {(title || displayBreadcrumbs.length > 0) && (
                            <Breadcrumb>
                                <BreadcrumbList>
                                    {displayBreadcrumbs.length > 0
                                        ? displayBreadcrumbs.map(
                                              (crumb, index) => (
                                                  <Fragment
                                                      key={
                                                          crumb.url ??
                                                          crumb.title
                                                      }
                                                  >
                                                      <BreadcrumbItem>
                                                          {crumb.url ? (
                                                              <BreadcrumbLink
                                                                  href={
                                                                      crumb.url
                                                                  }
                                                              >
                                                                  {t(
                                                                      crumb
                                                                          .attributes
                                                                          ?.label ??
                                                                          crumb.title,
                                                                  )}
                                                              </BreadcrumbLink>
                                                          ) : (
                                                              <BreadcrumbPage>
                                                                  {t(
                                                                      crumb
                                                                          .attributes
                                                                          ?.label ??
                                                                          crumb.title,
                                                                  )}
                                                              </BreadcrumbPage>
                                                          )}
                                                      </BreadcrumbItem>
                                                      {index <
                                                          displayBreadcrumbs.length -
                                                              1 && (
                                                          <BreadcrumbSeparator />
                                                      )}
                                                  </Fragment>
                                              ),
                                          )
                                        : title && (
                                              <BreadcrumbItem>
                                                  <BreadcrumbPage>
                                                      {t(title)}
                                                  </BreadcrumbPage>
                                              </BreadcrumbItem>
                                          )}
                                </BreadcrumbList>
                            </Breadcrumb>
                        )}
                    </div>
                </header>
                <GlobalComponents position="dashboard::header.after" />

                <main className="flex flex-1 flex-col">
                    <GlobalComponents position="dashboard::content.before" />
                    {children}
                    <GlobalComponents position="dashboard::content.after" />
                </main>
            </SidebarInset>
        </SidebarProvider>
    );
}
