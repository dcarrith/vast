<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class ApplyFarmerSessionLifetime
{
    /**
     * Override session lifetime based on the authenticated farmer's preference.
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var \App\Models\Farmer|null $user */
        $user = Auth::user();

        if ($user && $user->session_lifetime) {
            config(['session.lifetime' => (int) $user->session_lifetime]);
        }

        return $next($request);
    }
}
