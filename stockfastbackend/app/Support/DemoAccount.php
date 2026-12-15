<?php

namespace App\Support;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/** The public demo account ("Probar la demo" on the login page). */
class DemoAccount
{
    public const USERNAME = 'johndoe';

    private const MAX_AGE_DAYS = 7;

    /**
     * Keeps the demo on the Pro plan and its sample data recent: when the last sale
     * is over a week old, every lot and sale moves forward the same number of days
     * so that sale is today. Amounts, profits and the time between dates stay equal.
     */
    public static function refresh(User $user): void
    {
        if ($user->username !== self::USERNAME) {
            return;
        }

        try {
            DB::transaction(function () use ($user) {
                // Two visitors logging in at once must not move the dates twice
                DB::table('users')->where('id', $user->id)->lockForUpdate()->first();

                $proId = DB::table('plans')->where('name', 'Pro')->value('id');
                if ($proId && $user->plan_id !== $proId) {
                    DB::table('users')->where('id', $user->id)
                        ->update(['plan_id' => $proId, 'plan_expires_at' => null]);
                }

                self::moveDatesForward($user->id);
            });
        } catch (\Throwable $th) {
            // Old sample data is better than a demo nobody can enter
            Log::error('Error en refresh@DemoAccount', ['exception' => $th->getMessage()]);
        }

        $user->refresh();
    }

    private static function moveDatesForward(int $userId): void
    {
        $lastSale = DB::table('sales')->where('user_id', $userId)
            ->where('sale_date', '<=', today()->toDateString())
            ->max('sale_date');
        $days = $lastSale ? (int) round(Carbon::parse($lastSale)->startOfDay()->diffInDays(today())) : 0;
        if ($days <= self::MAX_AGE_DAYS) {
            return;
        }

        foreach (['sales' => 'sale_date', 'purchases' => 'purchase_date'] as $table => $column) {
            foreach (DB::table($table)->where('user_id', $userId)->pluck($column, 'id') as $id => $date) {
                DB::table($table)->where('id', $id)->update([
                    $column => Carbon::parse($date)->addDays($days)->toDateString(),
                ]);
            }
        }
    }
}
