<?php
namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class AnalysisResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id'      => $this->id,
            'status'  => $this->status,
            'result'  => $this->result,
            'error'   => $this->error,
            'created' => $this->created_at,
        ];
    }
}
