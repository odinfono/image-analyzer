<?php
namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreAnalysisRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'image' => ['required','image','max:8192'], // KB
        ];
    }
}
