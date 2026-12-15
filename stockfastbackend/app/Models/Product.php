<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{

    protected $fillable = [
        'name',
        'quantity',
        'purchase_price',
        'estimated_sale_price',
        'category_id',
        'description',
        'shipping_cost_per_unit',
        'purchase_id',
        'size'
    ];

    protected $casts = [
        'purchase_price' => 'decimal:2',
        'estimated_sale_price' => 'decimal:2',
    ];

    /** In production the column defaults to the text 'null': that means no size. */
    public function getSizeAttribute(?string $value): ?string
    {
        return $value === 'null' ? null : $value;
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }
    public function purchase()
    {
        return $this->belongsTo(Purchase::class);
    }
    public function sales()
    {
        return $this->hasMany(Sale::class);
    }
}
