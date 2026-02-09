<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\PoolController;

Route::get('/pool_info', [PoolController::class, 'poolInfo']);
Route::get('/farmer', [PoolController::class, 'getFarmer']);
Route::post('/farmer', [PoolController::class, 'postFarmer']);
Route::put('/farmer', [PoolController::class, 'putFarmer']); // Need to implement
Route::post('/partial', [PoolController::class, 'postPartial']);
Route::get('/login', [PoolController::class, 'login']);
