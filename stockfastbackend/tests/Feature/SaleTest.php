<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SaleTest extends TestCase
{
    use RefreshDatabase;

    private User $alice;
    private User $bob;

    protected function setUp(): void
    {
        parent::setUp();
        DB::table('plans')->insert([['id' => 1, 'name' => 'Free'], ['id' => 2, 'name' => 'Pro']]);
        DB::table('categories')->insert(['id' => 1, 'name' => 'Ropa']);
        $this->alice = $this->makeUser('alice');
        $this->bob = $this->makeUser('bob');
    }

    private function makeUser(string $username): User
    {
        return User::create([
            'name' => $username,
            'last_name' => 'Test',
            'username' => $username,
            'email' => "$username@example.com",
            'password' => 'Secret1!x',
        ]);
    }

    /** Creates a lot with one product (stock 5) for the user and returns the product id. */
    private function makeProduct(User $user, int $quantity = 5): int
    {
        $this->actingAs($user, 'api')->postJson('/api/crear-lote', [
            'shipping_cost' => 10,
            'purchase_date' => '2026-12-01',
            'products' => [[
                'name' => 'Jacket',
                'quantity' => $quantity,
                'purchase_price' => 10,
                'estimated_sale_price' => 20,
                'category_id' => 1,
            ]],
        ])->assertOk();

        return (int) DB::table('products')->max('id');
    }

    private function makeSale(User $user, int $productId, int $quantity = 2): int
    {
        $this->actingAs($user, 'api')->postJson('/api/make-sale', [
            'product_id' => $productId,
            'sale_price' => 30,
            'quantity' => $quantity,
            'sale_date' => '2026-12-02',
        ])->assertOk();

        return (int) DB::table('sales')->max('id');
    }

    private function stock(int $productId): int
    {
        return (int) DB::table('products')->where('id', $productId)->value('quantity');
    }

    public function test_store_creates_sale_and_reduces_stock(): void
    {
        $product = $this->makeProduct($this->alice);
        $this->makeSale($this->alice, $product, 2);

        $this->assertSame(3, $this->stock($product));
        $this->assertSame($this->alice->id, (int) DB::table('sales')->value('user_id'));
    }

    public function test_store_rejects_insufficient_stock_without_creating_sale(): void
    {
        $product = $this->makeProduct($this->alice, 1);

        $this->actingAs($this->alice, 'api')->postJson('/api/make-sale', [
            'product_id' => $product, 'sale_price' => 30, 'quantity' => 2, 'sale_date' => '2026-12-02',
        ])->assertStatus(400);

        $this->assertSame(1, $this->stock($product));
        $this->assertSame(0, DB::table('sales')->count());
    }

    public function test_cannot_sell_another_users_product(): void
    {
        $product = $this->makeProduct($this->alice);

        $this->actingAs($this->bob, 'api')->postJson('/api/make-sale', [
            'product_id' => $product, 'sale_price' => 30, 'quantity' => 2, 'sale_date' => '2026-12-02',
        ])->assertStatus(422);

        $this->assertSame(5, $this->stock($product));
        $this->assertSame(0, DB::table('sales')->count());
    }

    public function test_cannot_update_another_users_sale(): void
    {
        $sale = $this->makeSale($this->alice, $this->makeProduct($this->alice));

        $this->actingAs($this->bob, 'api')->putJson("/api/update-sale/$sale", [
            'sale_price' => 1, 'quantity' => 2, 'sale_date' => '2026-12-02',
        ])->assertNotFound();

        $this->assertEquals(30, DB::table('sales')->value('sale_price'));
    }

    public function test_cannot_delete_another_users_sale(): void
    {
        $product = $this->makeProduct($this->alice);
        $this->makeSale($this->alice, $product);
        $sale = (int) DB::table('sales')->value('id');

        $this->actingAs($this->bob, 'api')->deleteJson("/api/delete-sale/$sale")->assertNotFound();

        $this->assertSame(1, DB::table('sales')->count());
        $this->assertSame(3, $this->stock($product));
    }

    public function test_update_increasing_quantity_takes_stock(): void
    {
        $product = $this->makeProduct($this->alice);
        $sale = $this->makeSale($this->alice, $product, 2);

        $this->actingAs($this->alice, 'api')->putJson("/api/update-sale/$sale", [
            'sale_price' => 30, 'quantity' => 4, 'sale_date' => '2026-12-02',
        ])->assertOk();

        $this->assertSame(4, (int) DB::table('sales')->value('quantity'));
        $this->assertSame(1, $this->stock($product));
    }

    public function test_update_decreasing_quantity_returns_stock(): void
    {
        $product = $this->makeProduct($this->alice);
        $sale = $this->makeSale($this->alice, $product, 2);

        $this->actingAs($this->alice, 'api')->putJson("/api/update-sale/$sale", [
            'sale_price' => 30, 'quantity' => 1, 'sale_date' => '2026-12-02',
        ])->assertOk();

        $this->assertSame(1, (int) DB::table('sales')->value('quantity'));
        $this->assertSame(4, $this->stock($product));
    }

    public function test_update_rejects_quantity_above_stock(): void
    {
        $product = $this->makeProduct($this->alice);
        $sale = $this->makeSale($this->alice, $product, 2);

        $this->actingAs($this->alice, 'api')->putJson("/api/update-sale/$sale", [
            'sale_price' => 30, 'quantity' => 6, 'sale_date' => '2026-12-02',
        ])->assertStatus(400)->assertJson(['type' => 'insufficient_stock']);

        $this->assertSame(2, (int) DB::table('sales')->value('quantity'));
        $this->assertSame(3, $this->stock($product));
    }

    public function test_update_sale_can_rename_its_product(): void
    {
        $product = $this->makeProduct($this->alice);
        $sale = $this->makeSale($this->alice, $product);
        $data = ['sale_price' => 30, 'quantity' => 2, 'sale_date' => '2026-12-02'];

        $this->actingAs($this->alice, 'api')->putJson("/api/update-sale/$sale", $data + ['name' => 'Coat'])
            ->assertOk()->assertJsonPath('venta.product.name', 'Coat');
        $this->assertSame('Coat', DB::table('products')->where('id', $product)->value('name'));
        $this->assertSame(3, $this->stock($product));

        $this->putJson("/api/update-sale/$sale", $data + ['name' => ''])->assertStatus(422);
        $this->actingAs($this->bob, 'api')->putJson("/api/update-sale/$sale", $data + ['name' => 'Hacked'])
            ->assertNotFound();
        $this->assertSame('Coat', DB::table('products')->where('id', $product)->value('name'));
    }

    public function test_delete_own_sale_restores_stock(): void
    {
        $product = $this->makeProduct($this->alice);
        $sale = $this->makeSale($this->alice, $product, 2);

        $this->actingAs($this->alice, 'api')->deleteJson("/api/delete-sale/$sale")->assertOk();

        $this->assertSame(0, DB::table('sales')->count());
        $this->assertSame(5, $this->stock($product));
    }
}
