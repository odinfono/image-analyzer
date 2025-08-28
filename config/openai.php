<?php

return [
    'api_key' => env('OPENAI_API_KEY'),
    'organization' => env('OPENAI_ORG'),
    'project' => env('OPENAI_PROJECT'),
    'model' => env('OPENAI_MODEL', 'gpt-4o-mini'),
];
