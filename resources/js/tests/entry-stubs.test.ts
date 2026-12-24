import fs from 'node:fs';
import path from 'node:path';
import { transformWithOxc } from 'vite';
import { describe, expect, it } from 'vitest';

const ENTRY = path.resolve(
    import.meta.dirname,
    '../../../stubs/stack/react/js/app.tsx',
);

describe('react app entry', () => {
    // A component here makes Vite's React plugin treat the entry as a Fast Refresh
    // boundary and have it import itself. After a hot update that import gets a new
    // address, so the entry runs twice and mounts two apps on one root.
    it('declares no component', async () => {
        const { code } = await transformWithOxc(
            fs.readFileSync(ENTRY, 'utf8'),
            ENTRY,
            { jsx: { runtime: 'automatic', refresh: true } },
        );

        // What the plugin looks for before it adds the boundary.
        expect(code.match(/\$Refresh(Reg|Sig)\$\(.*/g)).toBeNull();
    });
});
