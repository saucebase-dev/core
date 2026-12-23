<?php

namespace Saucebase\Core\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets any site show the route in an iframe, which SecureHeaders otherwise blocks.
 *
 * For public, read-only pages only: a framed page a signed-in user can act on is open to clickjacking.
 */
class AllowEmbedding
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $response->headers->set('Content-Security-Policy', 'frame-ancestors *', false);

        return $response;
    }
}
