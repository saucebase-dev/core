<?php

namespace Saucebase\Core\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecureHeaders
{
    /**
     * A policy the response already carries is kept: browsers enforce every
     * Content-Security-Policy header they get. Framing is limited to this site unless
     * that policy has its own frame-ancestors rule, as AllowEmbedding's does.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $headers = $response->headers;

        $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        $headers->set('X-Content-Type-Options', 'nosniff');

        if (preg_match('/(^|[;,])\s*frame-ancestors(?=[\s;,]|$)/i', implode(',', $headers->all('Content-Security-Policy')))) {
            $headers->set('Content-Security-Policy', 'upgrade-insecure-requests', false);

            return $response;
        }

        $headers->set('Content-Security-Policy', "upgrade-insecure-requests; frame-ancestors 'self'", false);

        if (! $headers->has('X-Frame-Options')) {
            $headers->set('X-Frame-Options', 'SAMEORIGIN');
        }

        return $response;
    }
}
