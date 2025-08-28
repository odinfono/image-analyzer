<?php

use App\Http\Controllers\ImageAnalysisController;
use Illuminate\Support\Facades\Route;


Route::get('/', function () {
    return inertia('Home');
});
Route::post('/analysis', [ImageAnalysisController::class, 'store'])->name('analysis.store');
Route::get('/analysis/{analysis}', [ImageAnalysisController::class, 'show'])->name('analysis.show');
Route::get('/analysis/{analysis}/stream', [ImageAnalysisController::class, 'stream'])->name('analysis.stream');