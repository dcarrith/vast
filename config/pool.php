<?php

return [
    'description' => 'The Vast Farming Pool. High performance, low fees.',
    'fee' => '0.01', // 1%
    'logo_url' => env('APP_URL') . '/logo.png',
    'minimum_difficulty' => 10,
    'name' => 'Vast Pool',
    'protocol_version' => 1,
    'relative_lock_height' => 100,
    'target_puzzle_hash' => env('POOL_TARGET_PUZZLE_HASH', '0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58'), // Default example, should be set in .env
    'authentication_token_timeout' => 300, // seconds
];
