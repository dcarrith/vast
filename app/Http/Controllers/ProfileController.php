<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use App\Models\Payout;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use App\Services\CsvExportService;

class ProfileController extends Controller
{
    /**
     * Display the user's profile form.
     */
    public function edit(Request $request): Response
    {
        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();

        // Get months that have payouts for this farmer (compatible with MySQL and SQLite)
        $driver = \DB::connection()->getDriverName();

        if ($driver === 'sqlite') {
            $yearExpr = "CAST(strftime('%Y', created_at) AS INTEGER)";
            $monthExpr = "CAST(strftime('%m', created_at) AS INTEGER)";
        } else {
            $yearExpr = 'YEAR(created_at)';
            $monthExpr = 'MONTH(created_at)';
        }

        $payoutMonths = Payout::where('launcher_id', $farmer->launcher_id)
            ->selectRaw("{$yearExpr} as year, {$monthExpr} as month, COUNT(*) as count, SUM(amount) as total_amount")
            ->groupByRaw("{$yearExpr}, {$monthExpr}")
            ->orderByRaw("{$yearExpr} DESC, {$monthExpr} DESC")
            ->get()
            ->map(function ($row) {
                return [
                    'year' => (int) $row->year, // @phpstan-ignore property.notFound
                    'month' => (int) $row->month, // @phpstan-ignore property.notFound
                    'label' => date('F Y', (int) mktime(0, 0, 0, (int) $row->month, 1, (int) $row->year)), // @phpstan-ignore property.notFound, property.notFound
                    'count' => (int) $row->count, // @phpstan-ignore property.notFound
                    'total_xch' => number_format((float) $row->total_amount / 1_000_000_000_000, 6), // @phpstan-ignore property.notFound
                ];
            });

        return Inertia::render('Profile/Edit', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => session('status'),
            'payoutMonths' => $payoutMonths,
            'sessionLifetime' => $farmer->session_lifetime ?? (int) config('session.lifetime'),
            'profilePictureUrl' => $farmer->profile_picture_url,
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();
        $farmer->fill($request->validated());

        if ($farmer->isDirty('email')) {
            $farmer->email_verified_at = null;
        }

        $farmer->save();

        return Redirect::route('profile.edit');
    }

    /**
     * Update the farmer's theme preference.
     */
    public function updateTheme(Request $request): \Illuminate\Http\JsonResponse
    {
        $validated = $request->validate([
            'theme' => ['required', 'string', 'in:matrix,plasma,void'],
        ]);

        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();
        $farmer->update(['theme' => $validated['theme']]);

        return response()->json(['theme' => $validated['theme']]);
    }

    /**
     * Update the user's pool settings.
     */
    public function updatePoolSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'difficulty' => ['required', 'integer', 'min:1'],
            'payout_frequency' => ['required', 'string', 'in:INSTANT,DAILY,WEEKLY'],
            'min_payout' => ['required', 'numeric', 'min:0'],
        ]);

        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();
        $farmer->update($validated);

        return Redirect::route('profile.edit');
    }

    /**
     * Update the farmer's session lifetime preference.
     */
    public function updateSessionLifetime(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'session_lifetime' => ['required', 'integer', 'in:120,480,1440,10080,43200'],
        ]);

        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();
        $farmer->update($validated);

        // Apply immediately to the current session
        config(['session.lifetime' => (int) $validated['session_lifetime']]);

        return Redirect::route('profile.edit');
    }

    /**
     * Upload a profile picture.
     */
    public function uploadProfilePicture(Request $request): RedirectResponse
    {
        $request->validate([
            'profile_picture' => ['required', 'image', 'max:10240', 'mimes:jpg,jpeg,png,gif,webp'],
        ]);

        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();

        // Delete old uploaded picture if it exists
        if ($farmer->profile_picture && Storage::disk('public')->exists($farmer->profile_picture)) {
            Storage::disk('public')->delete($farmer->profile_picture);
        }

        // Store the new picture
        $path = $request->file('profile_picture')->store('profile-pictures', 'public');

        // Update farmer - clear NFT PFP when uploading
        $farmer->update([
            'profile_picture' => $path,
            'nft_pfp_id' => null,
            'nft_pfp_url' => null,
        ]);

        return Redirect::route('profile.edit')->with('status', 'profile-picture-updated');
    }

    /**
     * Set an NFT image as profile picture.
     */
    public function setNftPfp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nft_id' => ['required', 'string'],
            'nft_image_url' => ['required', 'url'],
        ]);

        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();

        // Delete old uploaded picture if it exists
        if ($farmer->profile_picture && Storage::disk('public')->exists($farmer->profile_picture)) {
            Storage::disk('public')->delete($farmer->profile_picture);
        }

        // Update farmer - clear upload when setting NFT
        $farmer->update([
            'profile_picture' => null,
            'nft_pfp_id' => $validated['nft_id'],
            'nft_pfp_url' => $validated['nft_image_url'],
        ]);

        return Redirect::route('profile.edit')->with('status', 'nft-pfp-updated');
    }

    /**
     * Download payouts CSV for a specific month.
     */
    public function downloadPayoutsCsv(Request $request, int $year, int $month, CsvExportService $csvExportService): StreamedResponse
    {
        /** @var \App\Models\Farmer $farmer */
        $farmer = $request->user();

        $payouts = Payout::where('launcher_id', $farmer->launcher_id)
            ->whereYear('created_at', $year)
            ->whereMonth('created_at', $month)
            ->orderBy('created_at')
            ->get();

        $monthName = date('F', (int) mktime(0, 0, 0, $month, 1, $year));
        $filename = "vast_farm_payouts_{$year}_{$monthName}.csv";

        return response()->streamDownload(function () use ($payouts, $csvExportService) {
            $handle = $csvExportService->openStream();
            if ($handle === false) {
                return;
            }

            // CSV Header
            fputcsv($handle, ['Date', 'Amount (XCH)', 'Amount (Mojos)', 'Transaction ID', 'Status']);

            foreach ($payouts as $payout) {
                fputcsv($handle, [
                    $payout->created_at ? $payout->created_at->format('Y-m-d H:i:s') : 'N/A',
                    number_format($payout->amount / 1_000_000_000_000, 12, '.', ''),
                    $payout->amount,
                    $payout->transaction_id ?? 'N/A',
                    $payout->status ?? 'confirmed',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        /** @var \App\Models\Farmer $user */
        $user = $request->user();

        // Delete profile picture if it exists
        if ($user->profile_picture && Storage::disk('public')->exists($user->profile_picture)) {
            Storage::disk('public')->delete($user->profile_picture);
        }

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
