<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Http;

class IntegrationStatusController extends Controller
{
    public function index()
    {
        $f1Mode = config('services.f1.mock') ? 'mock' : 'live';
        $f2Mode = config('services.f2.mock') ? 'mock' : 'live';

        return response()->json([
            'status' => 'success',
            'data' => [
                'contract_version' => 'v0.3.0',
                'f1' => [
                    'mode' => $f1Mode,
                    'base_url' => $this->publicBaseUrl(config('services.f1.base_url')),
                    'status' => $this->checkF1(),
                ],
                'f2' => [
                    'mode' => $f2Mode,
                    'base_url' => $this->publicBaseUrl(config('services.f2.base_url')),
                    'status' => $this->checkF2(),
                ],
            ],
        ]);
    }

    private function checkF1(): string
    {
        if (config('services.f1.mock')) {
            return 'mock_available';
        }

        $baseUrl = rtrim((string) config('services.f1.base_url'), '/');
        if ($baseUrl === '') {
            return 'not_configured';
        }

        try {
            $response = Http::acceptJson()->timeout(3)->get("{$baseUrl}/");
            return $response->successful() ? 'reachable' : 'http_'.$response->status();
        } catch (\Throwable) {
            return 'unreachable';
        }
    }

    private function checkF2(): string
    {
        if (config('services.f2.mock')) {
            return 'mock_available';
        }

        $baseUrl = rtrim((string) config('services.f2.base_url'), '/');
        if ($baseUrl === '') {
            return 'not_configured';
        }

        try {
            $response = Http::acceptJson()->timeout(3)->get("{$baseUrl}/");
            return $response->successful() ? 'reachable' : 'http_'.$response->status();
        } catch (\Throwable) {
            return 'unreachable';
        }
    }

    private function publicBaseUrl(mixed $baseUrl): ?string
    {
        $value = trim((string) $baseUrl);

        return $value === '' ? null : $value;
    }
}
