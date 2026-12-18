<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'ga')->name('home');
// Halaman aplikasi GA (SPA). Navigasi antar halaman ditangani React lewat History API,
// route ini hanya memastikan refresh / buka langsung URL tidak 404.
Route::view('/{page}', 'ga')
    ->where('page', 'sign-in|sign-up|meeting-rooms|meeting-rooms/(rooms|bookings|settings)|qr/[A-Za-z0-9_-]+|vehicles|stationery|goods|master/(departments|users)|reports|system-settings');
Route::redirect('/ga', '/')->name('ga');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';
