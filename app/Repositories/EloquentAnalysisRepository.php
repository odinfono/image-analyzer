<?php

namespace App\Repositories;

use App\Contracts\Repositories\AnalysisRepository;
use App\Models\Analysis;

class EloquentAnalysisRepository implements AnalysisRepository
{
    public function create(array $data): Analysis
    {
        return Analysis::create($data);
    }

    public function find(int $id): ?Analysis
    {
        return Analysis::find($id);
    }

    public function update(Analysis $analysis, array $data): Analysis
    {
        $analysis->fill($data)->save();
        return $analysis;
    }
}
