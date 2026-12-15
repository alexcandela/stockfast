<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DemoAccountTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithSales(string $username): User
    {
        $user = User::create([
            'name' => 'Test', 'last_name' => 'Test', 'username' => $username,
            'email' => "$username@example.com", 'password' => 'Secret1!x',
        ]);
        $purchaseId = DB::table('purchases')->insertGetId([
            'user_id' => $user->id, 'shipping_cost' => 5, 'purchase_date' => '2025-10-01',
        ]);
        $productId = DB::table('products')->insertGetId([
            'purchase_id' => $purchaseId, 'category_id' => 1, 'name' => 'P', 'quantity' => 1,
            'purchase_price' => 10, 'estimated_sale_price' => 20,
        ]);
        foreach (['2025-11-04', '2025-11-14'] as $date) {
            DB::table('sales')->insert([
                'user_id' => $user->id, 'product_id' => $productId,
                'sale_price' => 20, 'quantity' => 1, 'sale_date' => $date,
            ]);
        }

        return $user;
    }

    private function dates(User $user): array
    {
        return [
            ...DB::table('purchases')->where('user_id', $user->id)->pluck('purchase_date'),
            ...DB::table('sales')->where('user_id', $user->id)->orderBy('id')->pluck('sale_date'),
        ];
    }

    public function test_login_makes_only_the_demo_account_pro_and_recent(): void
    {
        $this->travelTo('2026-12-15 19:00:00');
        DB::table('plans')->insert([['id' => 1, 'name' => 'Free'], ['id' => 2, 'name' => 'Pro']]);
        DB::table('categories')->insert(['id' => 1, 'name' => 'Ropa']);
        $demo = $this->createUserWithSales('johndoe');
        $other = $this->createUserWithSales('alice');

        $this->login($demo);
        $this->login($other);

        $this->assertSame('Pro', $demo->refresh()->plan->name);
        $this->assertSame(['2026-11-01', '2026-12-05', '2026-12-15'], $this->dates($demo));
        $this->assertSame('Free', $other->refresh()->plan->name);
        $this->assertSame(['2025-10-01', '2025-11-04', '2025-11-14'], $this->dates($other));

        // Within a week the dates stay; after it they move again
        $this->travelTo('2026-12-22 10:00:00');
        $this->login($demo);
        $this->assertSame(['2026-11-01', '2026-12-05', '2026-12-15'], $this->dates($demo));
        $this->travelTo('2026-12-23 10:00:00');
        $this->login($demo);
        $this->assertSame(['2026-11-09', '2026-12-13', '2026-12-23'], $this->dates($demo));
    }

    private function login(User $user): void
    {
        $token = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Secret1!x'])
            ->assertOk()->json('token');

        // The app reads the plan from the token
        $claims = json_decode(base64_decode(strtr(explode('.', $token)[1], '-_', '+/')), true);
        $this->assertSame($user->username === 'johndoe' ? 'Pro' : 'Free', $claims['plan']);
    }
}
