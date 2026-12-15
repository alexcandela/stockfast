<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\Sale;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DataController extends Controller
{
    // ==================== CÁLCULO DE COSTOS ====================

    /** @var array<int, int> Original units per purchase id (stock + sold), loaded in bulk. */
    private array $lotUnits = [];

    private function precargarUnidadesLotes(iterable $purchaseIds): void
    {
        $missing = collect($purchaseIds)->reject(fn ($id) => array_key_exists($id, $this->lotUnits));
        $this->lotUnits += Purchase::originalUnitsByPurchase($missing);
    }

    private function obtenerCostoRealProducto($product, $saleQuantity = null)
    {
        if (!$product || !$product->purchase) {
            Log::warning('Product sin purchase', ['product_id' => $product->id ?? 'null']);
            return $product->purchase_price ?? 0;
        }

        $purchase = $product->purchase;

        // Cantidad total original del LOTE completo (ventas + stock actual de cada producto)
        $this->precargarUnidadesLotes([$purchase->id]);
        $totalQty = $this->lotUnits[$purchase->id] ?? 0;

        // Dividir envío en partes iguales entre todas las unidades del lote
        $shippingShare = $totalQty > 0
            ? $purchase->shipping_cost / $totalQty
            : 0;

        $costoReal = $product->purchase_price + $shippingShare;

        return $costoReal;
    }

    // ==================== CÁLCULO DE INGRESOS ====================

    private function calcularIngresosBrutos($sales)
    {
        return $sales->sum(function ($sale) {
            return $sale->sale_price * ($sale->quantity ?? 1);
        });
    }

    private function calcularCostosTotales($sales)
    {
        $this->precargarUnidadesLotes($sales->pluck('product.purchase_id'));

        return $sales->sum(function ($sale) {

            // Pasar la cantidad de la venta para el cálculo correcto
            $productCost = $this->obtenerCostoRealProducto($sale->product, $sale->quantity ?? 1);

            return $productCost * ($sale->quantity ?? 1);
        });
    }

    private function calcularNetosVentas($sales)
    {
        return $this->calcularIngresosBrutos($sales) - $this->calcularCostosTotales($sales);
    }

    /** Null when there is nothing to compare with: no sales, or a loss, the month before. */
    private function calcularVariacionPorcentual($valorActual, $valorAnterior)
    {
        if ($valorAnterior <= 0) {
            return null;
        }
        return round((($valorActual - $valorAnterior) / $valorAnterior) * 100, 2);
    }

    public function calcularIngresos($sales, $salesPrevMonth = null)
    {

        $brutos = $this->calcularIngresosBrutos($sales);
        $costes = $this->calcularCostosTotales($sales);

        $netos = $brutos - $costes;
        $margenBruto = $brutos > 0 ? ($netos / $brutos) * 100 : 0;

        $ingresos = [
            'brutos' => round($brutos, 2),
            'costes' => round($costes, 2),
            'netos' => round($netos, 2),
            'margen_bruto' => round($margenBruto, 2),
        ];

        if ($salesPrevMonth) {
            $prevNetos = $this->calcularNetosVentas($salesPrevMonth);
            $ingresos['variacion_mes'] = $this->calcularVariacionPorcentual($netos, $prevNetos);
        } else {
            $ingresos['variacion_mes'] = null;
        }

        return $ingresos;
    }

    // ==================== CÁLCULO DE VENTAS ====================

    private function contarVentasTotales($sales)
    {
        return $sales->sum(fn($sale) => $sale->quantity ?? 1);
    }

    /** The 5 products with most units sold. */
    private function obtenerProductosMasVendidos($sales)
    {
        // "Camiseta" and "camiseta " are the same product, as in the statistics page
        return $sales->groupBy(fn($sale) => Str::lower(Str::ascii(trim($sale->product->name ?? 'Desconocido'))))
            ->map(fn($group) => [
                'name' => trim($group->first()->product->name ?? 'Desconocido'),
                'quantity' => $group->sum(fn($sale) => $sale->quantity ?? 1),
            ])
            ->sortByDesc('quantity')
            ->take(5)
            ->values();
    }

    public function calcularNumVentas($sales, $salesPrevMonth = null)
    {
        $numActual = $this->contarVentasTotales($sales);
        $top = $this->obtenerProductosMasVendidos($sales);

        $salesNum = [
            'quantity' => $numActual,
            'product' => $top->first() ?? ['name' => 'Ninguno', 'quantity' => 0],
            'top' => $top,
        ];

        if ($salesPrevMonth) {
            $numPrev = $this->contarVentasTotales($salesPrevMonth);
            $salesNum['variacion_mes'] = $this->calcularVariacionPorcentual($numActual, $numPrev);
        } else {
            $salesNum['variacion_mes'] = null;
        }

        return $salesNum;
    }

    // ==================== VALIDACIÓN DE ACCESO ====================

    private function validarAccesoPlanFree($month, $plan)
    {
        if ($plan !== 'Free' || !$month || $month === 'total') {
            return true;
        }

        $now = Carbon::now();
        $currentMonth = $now->format('Y-m');
        $previousMonth = $now->copy()->subMonthNoOverflow()->format('Y-m');

        return in_array($month, [$currentMonth, $previousMonth]);
    }

    // ==================== OBTENCIÓN DE DATOS ====================

    private function obtenerVentasPorMes($userId, $month, $yearOnly = null)
    {
        $query = Sale::with('product.purchase')->where('user_id', $userId);

        if ($month && $month !== 'total') {
            $start = Carbon::parse($month . '-01')->startOfMonth();
            $end = Carbon::parse($month . '-01')->endOfMonth();
            $query->whereBetween('sale_date', [$start->toDateString(), $end->toDateString()]);
        } elseif ($yearOnly) {
            $query->whereYear('sale_date', $yearOnly);
        }

        return $query->get();
    }

    private function obtenerVentasMesAnterior($userId, $month)
    {
        if (!$month || $month === 'total') {
            return null;
        }

        $start = Carbon::parse($month . '-01')->startOfMonth();
        $startPrev = $start->copy()->subMonth()->startOfMonth();
        $endPrev = $start->copy()->subMonth()->endOfMonth();

        return Sale::with('product.purchase')
            ->where('user_id', $userId)
            ->whereBetween('sale_date', [$startPrev->toDateString(), $endPrev->toDateString()])
            ->get();
    }

    private function agruparVentasPorDia($sales)
    {
        return $sales->groupBy(fn ($sale) => (string) $sale->sale_date)
            ->map(fn ($group, $date) => [
                'sale_date' => $date,
                'quantity' => (int) $group->sum('quantity'),
            ])
            ->sortKeys()
            ->values();
    }

    // ==================== ENDPOINT PRINCIPAL ====================

    public function getGeneralData(Request $request)
    {
        $user = Auth::user();
        $filter = $request->query('month');
        $plan = $user->plan->name ?? 'Free';

        $month = null;
        $yearOnly = null;

        if ($filter && $filter !== 'total') {
            if (str_contains($filter, '-')) {
                $month = $filter;
            } else {
                $yearOnly = $filter;
            }
        }

        try {
            if (!$this->validarAccesoPlanFree($month, $plan)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tu plan Free solo permite ver las ventas del mes actual y anterior.'
                ], 403);
            }

            $sales = $this->obtenerVentasPorMes($user->id, $month, $yearOnly);
            $salesPrevMonth = $this->obtenerVentasMesAnterior($user->id, $month);

            $ingresos = $this->calcularIngresos($sales, $salesPrevMonth);
            $quantitySales = $this->calcularNumVentas($sales, $salesPrevMonth);

            $stockTotal = Product::join('purchases', 'products.purchase_id', '=', 'purchases.id')
                ->where('purchases.user_id', $user->id)
                ->sum('products.quantity') ?? 0;

            return response()->json([
                'success' => true,
                // Units sold per day: all the chart needs (not the raw sales)
                'data' => $this->agruparVentasPorDia($sales),
                'ingresos' => $ingresos,
                'numeroVentas' => $quantitySales,
                'stockTotal' => $stockTotal
            ], 200);
        } catch (\Throwable $th) {
            Log::error('Error en getGeneralData@DataController', [
                'exception' => $th->getMessage(),
                'trace' => $th->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al obtener los datos.'
            ], 500);
        }
    }

    // ==================== DATOS DE STOCK ====================

    public function calcularDatosStock($user)
    {
        $purchases = Purchase::with('products.purchase')
            ->where('user_id', $user->id)
            ->get();
        $this->precargarUnidadesLotes($purchases->pluck('id'));
        $data['valor_stock'] = $purchases->sum(function ($purchase) {
            return $purchase->products->sum(function ($product) {
                return $product->quantity * $this->obtenerCostoRealProducto($product);
            });
        });
        $data['valor_potencial'] = $purchases->sum(function ($purchase) {
            return $purchase->products->sum(function ($product) {
                return $product->quantity * ($product->estimated_sale_price ?? 0);
            });
        });
        $data['posibles_beneficios'] = $data['valor_potencial'] - $data['valor_stock'];
        $data['beneficio_porcentual'] = $data['valor_stock'] > 0
            ? ($data['posibles_beneficios'] / $data['valor_stock']) * 100
            : 0;

        $data['valor_stock'] = round($data['valor_stock'], 2);
        $data['valor_potencial'] = round($data['valor_potencial'], 2);
        $data['posibles_beneficios'] = round($data['posibles_beneficios'], 2);
        $data['beneficio_porcentual'] = round($data['beneficio_porcentual'], 2);

        return $data;
    }

    public function getStockData()
    {
        $user = Auth::user();
        try {
            $data = $this->calcularDatosStock($user);
            return response()->json([
                'success' => true,
                'data' => $data
            ], 200);
        } catch (\Throwable $th) {
            Log::error('Error en getStockData@DataController', [
                'exception' => $th->getMessage(),
                'trace' => $th->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error al obtener los datos de stock.'
            ], 500);
        }
    }
}
