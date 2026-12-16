<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'ga')->name('home');
Route::redirect('/ga', '/')->name('ga');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';
