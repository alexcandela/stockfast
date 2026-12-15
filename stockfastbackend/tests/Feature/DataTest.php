<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Locks the business calculations (shipping split per original unit of the lot,
 * profit, margin, stock value) so performance work cannot change them.
 */
class DataTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        DB::table('plans')->insert([['id' => 1, 'name' => 'Free'], ['id' => 2, 'name' => 'Pro']]);
        DB::table('categories')->insert(['id' => 1, 'name' => 'Ropa']);
        $this->user = User::create([
            'name' => 'Alice', 'last_name' => 'Test', 'username' => 'alice',
            'email' => 'alice@example.com', 'password' => 'Secret1!x', 'plan_id' => 2,
        ]);
        $this->user->forceFill(['plan_id' => 2])->save();
    }

    /**
     * Lot: shipping 10 €, P1 x3 at 10 € (est. 20 €), P2 x2 at 20 € (est. 40 €).
     * 5 original units -> 2 € shipping per unit.
     * Sales: P1 x2 at 30 €, P2 x1 at 50 €.
     */
    private function seedScenario(): void
    {
        $this->actingAs($this->user, 'api')->postJson('/api/crear-lote', [
            'shipping_cost' => 10,
            'purchase_date' => '2026-12-01',
            'products' => [
                ['name' => 'P1', 'quantity' => 3, 'purchase_price' => 10, 'estimated_sale_price' => 20, 'category_id' => 1],
                ['name' => 'P2', 'quantity' => 2, 'purchase_price' => 20, 'estimated_sale_price' => 40, 'category_id' => 1],
            ],
        ])->assertOk();

        $ids = DB::table('products')->orderBy('id')->pluck('id', 'name');
        $this->sell($ids['P1'], 2, 30, '2026-12-02');
        $this->sell($ids['P2'], 1, 50, '2026-12-03');
    }

    private function sell(int $productId, int $quantity, float $price, string $date): void
    {
        $this->actingAs($this->user, 'api')->postJson('/api/make-sale', [
            'product_id' => $productId, 'sale_price' => $price, 'quantity' => $quantity, 'sale_date' => $date,
        ])->assertOk();
    }

    private function countQueries(callable $callback): int
    {
        $count = 0;
        DB::listen(function () use (&$count) {
            $count++;
        });
        $callback();

        return $count;
    }

    public function test_general_data_totals(): void
    {
        $this->seedScenario();

        $response = $this->actingAs($this->user, 'api')->getJson('/api/getgeneraldata?month=2026-12')->assertOk();

        $response->assertJson([
            'ingresos' => ['brutos' => 110, 'costes' => 46, 'netos' => 64, 'margen_bruto' => 58.18],
            'numeroVentas' => ['quantity' => 3, 'product' => ['name' => 'P1', 'quantity' => 2],
                'top' => [['name' => 'P1', 'quantity' => 2], ['name' => 'P2', 'quantity' => 1]]],
            'stockTotal' => 2,
        ]);
    }

    public function test_general_data_returns_sales_grouped_by_day_for_the_chart(): void
    {
        $this->seedScenario();
        $this->sell((int) DB::table('products')->where('name', 'P1')->value('id'), 1, 30, '2026-12-03');

        $data = $this->actingAs($this->user, 'api')->getJson('/api/getgeneraldata?month=2026-12')->json('data');

        $this->assertEquals([
            ['sale_date' => '2026-12-02', 'quantity' => 2],
            ['sale_date' => '2026-12-03', 'quantity' => 2],
        ], $data);
    }

    public function test_sales_list_profit_per_sale(): void
    {
        $this->seedScenario();

        $sales = collect($this->actingAs($this->user, 'api')->getJson('/api/getsales')->assertOk()->json('data'))
            ->keyBy(fn ($sale) => $sale['product']['name']);

        $this->assertEquals(2, $sales['P1']['shipping_cost']);
        $this->assertEquals(36, $sales['P1']['benefit']);
        $this->assertEquals(60, $sales['P1']['benefitPercent']);
        $this->assertEquals(28, $sales['P2']['benefit']);
        $this->assertEquals(56, $sales['P2']['benefitPercent']);
    }

    public function test_updated_sale_is_returned_with_the_same_calculation_as_the_list(): void
    {
        $this->seedScenario();
        $id = DB::table('sales')->orderBy('id')->value('id');

        $updated = $this->actingAs($this->user, 'api')->putJson("/api/update-sale/$id", [
            'sale_price' => 40, 'quantity' => 3, 'sale_date' => '2026-12-02',
        ])->assertOk()->json('venta');

        $listed = collect($this->actingAs($this->user, 'api')->getJson('/api/getsales')->json('data'))
            ->firstWhere('id', $id);

        $this->assertEquals(84, $updated['benefit']); // 3 x (40 - 10 - 2)
        $this->assertEquals($listed, $updated);
    }

    public function test_stock_values(): void
    {
        $this->seedScenario();

        $this->actingAs($this->user, 'api')->getJson('/api/get-stock-data')->assertOk()->assertJson(['data' => [
            'valor_stock' => 34,
            'valor_potencial' => 60,
            'posibles_beneficios' => 26,
            'beneficio_porcentual' => 76.47,
        ]]);
    }

    public function test_totals_of_the_sales_list_add_up_without_rounding_drift(): void
    {
        // 10 € / 3 units: 3.3333 € each. Rounding every sale first would give 20.01 €
        $this->actingAs($this->user, 'api')->postJson('/api/crear-lote', [
            'shipping_cost' => 10, 'purchase_date' => '2026-12-01',
            'products' => [['name' => 'P', 'quantity' => 3, 'purchase_price' => 0, 'estimated_sale_price' => 10, 'category_id' => 1]],
        ])->assertOk();
        foreach (range(1, 3) as $day) {
            $this->sell((int) DB::table('products')->value('id'), 1, 10, "2026-12-0$day");
        }

        $list = collect($this->actingAs($this->user, 'api')->getJson('/api/getsales')->json('data'));
        $general = $this->actingAs($this->user, 'api')->getJson('/api/getgeneraldata?month=2026-12')->json('ingresos');

        $this->assertEqualsWithDelta(20, $list->sum('benefit'), 0.0001);
        $this->assertEquals(20, $general['netos']);
    }

    public function test_stock_shows_the_current_shipping_share_after_editing_a_quantity(): void
    {
        $this->seedScenario();
        $id = DB::table('products')->where('name', 'P1')->value('id');
        // P1 has 1 left; 6 makes 10 original units in the lot: 1 € each instead of 2 €
        $this->actingAs($this->user, 'api')->putJson("/api/update-product/$id", [
            'name' => 'P1', 'quantity' => 6, 'purchase_price' => 10, 'estimated_sale_price' => 20, 'category_id' => 1,
        ])->assertOk();

        $products = $this->actingAs($this->user, 'api')->getJson('/api/get-products')->assertOk()->json('products');

        $this->assertCount(2, $products);
        foreach ($products as $product) {
            $this->assertEquals(1, $product['shipping_cost_per_unit']);
        }
    }

    public function test_there_is_no_variation_without_a_month_to_compare(): void
    {
        $this->seedScenario();
        $this->sell((int) DB::table('products')->where('name', 'P2')->value('id'), 1, 50, '2027-01-05');

        $get = fn ($month) => $this->actingAs($this->user, 'api')->getJson("/api/getgeneraldata?month=$month")->json();

        $this->assertNull($get('2026-12')['ingresos']['variacion_mes']);
        $this->assertNull($get('2026-12')['numeroVentas']['variacion_mes']);
        $this->assertEquals(-56.25, $get('2027-01')['ingresos']['variacion_mes']); // 64 -> 28
        $this->assertEquals(-66.67, $get('2027-01')['numeroVentas']['variacion_mes']); // 3 -> 1
    }

    public function test_free_plan_can_open_the_previous_month_on_the_last_day_of_a_month(): void
    {
        $this->user->forceFill(['plan_id' => 1])->save();
        $this->travelTo('2026-03-31 12:00:00');

        $this->actingAs($this->user->fresh(), 'api')->getJson('/api/getgeneraldata?month=2026-02')->assertOk();
        $this->actingAs($this->user->fresh(), 'api')->getJson('/api/getgeneraldata?month=2026-01')->assertForbidden();
    }

    public function test_endpoints_do_not_query_per_sale(): void
    {
        $this->seedScenario();
        $ids = DB::table('products')->pluck('id');
        foreach (range(1, 10) as $i) {
            $this->actingAs($this->user, 'api')->postJson('/api/crear-lote', [
                'shipping_cost' => 5, 'purchase_date' => '2026-12-01',
                'products' => [['name' => "X$i", 'quantity' => 5, 'purchase_price' => 1, 'estimated_sale_price' => 2, 'category_id' => 1]],
            ])->assertOk();
            $this->sell((int) DB::table('products')->max('id'), 1, 3, '2026-12-05');
        }

        foreach (['/api/getgeneraldata?month=2026-12', '/api/getsales', '/api/get-stock-data'] as $url) {
            $queries = $this->countQueries(fn () => $this->actingAs($this->user, 'api')->getJson($url)->assertOk());
            $this->assertLessThanOrEqual(12, $queries, "$url ran $queries queries");
        }
    }

    public function test_the_text_null_is_not_a_size(): void
    {
        $this->seedScenario();
        DB::table('products')->where('name', 'P1')->update(['size' => 'null']);
        DB::table('products')->where('name', 'P2')->update(['size' => 'M']);

        $sizes = collect($this->getJson('/api/getsales')->assertOk()->json('data'))
            ->pluck('product.size', 'product.name');

        $this->assertNull($sizes['P1']);
        $this->assertSame('M', $sizes['P2']);
    }
}
