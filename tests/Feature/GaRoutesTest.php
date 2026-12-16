<?php

it('serves the GA app on its clean URLs', function (string $path) {
    $this->get($path)->assertOk();
})->with(['/', '/ruang-rapat', '/ruang-rapat/kelola', '/master/ruangan', '/master/divisi', '/laporan']);

it('keeps unknown URLs as 404', function () {
    $this->get('/tidak-ada')->assertNotFound();
});
