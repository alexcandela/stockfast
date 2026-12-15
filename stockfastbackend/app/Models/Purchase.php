<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Purchase extends Model
{

    protected $fillable = [
        'user_id',
        'supplier_name',
        'shipping_agency',
        'shipping_cost',
        'purchase_date',
    ];

    protected $casts = [
        'shipping_cost' => 'decimal:2',
    ];


    public function products()
    {
        return $this->hasMany(Product::class);
    }
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Original units of each lot: current stock + units already sold, per purchase id.
     * Two aggregate queries for any number of lots (used to split shipping per unit).
     *
     * @param  iterable<int>  $purchaseIds
     * @return array<int, int>
     */
    public static function originalUnitsByPurchase(iterable $purchaseIds): array
    {
        $ids = collect($purchaseIds)->filter()->unique()->values();
        if ($ids->isEmpty()) {
            return [];
        }

        $stock = Product::whereIn('purchase_id', $ids)
            ->groupBy('purchase_id')
            ->selectRaw('purchase_id, SUM(quantity) as units')
            ->pluck('units', 'purchase_id');

        $sold = Sale::join('products', 'sales.product_id', '=', 'products.id')
            ->whereIn('products.purchase_id', $ids)
            ->groupBy('products.purchase_id')
            ->selectRaw('products.purchase_id as purchase_id, SUM(sales.quantity) as units')
            ->pluck('units', 'purchase_id');

        return $ids->mapWithKeys(fn ($id) => [
            $id => (int) ($stock[$id] ?? 0) + (int) ($sold[$id] ?? 0),
        ])->all();
    }

    public static function createWithProducts(array $data, $user): Purchase
    {
        return DB::transaction(function () use ($data, $user) {

            $data['user_id'] = $user->id;

            // Guardar antes de que $data se modifique
            $shippingCost = (float) ($data['shipping_cost'] ?? 0);
            $productsData = $data['products'] ?? [];

            $purchase = self::create($data);

            if (!empty($productsData)) {
                $totalQuantity = array_sum(array_column($productsData, 'quantity'));

                $shippingPerUnit = ($shippingCost > 0 && $totalQuantity > 0)
                    ? round($shippingCost / $totalQuantity, 2)
                    : 0;

                $products = array_map(function ($product) use ($shippingPerUnit) {
                    $product['shipping_cost_per_unit'] = $shippingPerUnit;
                    return $product;
                }, $productsData);

                $purchase->products()->createMany($products);
            }
            return $purchase->load('products');
        });
    }
}
