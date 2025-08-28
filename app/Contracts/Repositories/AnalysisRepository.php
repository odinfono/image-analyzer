<?php

namespace App\Contracts\Repositories;

use App\Models\Analysis;

interface AnalysisRepository
{
    public function create(array $data): Analysis;
    public function find(int $id): ?Analysis;
    public function update(Analysis $analysis, array $data): Analysis;
}
