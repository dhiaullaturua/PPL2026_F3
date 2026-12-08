<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;
    /**
     * A basic test example.
     */
    public function test_the_api_calendar_route_returns_a_successful_response(): void
    {
        $response = $this->getJson('/api/v1/calendar/holidays');

        $response->assertOk()->assertJsonPath('status', 'success');
    }
}
