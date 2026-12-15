<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;
use Tymon\JWTAuth\Facades\JWTAuth;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    /** The frontend reads the plan from the token to lock the Pro options. */
    public function test_register_token_includes_the_default_plan(): void
    {
        DB::table('plans')->insert(['id' => 1, 'name' => 'Free']);

        $token = $this->postJson('/api/register', [
            'name' => 'Alice',
            'last_name' => 'Test',
            'username' => 'alice',
            'email' => 'alice@example.com',
            'password' => 'Secret1!x',
        ])->assertOk()->json('token');

        $this->assertSame('Free', JWTAuth::setToken($token)->getPayload()->get('plan'));
    }
}
