<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Public demo account: Pro plan without expiry, and its sample data moved
     * forward so the last sale is today. Lots and sales move the same number of
     * days, so amounts, profits and the time between them do not change.
     */
    public function up(): void
    {
        $userId = DB::table('users')->where('username', 'johndoe')->value('id');
        $proId = DB::table('plans')->where('name', 'Pro')->value('id');
        if (!$userId || !$proId) {
            return;
        }

        DB::table('users')->where('id', $userId)->update(['plan_id' => $proId, 'plan_expires_at' => null]);

        $lastSale = DB::table('sales')->where('user_id', $userId)->max('sale_date');
        $days = $lastSale ? (int) round(Carbon::parse($lastSale)->startOfDay()->diffInDays(today())) : 0;
        if ($days <= 0) {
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

    /** Nothing to undo: it only refreshes sample data. */
    public function down(): void {}
};
