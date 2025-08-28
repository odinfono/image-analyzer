<?php

namespace App\Providers;

use App\Contracts\Repositories\AnalysisRepository;
use App\Contracts\Services\AnalysisService;
use App\Contracts\Services\ImageStorageService;
use App\Contracts\Services\VisionModelService;
use App\Repositories\EloquentAnalysisRepository;
use App\Services\AnalysisServiceImpl;
use App\Services\ImageStorageLocalService;
use App\Services\VisionModelOpenAIService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
        $this->app->bind(AnalysisRepository::class, EloquentAnalysisRepository::class);
        $this->app->bind(ImageStorageService::class, ImageStorageLocalService::class);
        $this->app->bind(VisionModelService::class, VisionModelOpenAIService::class);
        $this->app->bind(AnalysisService::class, AnalysisServiceImpl::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
        Model::shouldBeStrict(! app()->isProduction());
        DB::prohibitDestructiveCommands(app()->isProduction());
    }
}
