import type { CatalogItem, Screenshot } from '.';

/** A stand-in screenshot: a flat frame with its name, light or dark. */
const frame = (label: string, dark: boolean) =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="${dark ? '#18181b' : '#f4f4f5'}"/><text x="800" y="520" font-family="sans-serif" font-size="64" text-anchor="middle" fill="${dark ? '#fafafa' : '#18181b'}">${label}</text></svg>`,
    )}`;

export const screenshots = (title: string): Screenshot[] =>
    ['The list', 'One item', 'The admin'].map((caption) => ({
        light: frame(`${title}: ${caption}`, false),
        dark: frame(`${title}: ${caption}`, true),
        caption,
    }));

/** A slice of the public catalog (`v1.json`), for stories: the modules the home page reads. */
export const feed: CatalogItem[] = [
    ['auth', 'Auth', 'lock-keyhole'],
    ['billing', 'Billing', 'credit-card'],
    ['blog', 'Blog', 'newspaper'],
    ['roadmap', 'Roadmap', 'map'],
    ['announcements', 'Announcements', 'megaphone'],
    ['themes', 'Themes', 'palette'],
    ['ai-chat', 'AI Chat', 'bot-message-square'],
    ['coming-soon', 'Coming Soon', 'hourglass'],
].map(([slug, title, icon]) => ({
    type: 'module',
    package: `saucebase/${slug}`,
    publisher: 'saucebase',
    slug,
    access: 'public',
    title,
    tagline: `${title} for your Laravel app, ready in one command.`,
    icon,
    frameworks: ['vue', 'react'],
    features: [
        'Works on Vue and React',
        'Admin panel',
        'Tested',
        'Yours to change',
    ],
    requires: [],
    docs: `https://docs.saucebase.dev/modules/${slug}/`,
    url: `https://saucebase.dev/modules/saucebase/${slug}`,
    screenshots: screenshots(title),
}));
