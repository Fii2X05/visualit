<?php

namespace App\Http\Controllers;

use App\Models\Transaction;
use App\Services\PaymentService;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

class TransactionController
{
    public function approve($id, PaymentService $paymentService)
    {
        if (!Auth::user()->can('approve-tx')) {
            abort(403);
        }

        $tx = Transaction::findOrFail($id);
        $paymentService->disburse($tx);
        $tx->save();

        Log::info('Transaction approved', ['tx_id' => $id]);
    }
}