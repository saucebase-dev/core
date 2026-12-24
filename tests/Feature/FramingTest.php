<?php

namespace Saucebase\Core\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia;
use Saucebase\Core\Http\Middleware\AllowEmbedding;
use Saucebase\Core\Providers\SecurityServiceProvider;
use Saucebase\Core\Tests\TestCase;

class FramingTest extends TestCase
{
    use RefreshDatabase;

    /** The headers are only sent where HTTPS is enforced, which excludes tests. */
    private function enforceHttps(): void
    {
        $this->app['env'] = 'production';
        (new SecurityServiceProvider($this->app))->boot();
    }

    private function policies(TestResponse $response): string
    {
        return implode(', ', $response->headers->all('Content-Security-Policy'));
    }

    public function test_other_sites_cannot_frame_a_page(): void
    {
        $this->enforceHttps();

        $response = $this->get('/')->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Strict-Transport-Security');

        $this->assertSame("upgrade-insecure-requests; frame-ancestors 'self'", $this->policies($response));
    }

    public function test_other_sites_cannot_frame_the_admin_panel(): void
    {
        $this->enforceHttps();

        $response = $this->get('/admin')->assertHeader('X-Frame-Options', 'SAMEORIGIN');

        $this->assertStringContainsString("frame-ancestors 'self'", $this->policies($response));
    }

    public function test_any_site_can_frame_a_route_that_allows_embedding(): void
    {
        $this->enforceHttps();
        Route::middleware(['web', AllowEmbedding::class])->get('/widget', fn () => 'widget');

        $response = $this->get('/widget')->assertOk()->assertHeaderMissing('X-Frame-Options');

        $this->assertSame('frame-ancestors *, upgrade-insecure-requests', $this->policies($response));
    }

    public function test_a_modal_opened_by_url_over_an_embeddable_page_stays_blocked(): void
    {
        $this->enforceHttps();
        Route::middleware(['web', AllowEmbedding::class])->name('widget')->get('/widget', fn () => Inertia::render('Widget'));
        Route::middleware('web')->get('/form', fn () => Inertia::modal('Form')->baseRoute('widget'));

        $response = $this->get('/form')->assertOk()->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertInertia(fn (AssertableInertia $page): AssertableInertia => $page
                ->where('_inertiaui_modal.component', 'Form')
                ->etc());

        $this->assertStringNotContainsString('frame-ancestors *', $this->policies($response));
    }

    public function test_a_policy_without_a_framing_rule_is_kept_and_framing_still_blocked(): void
    {
        $this->enforceHttps();
        Route::middleware('web')->get('/strict', fn () => response('ok')->header('Content-Security-Policy', "object-src 'none'"));

        $response = $this->get('/strict')->assertHeader('X-Frame-Options', 'SAMEORIGIN');

        $this->assertSame("object-src 'none', upgrade-insecure-requests; frame-ancestors 'self'", $this->policies($response));
    }

    public function test_a_policy_that_only_mentions_frame_ancestors_in_a_value_does_not_lift_the_block(): void
    {
        $this->enforceHttps();
        Route::middleware('web')->get('/reported', fn () => response('ok')->header('Content-Security-Policy', 'report-uri /csp/frame-ancestors'));

        $this->get('/reported')->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    public function test_a_page_can_name_the_sites_that_may_frame_it(): void
    {
        $this->enforceHttps();
        Route::middleware('web')->get('/partner', fn () => response('ok')->header('Content-Security-Policy', "default-src 'self'; frame-ancestors https://partner.test"));

        $response = $this->get('/partner')->assertHeaderMissing('X-Frame-Options');

        $this->assertStringNotContainsString("frame-ancestors 'self'", $this->policies($response));
    }

    public function test_streamed_responses_get_the_headers_too(): void
    {
        $this->enforceHttps();
        Route::middleware('web')->get('/export', fn () => response()->stream(fn () => print 'csv'));

        $this->get('/export')->assertOk()->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    public function test_nothing_is_sent_without_enforced_https(): void
    {
        $this->get('/')->assertOk()
            ->assertHeaderMissing('X-Frame-Options')
            ->assertHeaderMissing('Content-Security-Policy');
    }
}
