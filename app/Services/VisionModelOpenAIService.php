<?php

namespace App\Services;

use App\Contracts\Services\VisionModelService;
use OpenAI\Laravel\Facades\OpenAI;
use Illuminate\Support\Facades\Log;

class VisionModelOpenAIService implements VisionModelService
{
    public function analyze(string $imageInput, string $prompt): array
    {
        $imageInputt = "https://m.media-amazon.com/images/I/61MEsG8t40L._AC_SY300_SX300_QL70_ML2_.jpg";
        $response = OpenAI::chat()->create([
            'model' => 'gpt-4o-mini',
            'messages' => [
                ['role' => 'system', 'content' => $prompt],
                ['role' => 'user', 'content' => [
                    ['type' => 'text', 'text' => 'Analyze the image and follow the system instructions.'],
                    ['type' => 'image_url', 'image_url' => ['url' => $imageInputt]],
                ]],
            ],
            'temperature' => 0.2,
        ]);
        // dd($response);

        $text = "";
        $content = $response->choices[0]->message->content ?? '';
        if (is_array($content)) {
            // Keep only text parts (ignore images/tool parts)
            $text = collect($content)
                ->where('type', 'text')
                ->pluck('text')
                ->implode("\n");
        } else {
            $text = (string) $content;
        }
        return ['summary' => $text];
    }
}
