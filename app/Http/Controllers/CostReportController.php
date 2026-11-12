<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CostReportController extends Controller
{
    /**
     * Display the AWS infrastructure cost report.
     */
    public function show(): Response
    {
        $architectures = [];

        $files = [
            'Current EKS' => 'reports/cost-report.json',
            'Nomad Minimal' => 'reports/cost-report-nomad-minimal.json',
            'Nomad Standard' => 'reports/cost-report-nomad-standard.json',
            'Nomad High Availability' => 'reports/cost-report-nomad-ha.json',
        ];

        foreach ($files as $name => $filename) {
            $jsonPath = public_path($filename);
            if (file_exists($jsonPath)) {
                try {
                    $content = file_get_contents($jsonPath);
                    if ($content !== false) {
                        $decoded = json_decode($content, true);
                        if (is_array($decoded)) {
                            // Automatically add the name if not present
                            $decoded['name'] = $decoded['name'] ?? $name;
                            $architectures[] = $decoded;
                        }
                    }
                } catch (\Exception $e) {
                    // Silently fail for individual files
                }
            }
        }

        // Fallback if empty
        if (empty($architectures)) {
            $architectures[] = [
                'name' => 'Default',
                'generated_at' => null,
                'total_monthly_estimate' => 0,
                'total_annual_estimate' => 0,
                'services' => [],
                'categories' => [],
                'optimizations' => [],
                'scaling_scenarios' => [],
                'configuration' => [],
            ];
        }

        return Inertia::render('Admin/CostReport', [
            'architectures' => $architectures,
            'costData' => $architectures[0],
        ]);
    }
}
