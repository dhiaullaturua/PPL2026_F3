<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'mailgun' => [
        'domain' => env('MAILGUN_DOMAIN'),
        'secret' => env('MAILGUN_SECRET'),
        'endpoint' => env('MAILGUN_ENDPOINT', 'api.mailgun.net'),
        'scheme' => 'https',
    ],

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'f1' => [
        'base_url' => rtrim(env('F1_SERVICE_URL', ''), '/'),
        'account_path' => env('F1_ACCOUNT_PATH', '/identity/accounts'),
        'jwt_secret' => env('F1_JWT_SECRET'),
        'jwt_algorithm' => env('F1_JWT_ALGORITHM', 'HS256'),
        'mock' => env('F1_API_MODE', 'mock') === 'mock',
    ],

    'f2' => [
        'base_url' => rtrim(env('F2_SERVICE_URL', ''), '/'),
        'mock' => env('F2_API_MODE', 'mock') === 'mock',
        'timeout' => (int) env('F1_F2_HTTP_TIMEOUT', 5),
    ],

];
