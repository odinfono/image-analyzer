<?php

namespace App\Services;

use App\Contracts\Repositories\AnalysisRepository;
use App\Contracts\Services\AnalysisService;
use App\Contracts\Services\ImageStorageService;
use App\Contracts\Services\VisionModelService;
use App\Jobs\AnalyzeImageJob;
use App\Models\Analysis;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;

class AnalysisServiceImpl implements AnalysisService
{
    public function __construct(
        private AnalysisRepository $repo,
        private ImageStorageService $storage,
        private VisionModelService $vision,
    ) {}

    public function queueAnalysis(UploadedFile $image): Analysis
    {
        $imagePath = $this->storage->storeUploadedFile($image);

        $analysis = $this->repo->create([
            'status' => 'queued',
            'image_path' => $imagePath,
        ]);

        AnalyzeImageJob::dispatch($analysis->id);
        return $analysis;
    }

    public function processAnalysis(int $analysisId): void
    {
        $analysis = $this->repo->find($analysisId);
        if (!$analysis) return;

        $this->repo->update($analysis, ['status' => 'processing']);

        $prompt = "You are a property issue detector. Provide: 
1) concise summary, 
2) bullet list of detected issues, 
3) recommendations w/ urgency (low/medium/high).";

        $visionInput = $this->storage->forVisionInput($analysis->image_path);
        $result = $this->vision->analyze($visionInput, $prompt);
        Log::info(json_encode($result));
        $this->repo->update($analysis, [
            'status' => 'done',
            'result' => $result,
        ]);
    }
}
