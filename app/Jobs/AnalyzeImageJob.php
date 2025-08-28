<?php

namespace App\Jobs;

use App\Contracts\Services\AnalysisService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class AnalyzeImageJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public int $analysisId) {}

    public function handle(AnalysisService $service): void
    {
        $service->processAnalysis($this->analysisId);
    }

    public function failed(\Throwable $e): void
    {
        // Optional: you could inject the repo & mark failed here,
        // or catch & update inside `processAnalysis`.
    }
}
