<?php

use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels
|--------------------------------------------------------------------------
|
| Channel authorization for private/presence channels.
| Public channels (like "pool") don't need auth here.
|
*/

// Private farmer channel — only the farmer can listen to their own channel
Broadcast::channel('farmer.{launcherId}', function ($user, string $launcherId) {
    return $user->launcher_id === $launcherId;
});

// Private admin channel — only admins
Broadcast::channel('admin', function ($user) {
    return (bool) $user->is_admin;
});
