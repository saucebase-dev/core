<?php

namespace Saucebase\Core\Tests\Unit\Services;

use Illuminate\Http\Request;
use Saucebase\Core\Facades\Navigation as NavigationFacade;
use Saucebase\Core\Navigation\Navigation;
use Saucebase\Core\Navigation\Section;
use Saucebase\Core\Tests\TestCase;
use Spatie\Navigation\Helpers\ActiveUrlChecker;

class NavigationTest extends TestCase
{
    private Navigation $navigation;

    protected function setUp(): void
    {
        parent::setUp();

        // Create a fresh Navigation instance without auto-loading route files
        $this->navigation = new Navigation(app(ActiveUrlChecker::class));
    }

    public function test_add_registers_navigation_item(): void
    {
        $this->navigation->add('Dashboard', '/dashboard', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $tree = $this->navigation->tree();

        $this->assertCount(1, $tree);
        $this->assertEquals('Dashboard', $tree[0]['title']);
        $this->assertStringContainsString('/dashboard', $tree[0]['url']);
    }

    public function test_add_when_includes_item_when_condition_is_true(): void
    {
        $this->navigation->addWhen(
            fn () => true,
            'Visible',
            '/visible',
            function (Section $section) {
                $section->attributes(['group' => 'main']);
            }
        );

        $grouped = $this->navigation->treeGrouped();

        $this->assertArrayHasKey('main', $grouped);
        $this->assertCount(1, $grouped['main']);
        $this->assertEquals('Visible', $grouped['main'][0]['title']);
    }

    public function test_add_when_excludes_item_when_condition_is_false(): void
    {
        $this->navigation->addWhen(
            fn () => false,
            'Hidden',
            '/hidden',
            function (Section $section) {
                $section->attributes(['group' => 'main']);
            }
        );

        $grouped = $this->navigation->treeGrouped();

        $this->assertEmpty($grouped['main'] ?? []);
    }

    public function test_tree_grouped_groups_items_by_group_attribute(): void
    {
        $this->navigation->add('Dashboard', '/dashboard', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $this->navigation->add('Settings', '/settings', function (Section $section) {
            $section->attributes(['group' => 'settings']);
        });

        $this->navigation->add('Docs', '/docs', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertArrayHasKey('main', $grouped);
        $this->assertArrayHasKey('settings', $grouped);
        $this->assertCount(2, $grouped['main']);
        $this->assertCount(1, $grouped['settings']);
    }

    public function test_tree_grouped_uses_ungrouped_for_items_without_group(): void
    {
        $this->navigation->add('Orphan', '/orphan');

        $grouped = $this->navigation->treeGrouped();

        $this->assertArrayHasKey('ungrouped', $grouped);
        $this->assertCount(1, $grouped['ungrouped']);
    }

    public function test_items_are_sorted_by_order_attribute(): void
    {
        $this->navigation->add('Third', '/third', function (Section $section) {
            $section->attributes(['group' => 'main', 'order' => 30]);
        });

        $this->navigation->add('First', '/first', function (Section $section) {
            $section->attributes(['group' => 'main', 'order' => 10]);
        });

        $this->navigation->add('Second', '/second', function (Section $section) {
            $section->attributes(['group' => 'main', 'order' => 20]);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertEquals('First', $grouped['main'][0]['title']);
        $this->assertEquals('Second', $grouped['main'][1]['title']);
        $this->assertEquals('Third', $grouped['main'][2]['title']);
    }

    public function test_transform_item_produces_correct_structure(): void
    {
        $this->navigation->add('Dashboard', '/dashboard', function (Section $section) {
            $section->attributes([
                'group' => 'main',
                'slug' => 'dashboard',
                'order' => 0,
            ]);
        });

        $grouped = $this->navigation->treeGrouped();
        $item = $grouped['main'][0];

        $this->assertArrayHasKey('title', $item);
        $this->assertArrayHasKey('active', $item);
        $this->assertArrayHasKey('slug', $item);
        $this->assertArrayHasKey('url', $item);
        $this->assertEquals('Dashboard', $item['title']);
        $this->assertEquals('dashboard', $item['slug']);
        $this->assertFalse($item['active']);
    }

    public function test_transform_item_includes_icon_attribute(): void
    {
        $this->navigation->add('Roadmap', '/roadmap', function (Section $section) {
            $section->attributes([
                'group' => 'main',
                'slug' => 'roadmap-slug',
                'icon' => 'roadmap',
            ]);
        });

        $grouped = $this->navigation->treeGrouped();
        $item = $grouped['main'][0];

        $this->assertEquals('roadmap-slug', $item['slug']);
        $this->assertEquals('roadmap', $item['icon']);
    }

    public function test_transform_item_includes_optional_attributes(): void
    {
        $this->navigation->add('Admin', '/admin', function (Section $section) {
            $section->attributes([
                'group' => 'main',
                'external' => true,
                'newPage' => true,
                'class' => 'text-red-500',
                'badge' => ['content' => 'New', 'variant' => 'info'],
            ]);
        });

        $grouped = $this->navigation->treeGrouped();
        $item = $grouped['main'][0];

        $this->assertTrue($item['external']);
        $this->assertTrue($item['newPage']);
        $this->assertEquals('text-red-500', $item['class']);
        $this->assertEquals(['content' => 'New', 'variant' => 'info'], $item['badge']);
    }

    public function test_transform_item_excludes_internal_attributes(): void
    {
        $this->navigation->addWhen(
            fn () => true,
            'Item',
            '/item',
            function (Section $section) {
                $section->attributes([
                    'group' => 'main',
                    'order' => 5,
                ]);
            }
        );

        $grouped = $this->navigation->treeGrouped();
        $item = $grouped['main'][0];

        $this->assertArrayNotHasKey('when', $item);
        $this->assertArrayNotHasKey('group', $item);
        $this->assertArrayNotHasKey('order', $item);
    }

    public function test_transform_item_generates_slug_from_title(): void
    {
        $this->navigation->add('Star us on Github', '/github', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertEquals('star-us-on-github', $grouped['main'][0]['slug']);
    }

    public function test_is_item_active_returns_false_when_no_url(): void
    {
        $this->navigation->add('No URL', '', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertFalse($grouped['main'][0]['active']);
    }

    public function test_children_are_transformed_recursively(): void
    {
        $this->navigation->add('Parent', '/parent', function (Section $section) {
            $section->attributes(['group' => 'main', 'order' => 0]);

            $section->add('Child', '/child', function (Section $child) {
                $child->attributes(['order' => 0]);
            });
        });

        $grouped = $this->navigation->treeGrouped();
        $parent = $grouped['main'][0];

        $this->assertArrayHasKey('children', $parent);
        $this->assertCount(1, $parent['children']);
        $this->assertEquals('Child', $parent['children'][0]['title']);
        $this->assertArrayHasKey('slug', $parent['children'][0]);
    }

    public function test_facade_resolves_to_custom_navigation(): void
    {
        $resolved = NavigationFacade::getFacadeRoot();

        $this->assertInstanceOf(Navigation::class, $resolved);
    }

    public function test_filter_callable_removes_children_with_false_condition(): void
    {
        $this->navigation->add('Parent', '/parent', function (Section $section) {
            $section->attributes(['group' => 'main']);

            $section->add('Visible Child', '/visible', function (Section $child) {
                $child->attributes(['when' => fn () => true]);
            });

            $section->add('Hidden Child', '/hidden', function (Section $child) {
                $child->attributes(['when' => fn () => false]);
            });
        });

        $grouped = $this->navigation->treeGrouped();
        $parent = $grouped['main'][0];

        $this->assertCount(1, $parent['children']);
        $this->assertEquals('Visible Child', $parent['children'][0]['title']);
    }

    // --- isItemActive (URL matching) ---

    public function test_is_item_active_returns_true_for_exact_url_match(): void
    {
        app()->instance('request', Request::create('http://localhost/dashboard'));

        $this->navigation->add('Dashboard', 'http://localhost/dashboard', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertTrue($grouped['main'][0]['active']);
    }

    public function test_an_active_attribute_decides_instead_of_the_url(): void
    {
        // A section with pages under it (/chat/{id}) stays active on all of them.
        app()->instance('request', Request::create('http://localhost/chat/42'));

        $this->navigation->add('Chat', 'http://localhost/chat', function (Section $section) {
            $section->attributes(['group' => 'main', 'active' => fn () => request()->is('chat', 'chat/*')]);
        });
        $this->navigation->add('Off', 'http://localhost/chat/42', function (Section $section) {
            $section->attributes(['group' => 'main', 'active' => false]);
        });

        $main = $this->navigation->treeGrouped()['main'];

        $this->assertTrue($main[0]['active']);
        $this->assertFalse($main[1]['active']);
    }

    public function test_is_item_active_returns_false_for_different_url(): void
    {
        app()->instance('request', Request::create('http://localhost/settings'));

        $this->navigation->add('Dashboard', 'http://localhost/dashboard', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertFalse($grouped['main'][0]['active']);
    }

    /** The site root has no path at all (`parse_url` gives null), on either side. */
    public function test_a_home_item_is_active_at_the_site_root(): void
    {
        app()->instance('request', Request::create('http://localhost'));

        $this->navigation->add('Home', 'http://localhost', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        set_error_handler(fn (int $level, string $message) => throw new \ErrorException($message, 0, $level), E_DEPRECATED);

        try {
            $grouped = $this->navigation->treeGrouped();
        } finally {
            restore_error_handler();
        }

        $this->assertTrue($grouped['main'][0]['active']);
    }

    public function test_is_item_active_normalizes_trailing_slashes(): void
    {
        app()->instance('request', Request::create('http://localhost/dashboard/'));

        $this->navigation->add('Dashboard', 'http://localhost/dashboard', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertTrue($grouped['main'][0]['active']);
    }

    // --- addWhen edge cases ---

    public function test_add_when_without_configure_callback(): void
    {
        $this->navigation->addWhen(fn () => true, 'Item', '/item');

        $tree = $this->navigation->tree();

        $this->assertCount(1, $tree);
        $this->assertEquals('Item', $tree[0]['title']);
    }

    public function test_add_when_is_fluent(): void
    {
        $result = $this->navigation->addWhen(fn () => true, 'Item', '/item');

        $this->assertSame($this->navigation, $result);
    }

    public function test_add_when_mixed_conditions_in_same_group(): void
    {
        $this->navigation->addWhen(fn () => true, 'Visible', '/visible', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $this->navigation->addWhen(fn () => false, 'Hidden', '/hidden', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $this->navigation->addWhen(fn () => true, 'Also Visible', '/also-visible', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertCount(2, $grouped['main']);
        $this->assertEquals('Visible', $grouped['main'][0]['title']);
        $this->assertEquals('Also Visible', $grouped['main'][1]['title']);
    }

    // --- load() method ---

    public function test_load_returns_self(): void
    {
        $result = $this->navigation->load();

        $this->assertSame($this->navigation, $result);
    }

    public function test_load_loads_the_application_navigation_file(): void
    {
        // load() reads routes/navigation.php from the application, which does not
        // exist in the test skeleton, so write one for the duration of the test.
        NavigationFacade::clearResolvedInstances();
        app()->instance(Navigation::class, $this->navigation);

        $path = base_path('routes/navigation.php');
        @mkdir(dirname($path), 0777, true);
        file_put_contents($path, <<<'PHP'
        <?php

        use Saucebase\Core\Facades\Navigation;
        use Saucebase\Core\Navigation\Section;

        Navigation::add('Dashboard', '/dashboard', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });
        PHP);

        try {
            $this->navigation->load();

            $grouped = $this->navigation->treeGrouped();

            $this->assertArrayHasKey('main', $grouped);
            $this->assertSame('Dashboard', $grouped['main'][0]['title']);
        } finally {
            unlink($path);
        }
    }

    public function test_load_is_a_no_op_when_the_application_has_no_navigation_file(): void
    {
        $this->assertFileDoesNotExist(base_path('routes/navigation.php'));

        $this->navigation->load();

        $this->assertSame([], $this->navigation->treeGrouped());
    }

    public function test_load_discovers_modules_via_registry(): void
    {
        // With InterNACHI all present modules are active — no status file needed.
        // Verify that load() completes without errors and returns a valid structure.
        $navigation = new Navigation(app(ActiveUrlChecker::class));
        $navigation->load();

        $grouped = $navigation->treeGrouped();

        // treeGrouped() always returns an array (may be empty if no navigation registered)
        $this->assertIsArray($grouped);
    }

    // --- Service provider integration ---

    public function test_container_resolves_custom_navigation_class(): void
    {
        $resolved = app(Navigation::class);

        $this->assertInstanceOf(Navigation::class, $resolved);
    }

    public function test_spatie_alias_resolves_to_custom_class(): void
    {
        $resolved = app(\Spatie\Navigation\Navigation::class);

        $this->assertInstanceOf(Navigation::class, $resolved);
    }

    public function test_scoped_binding_returns_same_instance_within_request(): void
    {
        $first = app(Navigation::class);
        $second = app(Navigation::class);

        $this->assertSame($first, $second);
    }

    // --- Edge cases ---

    public function test_empty_navigation_returns_empty_grouped(): void
    {
        $grouped = $this->navigation->treeGrouped();

        $this->assertEmpty($grouped);
    }

    public function test_items_without_order_default_to_last(): void
    {
        $this->navigation->add('No Order', '/no-order', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $this->navigation->add('Ordered', '/ordered', function (Section $section) {
            $section->attributes(['group' => 'main', 'order' => 10]);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertEquals('Ordered', $grouped['main'][0]['title']);
        $this->assertEquals('No Order', $grouped['main'][1]['title']);
    }

    public function test_item_without_url_has_no_url_key(): void
    {
        $this->navigation->add('No URL', '', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $this->assertArrayNotHasKey('url', $this->navigation->treeGrouped()['main'][0]);
    }

    /** Unordered items sort as 999: they tie with an explicit 999 and keep registration order. */
    public function test_items_without_order_tie_with_order_999(): void
    {
        $this->navigation->add('Explicit', '/explicit', fn (Section $s) => $s->attributes(['group' => 'main', 'order' => 999]));
        $this->navigation->add('Unordered', '/unordered', fn (Section $s) => $s->attributes(['group' => 'main']));
        $this->navigation->add('Explicit Late', '/explicit-late', fn (Section $s) => $s->attributes(['group' => 'main', 'order' => 999]));

        $this->assertSame(
            ['Explicit', 'Unordered', 'Explicit Late'],
            array_column($this->navigation->treeGrouped()['main'], 'title'),
        );
    }

    public function test_items_registered_in_ascending_order_keep_it(): void
    {
        $this->navigation->add('First', '/first', fn (Section $s) => $s->attributes(['group' => 'main', 'order' => 5]));
        $this->navigation->add('Second', '/second', fn (Section $s) => $s->attributes(['group' => 'main', 'order' => 10]));

        $this->assertSame(['First', 'Second'], array_column($this->navigation->treeGrouped()['main'], 'title'));
    }

    public function test_item_url_with_trailing_slash_is_active(): void
    {
        app()->instance('request', Request::create('http://localhost/dashboard'));

        $this->navigation->add('Dashboard', 'http://localhost/dashboard/', fn (Section $s) => $s->attributes(['group' => 'main']));

        $this->assertTrue($this->navigation->treeGrouped()['main'][0]['active']);
    }

    public function test_action_item_with_hash_url(): void
    {
        app()->instance('request', Request::create('http://localhost/dashboard'));

        $this->navigation->add('Log out', '#', function (Section $section) {
            $section->attributes([
                'group' => 'user',
                'action' => 'logout',
                'slug' => 'logout',
            ]);
        });

        $grouped = $this->navigation->treeGrouped();
        $item = $grouped['user'][0];

        $this->assertEquals('Log out', $item['title']);
        $this->assertEquals('logout', $item['action']);
        $this->assertEquals('logout', $item['slug']);
        $this->assertFalse($item['active']);
    }

    public function test_children_sorted_by_order(): void
    {
        $this->navigation->add('Parent', '/parent', function (Section $section) {
            $section->attributes(['group' => 'main', 'order' => 0]);

            $section->add('Third', '/third', function (Section $child) {
                $child->attributes(['order' => 30]);
            });

            $section->add('First', '/first', function (Section $child) {
                $child->attributes(['order' => 10]);
            });

            $section->add('Second', '/second', function (Section $child) {
                $child->attributes(['order' => 20]);
            });
        });

        $grouped = $this->navigation->treeGrouped();
        $children = $grouped['main'][0]['children'];

        $this->assertEquals('First', $children[0]['title']);
        $this->assertEquals('Second', $children[1]['title']);
        $this->assertEquals('Third', $children[2]['title']);
    }

    // --- Lazy (Closure) URL resolution ---

    public function test_add_accepts_closure_url_and_resolves_at_render_time(): void
    {
        $this->navigation->add('Invoices', fn () => '/invoices', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertArrayHasKey('url', $grouped['main'][0]);
        $this->assertEquals('/invoices', $grouped['main'][0]['url']);
    }

    public function test_closure_url_is_not_invoked_at_registration_time(): void
    {
        $invocationCount = 0;

        $this->navigation->add('Invoices', function () use (&$invocationCount) {
            $invocationCount++;

            return '/invoices';
        }, function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $this->assertEquals(0, $invocationCount, 'Closure should not be called during add()');

        $this->navigation->treeGrouped();

        $this->assertEquals(1, $invocationCount, 'Closure should be called exactly once at render time');
    }

    public function test_url_resolver_does_not_appear_in_menu_item_output(): void
    {
        $this->navigation->add('Invoices', fn () => '/invoices', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();
        $item = $grouped['main'][0];

        $this->assertArrayNotHasKey('url_resolver', $item);
    }

    public function test_is_item_active_works_with_closure_url(): void
    {
        app()->instance('request', Request::create('http://localhost/invoices'));

        $this->navigation->add('Invoices', fn () => 'http://localhost/invoices', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertTrue($grouped['main'][0]['active']);
    }

    public function test_is_item_active_not_active_with_closure_url_mismatch(): void
    {
        app()->instance('request', Request::create('http://localhost/dashboard'));

        $this->navigation->add('Invoices', fn () => 'http://localhost/invoices', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertFalse($grouped['main'][0]['active']);
    }

    public function test_add_when_accepts_closure_url(): void
    {
        $this->navigation->addWhen(
            fn () => true,
            'Invoices',
            fn () => '/invoices',
            function (Section $section) {
                $section->attributes(['group' => 'main']);
            }
        );

        $grouped = $this->navigation->treeGrouped();

        $this->assertArrayHasKey('main', $grouped);
        $this->assertEquals('/invoices', $grouped['main'][0]['url']);
    }

    public function test_child_section_add_accepts_closure_url(): void
    {
        $this->navigation->add('Parent', '/parent', function (Section $section) {
            $section->attributes(['group' => 'main']);

            $section->add('Child', fn () => '/child-lazy');
        });

        $grouped = $this->navigation->treeGrouped();
        $child = $grouped['main'][0]['children'][0];

        $this->assertEquals('Child', $child['title']);
        $this->assertEquals('/child-lazy', $child['url']);
    }

    public function test_add_with_static_string_url_still_works_after_refactor(): void
    {
        $this->navigation->add('Dashboard', '/static', function (Section $section) {
            $section->attributes(['group' => 'main']);
        });

        $grouped = $this->navigation->treeGrouped();

        $this->assertEquals('/static', $grouped['main'][0]['url']);
    }
}
