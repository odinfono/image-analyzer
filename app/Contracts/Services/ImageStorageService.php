<?php
namespace App\Contracts\Services;

interface ImageStorageService
{
    /** Store and return storage path (disk-agnostic). */
    public function storeUploadedFile(\Illuminate\Http\UploadedFile $file): string;

    /** Public or signed URL for inference; can return base64 if private. */
    public function forVisionInput(string $path): string;
}
