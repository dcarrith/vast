<?php

return [
    'description' => 'The Vast Farming Pool. High performance, low fees.',
    'fee' => '0.01', // 1%
    'logo_url' => env('APP_URL') . '/logo.png',
    'minimum_difficulty' => 10,
    'name' => 'Vast.Farm',
    'protocol_version' => 1,
    'relative_lock_height' => 100,
    'target_puzzle_hash' => env('POOL_TARGET_PUZZLE_HASH', '0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58'),
    'pool_memoization' => env('POOL_MEMOIZATION', '0x80'),
    'authentication_token_timeout' => 5, // minutes (per Chia pool protocol spec)
    'pos2_enabled' => (bool) env('POOL_POS2_ENABLED', true),
    'pos2_k_size' => (int) env('POOL_POS2_K_SIZE', 28),
    'pos2_min_k_size' => (int) env('POOL_POS2_MIN_K_SIZE', 18),
    'pos2_min_strength' => (int) env('POOL_POS2_MIN_STRENGTH', 2),
    'pos2_max_strength' => (int) env('POOL_POS2_MAX_STRENGTH', 32),

    /*
    |--------------------------------------------------------------------------
    | Pool Protocol Engine
    |--------------------------------------------------------------------------
    | The Python pool engine (app_protocol) is the pool's source of truth for
    | the Chia protocol: farmer registry, partial verification (BLS + PoS),
    | singleton resolution, difficulty, reward collection and payouts. The PHP
    | API endpoints (routes/api.php) forward to it over HTTP.
    */
    'engine_url' => env('POOL_ENGINE_URL', 'http://127.0.0.1:8443'),
    // Pool protocol engine (v2) — the pool2 / Chia 3.0 (PoS2) engine. The
    // public /v2/* routes forward here; it runs in parallel with engine_url
    // (v1) until the 3.0 fork cutover.
    'engine_v2_url' => env('POOL_ENGINE_V2_URL', 'http://127.0.0.1:8443'),

    /*
    |--------------------------------------------------------------------------
    | Engine Internal API
    |--------------------------------------------------------------------------
    | Shared secret for the engine's non-protocol /internal/* endpoints (the
    | dashboard mirror). Must match the engine's POOL_INTERNAL_API_TOKEN.
    | Unset => the mirror falls back to payload-only best-effort sync.
    */
    'engine_internal_token' => env('POOL_ENGINE_INTERNAL_TOKEN'),

    /*
    |--------------------------------------------------------------------------
    | Network Configuration
    |--------------------------------------------------------------------------
    | genesis_challenge identifies which Chia network the pool operates on.
    | Mainnet:   ccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb
    | Testnet11: 37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615
    */
    'genesis_challenge' => env('CHIA_GENESIS_CHALLENGE', '0x37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615'),
    'network_name' => env('CHIA_NETWORK_NAME', 'testnet11'),

    /*
    |--------------------------------------------------------------------------
    | Payout Configuration
    |--------------------------------------------------------------------------
    */
    'payout_interval' => env('POOL_PAYOUT_INTERVAL', 'daily'),
    'payout_time' => env('POOL_PAYOUT_TIME', '00:00'), // UTC
    'min_payout_amount' => (int) env('POOL_MIN_PAYOUT_AMOUNT', 100_000_000), // 0.0001 XCH in mojos
    'max_additions_per_tx' => (int) env('POOL_MAX_ADDITIONS_PER_TX', 400),
    'max_payout_attempts' => (int) env('POOL_MAX_PAYOUT_ATTEMPTS', 3),

    /*
    |--------------------------------------------------------------------------
    | Wallet Configuration
    |--------------------------------------------------------------------------
    | Supports: sage, k8s_chia_wallet, chia_cloud
    */
    'wallet_type' => env('CHIA_WALLET_TYPE', 'sage'),
    'wallet_id' => (int) env('CHIA_WALLET_ID', 1),
    'wallet_host' => env('CHIA_WALLET_HOST', 'localhost'),
    'wallet_port' => (int) env('CHIA_WALLET_PORT', 9256),
    'wallet_fingerprint' => env('CHIA_WALLET_FINGERPRINT'),
    'wallet_ssl_cert_path' => env('CHIA_WALLET_SSL_CERT_PATH'),
    'wallet_ssl_key_path' => env('CHIA_WALLET_SSL_KEY_PATH'),
    'wallet_verify_ssl' => (bool) env('CHIA_WALLET_VERIFY_SSL', false),

    // K8s-specific wallet settings
    'wallet_k8s_namespace' => env('CHIA_WALLET_K8S_NAMESPACE', 'chia'),
    'wallet_k8s_service' => env('CHIA_WALLET_K8S_SERVICE', 'chia-wallet'),
];
