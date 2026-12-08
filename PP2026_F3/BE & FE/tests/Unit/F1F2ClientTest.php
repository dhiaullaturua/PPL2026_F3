<?php

namespace Tests\Unit;

use App\Services\F1F2Client;
use Tests\TestCase;

class F1F2ClientTest extends TestCase
{
    public function test_mock_account_and_sdm_resolve_uuid_v7_context(): void
    {
        config()->set('services.f1.mock', true);
        config()->set('services.f2.mock', true);

        $client = app(F1F2Client::class);
        $context = $client->resolveEmployeeContext(
            '01929b4a-83a1-7d55-8b12-9f7c2e4a6b10',
            '',
            ''
        );

        $this->assertSame('01929b4a-5f10-7a22-9d44-3c8f1b2e7a90', $context['employeeId']);
        $this->assertSame('karyawan', $context['kodePeran']);
        $this->assertSame('EMP-20220914', $context['sdm']['nomorPegawai']);
    }

    public function test_jwt_hs256_signature_is_verified(): void
    {
        config()->set('services.f1.jwt_secret', 'f1-test-secret');
        config()->set('services.f1.jwt_algorithm', 'HS256');

        $header = rtrim(strtr(base64_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT'])), '+/', '-_'), '=');
        $payload = rtrim(strtr(base64_encode(json_encode([
            'akunId' => '01929b4a-83a1-7d55-8b12-9f7c2e4a6b10',
            'kodePeran' => 'karyawan',
            'exp' => time() + 3600,
        ])), '+/', '-_'), '=');
        $signature = rtrim(strtr(base64_encode(hash_hmac('sha256', $header.'.'.$payload, 'f1-test-secret', true)), '+/', '-_'), '=');

        $decoded = app(F1F2Client::class)->verifyJwt($header.'.'.$payload.'.'.$signature);

        $this->assertIsArray($decoded);
        $this->assertSame('01929b4a-83a1-7d55-8b12-9f7c2e4a6b10', $decoded['akunId']);
    }

    public function test_jwt_rejects_invalid_signature(): void
    {
        config()->set('services.f1.jwt_secret', 'f1-test-secret');

        $header = rtrim(strtr(base64_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT'])), '+/', '-_'), '=');
        $payload = rtrim(strtr(base64_encode(json_encode([
            'akunId' => '01929b4a-83a1-7d55-8b12-9f7c2e4a6b10',
            'exp' => time() + 3600,
        ])), '+/', '-_'), '=');

        $decoded = app(F1F2Client::class)->verifyJwt($header.'.'.$payload.'.c2lnbmF0dXJlLW5vdC12YWxpZA');

        $this->assertNull($decoded);
    }
}
