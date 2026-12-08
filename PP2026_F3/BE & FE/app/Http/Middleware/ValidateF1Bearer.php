<?php

namespace App\Http\Middleware;

use App\Services\F1F2Client;
use Closure;
use Illuminate\Http\Request;

class ValidateF1Bearer
{
    public function handle(Request $request, Closure $next, string $roles = '')
    {
        $header = (string) $request->header('Authorization', '');

        $isLocalDemo = in_array(app()->environment(), ['testing', 'local'], true);

        if ($isLocalDemo && $header === '') {
            return $next($request);
        }

        if (! str_starts_with(strtolower(trim($header)), 'bearer ')) {
            return response()->json([
                'status' => 'error',
                'message' => 'Authorization Bearer token wajib diisi.',
            ], 401);
        }

        $token = trim(substr(trim($header), 7));
        if ($token === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Authorization Bearer token tidak valid.',
            ], 401);
        }

        if (! $isLocalDemo && trim((string) config('services.f1.jwt_secret')) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Konfigurasi JWT F-1 belum tersedia.',
            ], 500);
        }

        $payload = app(F1F2Client::class)->verifyJwt($token);

        if (! $payload) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token tidak valid atau sudah kedaluwarsa.',
            ], 401);
        }

        if ($roles !== '' && ! $isLocalDemo) {
            $allowedRoles = array_map('trim', explode('|', strtolower($roles)));
            $requestRoles = $payload ? $this->extractRoles($payload) : [];

            if ($isLocalDemo) {
                $testRole = strtolower((string) $request->header('X-F3-Test-Role', ''));
                if ($testRole !== '') {
                    $requestRoles[] = $testRole;
                }
            }

            if ($allowedRoles !== ['*'] && empty(array_intersect($allowedRoles, $requestRoles))) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Peran tidak memiliki hak akses untuk operasi ini.',
                ], 403);
            }
        }

        $request->attributes->set('f1_token_payload', $payload);

        $akunId = (string) ($payload['akunId'] ?? $payload['accountId'] ?? '');
        $employeeId = (string) ($payload['employeeId'] ?? '');
        $context = app(F1F2Client::class)->resolveEmployeeContext($akunId, $employeeId, $token);

        $request->attributes->set('f1_context', $context);

        return $next($request);
    }

    private function decodePayload(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        $base64 = strtr($parts[1], '-_', '+/');
        $base64 .= str_repeat('=', (4 - strlen($base64) % 4) % 4);
        $json = base64_decode($base64, true);

        if (! $json) {
            return null;
        }

        $payload = json_decode($json, true);

        return is_array($payload) ? $payload : null;
    }

    private function extractRoles(array $payload): array
    {
        $values = [];

        foreach (['role', 'roles', 'roleCode', 'kodePeran'] as $key) {
            if (! isset($payload[$key])) {
                continue;
            }

            $candidate = is_array($payload[$key]) ? $payload[$key] : [$payload[$key]];
            foreach ($candidate as $value) {
                $values[] = strtolower(str_replace(['_', '-'], ' ', trim((string) $value)));
            }
        }

        return array_unique($values);
    }
}
