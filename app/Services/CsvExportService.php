<?php

namespace App\Services;

class CsvExportService
{
    /**
     * Open a stream for writing the CSV.
     * Wrapped in a service to allow mocking the `fopen` failure in tests.
     *
     * @return resource|false
     */
    public function openStream()
    {
        return fopen('php://output', 'w');
    }
}
