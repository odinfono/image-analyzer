<?php
namespace App\Services;

use App\Contracts\Services\ImageStorageService;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;

class ImageStorageLocalService implements ImageStorageService
{
    public function storeUploadedFile(UploadedFile $file): string
    {
        return $file->store('uploads', 'public'); // storage/app/public/uploads
    }

    public function forVisionInput(string $path): string
    {
        // Public URL (symlink via `php artisan storage:link`)
        return Storage::disk('public')->url($path);
    }
}
