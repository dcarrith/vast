<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\PoolController;

Route::get('/pool_info', [PoolController::class, 'poolInfo']);
Route::get('/farmer', [PoolController::class, 'getFarmer']);
Route::post('/farmer', [PoolController::class, 'postFarmer']);
Route::put('/farmer', [PoolController::class, 'putFarmer']); // Need to implement
Route::post('/partial', [PoolController::class, 'postPartial']);
Route::get('/login', [PoolController::class, 'login']);

// Chia 3.0 / PoS2 (pool2) pool API — forwarded to the v2 engine in parallel
// with the v1 routes above until the 3.0 fork cutover.
Route::get('/v2/pool_info', [PoolController::class, 'poolInfoV2']);
Route::get('/v2/auth', [PoolController::class, 'authV2']);
Route::get('/v2/farmer', [PoolController::class, 'getFarmerV2']);
Route::post('/v2/farmer', [PoolController::class, 'postFarmerV2']);
Route::put('/v2/farmer', [PoolController::class, 'putFarmerV2']);
Route::post('/v2/partial', [PoolController::class, 'postPartialV2']);
