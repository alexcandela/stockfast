<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use App\Models\Purchase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class SaleRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return Auth::check();
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            // The product must belong to one of the user's purchases
            'product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')->where(
                    fn ($query) => $query->whereIn(
                        'purchase_id',
                        Purchase::select('id')->where('user_id', Auth::id())
                    )
                ),
            ],
            'sale_price' => 'required|numeric|min:0',
            'quantity' => 'required|integer|min:1',
            'sale_date' => 'required|date',
        ];
    }
}
