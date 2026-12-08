<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class F1F2Client
{
    public function getAccount(string $akunId, string $token = ''): ?array
    {
        if (config('services.f1.mock')) {
            return $this->mockAccount($akunId);
        }

        $baseUrl = rtrim((string) config('services.f1.base_url'), '/');
        if ($baseUrl === '') {
            return null;
        }

        $response = Http::acceptJson()
            ->timeout((int) config('services.f2.timeout', 5))
            ->withToken($token)
            ->get("{$baseUrl}/api/v1/identitas/akun/{$akunId}");

        if (! $response->successful()) {
            return null;
        }

        $payload = $response->json();

        return is_array($payload) ? ($payload['data'] ?? $payload) : null;
    }

    public function getSdm(string $employeeId, string $token = ''): ?array
    {
        if (config('services.f2.mock')) {
            return $this->mockSdm($employeeId);
        }

        $baseUrl = rtrim((string) config('services.f2.base_url'), '/');
        if ($baseUrl === '') {
            return null;
        }

        $response = Http::acceptJson()
            ->timeout((int) config('services.f2.timeout', 5))
            ->withToken($token)
            ->get("{$baseUrl}/api/v1/referensi/sdm/{$employeeId}");

        if (! $response->successful()) {
            return null;
        }

        $payload = $response->json();

        return is_array($payload) ? ($payload['data'] ?? $payload) : null;
    }

    public function resolveEmployeeContext(string $akunId, string $employeeId = '', string $token = ''): array
    {
        $account = $akunId !== '' ? $this->getAccount($akunId, $token) : null;
        $resolvedEmployeeId = $this->stringValue($account['employeeId'] ?? $employeeId);

        if (! $this->isUuidV7($resolvedEmployeeId)) {
            $resolvedEmployeeId = '';
        }

        $sdm = $resolvedEmployeeId !== '' ? $this->getSdm($resolvedEmployeeId, $token) : null;

        return [
            'account' => $account,
            'sdm' => $sdm,
            'employeeId' => $resolvedEmployeeId,
            'kodePeran' => $this->stringValue($account['kodePeran'] ?? ''),
        ];
    }

    public function isUuidV7(string $value): bool
    {
        return (bool) preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i', trim($value));
    }

    public function verifyJwt(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        $secret = (string) config('services.f1.jwt_secret');
        if ($secret !== '') {
            $signed = $parts[0].'.'.$parts[1];
            $signature = $this->base64UrlDecode($parts[2]);
            $algorithms = [
                'HS256' => 'sha256',
                'HS384' => 'sha384',
                'HS512' => 'sha512',
            ];
            $algorithm = (string) config('services.f1.jwt_algorithm', 'HS256');

            if (! isset($algorithms[$algorithm])) {
                return null;
            }

            $expected = hash_hmac($algorithms[$algorithm], $signed, $secret, true);
            if (! hash_equals($expected, $signature)) {
                return null;
            }
        }

        $payload = json_decode($this->base64UrlDecodeText($parts[1]), true);

        if (! is_array($payload)) {
            return null;
        }

        if (isset($payload['exp']) && is_numeric($payload['exp']) && (int) $payload['exp'] < time()) {
            return null;
        }

        return $payload;
    }

    private function mockAccount(string $akunId): array
    {
        return [
            'akunId' => $akunId !== '' ? $akunId : '01929b4a-83a1-7d55-8b12-9f7c2e4a6b10',
            'employeeId' => '01929b4a-5f10-7a22-9d44-3c8f1b2e7a90',
            'nama' => 'Debay, S.T.',
            'kodePeran' => 'karyawan',
            'jabatan' => 'Senior UI/UX Designer',
            'status' => 'aktif',
        ];
    }

    private function mockSdm(string $employeeId): array
    {
        return [
            'employeeId' => $employeeId,
            'nomorPegawai' => 'EMP-20220914',
            'namaLengkap' => 'Debay, S.T.',
            'jabatanId' => '01929b4a-6a11-7b33-8c11-4d9e2f3a8b11',
            'namaJabatan' => 'Senior UI/UX Designer',
            'statusKerja' => 'Karyawan',
        ];
    }

    private function base64UrlDecode(string $value): string
    {
        $base64 = strtr($value, '-_', '+/');
        $base64 .= str_repeat('=', (4 - strlen($base64) % 4) % 4);

        return (string) base64_decode($base64, true);
    }

    private function base64UrlDecodeText(string $value): string
    {
        return $this->base64UrlDecode($value);
    }

    private function stringValue(mixed $value): string
    {
        return is_string($value) || is_numeric($value) ? trim((string) $value) : '';
    }
}
