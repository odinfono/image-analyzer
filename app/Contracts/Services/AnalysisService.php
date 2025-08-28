<?php
namespace App\Contracts\Services;

use App\Models\Analysis;
use Illuminate\Http\UploadedFile;

interface AnalysisService
{
    public function queueAnalysis(UploadedFile $image): Analysis;
    public function processAnalysis(int $analysisId): void; // used by Job
}
