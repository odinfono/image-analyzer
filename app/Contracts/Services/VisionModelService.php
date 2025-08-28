<?php
namespace App\Contracts\Services;

interface VisionModelService
{
    /** @return array Arbitrary structured result (will be saved as JSON). */
    public function analyze(string $imageInput, string $prompt): array;
}
