<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Analysis extends Model
{
    //
    use HasFactory;

    protected $fillable = [
        'status', 'image_path','original_filename', 'disk', 'path', 'prompt', 'result', 'error'
    ];
}
