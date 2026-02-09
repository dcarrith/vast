<?php

return [
    'node' => [
        'host' => env('CHIA_NODE_HOST', 'localhost'),
        'port' => env('CHIA_NODE_PORT', 8555),
    ],
    'ssl' => [
        'ca_path' => env('CHIA_SSL_CA_PATH', ''),
        'crt_path' => env('CHIA_SSL_CRT_PATH', ''),
        'key_path' => env('CHIA_SSL_KEY_PATH', ''),
    ],
];
