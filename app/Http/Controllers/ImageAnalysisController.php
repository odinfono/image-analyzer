<?php

namespace App\Http\Controllers;

use App\Contracts\Repositories\AnalysisRepository;
use App\Contracts\Services\AnalysisService;
use App\Http\Requests\StoreAnalysisRequest;
use App\Http\Resources\AnalysisResource;
use App\Models\Analysis;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ImageAnalysisController extends Controller
{
    public function __construct(
        private AnalysisService $service,
        private AnalysisRepository $repo
    ) {}

    public function store(StoreAnalysisRequest $request)
    {
        $analysis = $this->service->queueAnalysis(
            image: $request->file('image')
        );

        // return (new AnalysisResource($analysis))
        //     ->response()
        //     ->setStatusCode(202);

         return (new AnalysisResource($analysis))
            ->additional([
                'links' => [
                    'self'   => route('analysis.show', $analysis),
                    'stream' => route('analysis.stream', $analysis),
                ],
            ])
            ->response()
            ->setStatusCode(202);
    }

    public function show(Analysis $analysis)
    {
        return new AnalysisResource($analysis);
    }
    public function stream(Analysis $analysis)
    {
        // authorize here if you use policies:
        // $this->authorize('view', $analysis);

        $response = new StreamedResponse(function () use ($analysis) {
            ignore_user_abort(true);
            @set_time_limit(0);

            $lastJson = null;

            // Simple loop that re-checks the row and emits when it changes
            while (true) {
                $analysis->refresh();

                $payload = [
                    'status' => $analysis->status,
                    'result' => $analysis->result,
                    'error'  => $analysis->error,
                ];
                $json = json_encode($payload);

                if ($json !== $lastJson) {
                    echo "event: update\n";
                    echo "data: {$json}\n\n";
                    @ob_flush(); @flush();
                    $lastJson = $json;
                }

                if (in_array($analysis->status, ['done', 'failed'], true)) {
                    break; // close stream
                }

                // Keep-alive ping every ~15s so proxies don’t drop the connection
                static $i = 0;
                if ((++$i % 30) === 0) { echo ": keep-alive\n\n"; @ob_flush(); @flush(); }

                usleep(500_000); // 0.5s tick
            }
        });

        $response->headers->set('Content-Type', 'text/event-stream');
        $response->headers->set('Cache-Control', 'no-cache');
        $response->headers->set('X-Accel-Buffering', 'no'); // for nginx; harmless elsewhere

        return $response;
    }
}
