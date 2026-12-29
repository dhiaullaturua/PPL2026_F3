<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class F1F2Client
{
    public function getAccount(string $akunId, string $token = ''): ?array
    {
        if (config('services.f1.mock')) {
            return $this->normalizeAccount($this->mockAccount($akunId));
        }

        $baseUrl = rtrim((string) config('services.f1.base_url'), '/');
        $cleanAkunId = trim($akunId);
        $cleanToken = trim($token);

        if ($baseUrl === '' || $cleanAkunId === '') {
            return null;
        }

        try {
            $request = Http::acceptJson()
                ->timeout((int) config('services.f2.timeout', 5));

            if ($cleanToken !== '') {
                $request = $request->withToken($cleanToken);
            }

            $primaryPath = "/" . trim((string) config("services.f1.account_path", "/identity/accounts"), "/");
            $legacyPath = "/api/v1/identitas/akun";

            $response = $request->get("{$baseUrl}{$primaryPath}/{$cleanAkunId}");

            if ($response->status() === 404 && $primaryPath !== $legacyPath) {
                $response = $request->get("{$baseUrl}{$legacyPath}/{$cleanAkunId}");
            }
        } catch (ConnectionException $e) {
            Log::warning('F1F2Client::getAccount connection failed', [
                'akunId' => $cleanAkunId,
                'error' => $e->getMessage(),
            ]);

            return null;
        }

        if (! $response->successful()) {
            Log::warning('F1F2Client::getAccount non-2xx response', [
                'akunId' => $cleanAkunId,
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            return null;
        }

        $payload = $response->json();
        if (! is_array($payload)) {
            return null;
        }

        $data = is_array($payload['data'] ?? null) ? $payload['data'] : $payload;

        return $this->normalizeAccount($data);
    }

    public function getSdm(string $employeeId, string $token = ''): ?array
    {
        if (config('services.f2.mock')) {
            return $this->normalizeSdm($this->mockSdm($employeeId));
        }

        $baseUrl = rtrim((string) config('services.f2.base_url'), '/');
        $cleanEmployeeId = trim($employeeId);
        $cleanToken = trim($token);

        if ($baseUrl === '' || $cleanEmployeeId === '') {
            return null;
        }

        if ($cleanToken === '') {
            Log::warning('F1F2Client::getSdm called without bearer token in live mode', [
                'employeeId' => $cleanEmployeeId,
            ]);
        }

        try {
            $request = Http::acceptJson()
                ->timeout((int) config('services.f2.timeout', 5));

            if ($cleanToken !== '') {
                $request = $request->withToken($cleanToken);
            }

            $response = $request->get("{$baseUrl}/api/v1/referensi/sdm/{$cleanEmployeeId}");
        } catch (ConnectionException $e) {
            Log::warning('F1F2Client::getSdm connection failed', [
                'employeeId' => $cleanEmployeeId,
                'error' => $e->getMessage(),
            ]);

            return null;
        }

        if (! $response->successful()) {
            Log::warning('F1F2Client::getSdm non-2xx response', [
                'employeeId' => $cleanEmployeeId,
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            return null;
        }

        $payload = $response->json();
        if (! is_array($payload)) {
            return null;
        }

        $data = is_array($payload['data'] ?? null) ? $payload['data'] : $payload;

        return $this->normalizeSdm($data);
    }

    public function resolveEmployeeContext(string $akunId, string $employeeId = '', string $token = ''): array
    {
        $cleanToken = trim($token);
        $account = trim($akunId) !== '' ? $this->getAccount(trim($akunId), $cleanToken) : null;

        $rawEmployeeId = data_get($account, 'employeeId')
            ?? data_get($account, 'employee_id')
            ?? $employeeId;
        $resolvedEmployeeId = $this->stringValue($rawEmployeeId);

        if (! $this->isUuidV7($resolvedEmployeeId)) {
            $resolvedEmployeeId = '';
        }

        $sdm = $resolvedEmployeeId !== '' ? $this->getSdm($resolvedEmployeeId, $cleanToken) : null;
        $kodePeran = data_get($account, 'kodePeran')
            ?? data_get($account, 'kode_peran')
            ?? '';

        $namaLengkap = $this->extractEmployeeName($sdm, $account);

        return [
            'account' => $account,
            'sdm' => $sdm,
            'employeeId' => $resolvedEmployeeId,
            'kodePeran' => $this->stringValue($kodePeran),
            'namaLengkap' => $namaLengkap,
        ];
    }

    public function extractEmployeeName(?array $sdm, ?array $account = null, string $fallback = '-'): string
    {
        $candidates = [
            data_get($sdm, 'namaLengkap'),
            data_get($sdm, 'nama_lengkap'),
            data_get($sdm, 'nama'),
            data_get($sdm, 'full_name'),
            data_get($sdm, 'fullName'),
            data_get($sdm, 'name'),
            data_get($account, 'namaLengkap'),
            data_get($account, 'nama_lengkap'),
            data_get($account, 'nama'),
            data_get($account, 'name'),
        ];

        foreach ($candidates as $candidate) {
            $value = $this->stringValue($candidate);
            if ($value !== '') {
                return $value;
            }
        }

        return $fallback;
    }

    public function normalizeSdm(array $sdm): array
    {
        $name = $this->extractEmployeeName($sdm, null, '');

        if ($name !== '') {
            if ($this->stringValue(data_get($sdm, 'namaLengkap')) === '') {
                $sdm['namaLengkap'] = $name;
            }
            if ($this->stringValue(data_get($sdm, 'nama')) === '') {
                $sdm['nama'] = $name;
            }
        }

        return $sdm;
    }

    public function normalizeAccount(array $account): array
    {
        $name = $this->extractEmployeeName(null, $account, '');

        if ($name !== '') {
            if ($this->stringValue(data_get($account, 'nama')) === '') {
                $account['nama'] = $name;
            }
            if ($this->stringValue(data_get($account, 'namaLengkap')) === '') {
                $account['namaLengkap'] = $name;
            }
        }

        return $account;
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
        if ($secret === '') {
            return config('services.f1.mock') ? $this->decodeJwtPayload($parts[1]) : null;
        }

        $signed = $parts[0].'.'.$parts[1];
        $signature = $this->base64UrlDecode($parts[2]);
        $algorithms = [
            'HS256' => 'sha256',
            'HS384' => 'sha384',
            'HS512' => 'sha512',
        ];
        $algorithm = strtoupper((string) config('services.f1.jwt_algorithm', 'HS256'));

        if (! isset($algorithms[$algorithm])) {
            return null;
        }

        $expected = hash_hmac($algorithms[$algorithm], $signed, $secret, true);
        if (! hash_equals($expected, $signature)) {
            return null;
        }

        return $this->decodeJwtPayload($parts[1]);
    }

    private function decodeJwtPayload(string $encodedPayload): ?array
    {
        $payload = json_decode($this->base64UrlDecodeText($encodedPayload), true);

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