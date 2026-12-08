<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ config('app.name', 'ERP PT Anaheim Nimbus Universal') }}</title>
    <link rel="stylesheet" href="{{ asset('karyawan.css') }}?v=1">
    @stack('styles')
</head>
<body class="@yield('body-class')">
    @yield('content')
    @stack('scripts')
</body>
</html>