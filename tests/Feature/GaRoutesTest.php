<?php

it('serves the GA app on its clean URLs', function (string $path) {
    $this->get($path)->assertOk();
})->with([
    '/',
    '/sign-in',
    '/sign-up',
    '/meeting-rooms',
    '/meeting-rooms/rooms',
    '/meeting-rooms/bookings',
    '/meeting-rooms/settings',
    '/qr/k7m2p9x4q1',
    '/vehicles',
    '/stationery',
    '/goods',
    '/master/departments',
    '/master/users',
    '/reports',
    '/system-settings',
]);

it('keeps unknown URLs as 404', function () {
    $this->get('/tidak-ada')->assertNotFound();
});
