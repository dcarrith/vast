<!DOCTYPE html>
<html lang="en">

<head>
    <!-- Meta Information -->
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="shortcut icon"
        href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAipJREFUeNrEV8txwjAQtQ2HHCmB3JKbSQOYCoA0gD0pgFBBwpEToQAGKmDglpwgFdg5kZtNB1BBsuusZ4RY2ZZjYGd2jGWh97Q/rUwjpziPT3V4dECboDZoXZoSka5Al5vFNMqzrpkD2IFHn8B1ZAM6BCKbQgQAuAaPWQFgjoinsoipAEcTr0FrRjmyJxLLTAI5wXFXAehBGMPYcDKIIIm5kkAGOJpwAjqHRfYpbkOXvTBBypIwpT+HCvA3Cqi9Rta8EhHOHS1YCy1oWMKHmQIcGQ90wGMfLaZIoEGAoiDGOHmxhFTr5PGZJgncZYszEGC6ogX6nNn/Ay6RGDCfYveYVOFCJuAaumbPiIk1kyUNS2H6SZngyZrMWM+i/JVlXjK4QUVI3pRTpYPlaG6yeyGvm0Jef1ItiArwQBKu8G5bTMEIhKLkU3q65D+HgieE7+MCBHbygMVMOlCK+CnVDOUZ5s00ghCt2T45C+DDD2MBW/O066YFLYGvuXU5C9i6GYaLUzqr+olQtS5aIMwwtW6QfQnv7awNVanolEWgo9nABBb1cNeSmMDyigRWZkqdPrdEkDm3SRYMr7D7odwRXdIK8e7lOuAxh8W5pHtSiOhw8S4A7iX9IErlyC5b/7t+/7Ar4TKiEuyyRuJA5cQ5Wz8gEhgPNyXvfCQPVtgI+SPxAT/vSqiSEbXh70Uvp27GRSMNeJjV2Jp5V6MGpUeuUR0wAemKuwdy8ivAAJcc0R2NFxWtAAAAAElFTkSuQmCC">

    <title>Horizon{{ config('horizon.name') ? ' - ' . config('horizon.name') : '' }}</title>

    <!-- Style sheets-->
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=figtree:300,400,500,600" rel="stylesheet" />
    {{ Laravel\Horizon\Horizon::css() }}
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&display=swap"
        rel="stylesheet" />
    <style>
        /* Vast Pool Matrix Theme Overrides */
        body {
            font-family: 'Space Grotesk', monospace !important;
            background-color: #0D0D0D !important;
            color: #22C55E !important;
        }

        h1,
        h2,
        h3,
        h4,
        h5,
        h6,
        .h1,
        .h2,
        .h3,
        .h4,
        .h5,
        .h6 {
            color: #22C55E !important;
            font-weight: 700 !important;
            letter-spacing: 0.1em;
            text-transform: uppercase;
        }

        .header {
            background-color: rgba(0, 0, 0, 0.8) !important;
            border-bottom: 1px solid #166534 !important;
            backdrop-filter: blur(10px);
        }

        .sidebar {
            background-color: transparent !important;
        }

        .nav-link {
            color: #15803D !important;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            font-size: 0.85rem;
        }

        .nav-link:hover,
        .nav-link.active {
            color: #38FF14 !important;
            background-color: rgba(34, 197, 94, 0.1) !important;
            border-left: 2px solid #38FF14;
        }

        .nav-link svg {
            fill: currentColor !important;
        }

        .card {
            background-color: #000000 !important;
            border: 1px solid #166534 !important;
            border-radius: 4px !important;
            box-shadow: none !important;
        }

        .card-header {
            background-color: #000000 !important;
            border-bottom: 1px solid #166534 !important;
            color: #22C55E !important;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            font-weight: bold;
        }

        .table {
            color: #22C55E !important;
        }

        .table thead th {
            border-bottom: 1px solid #166534 !important;
            color: #15803D !important;
            text-transform: uppercase;
            letter-spacing: 0.1em;
        }

        .table td,
        .table th {
            border-top: 1px solid #166534 !important;
            background-color: transparent !important;
        }

        .text-muted {
            color: #15803D !important;
        }

        .btn-primary {
            background-color: #22C55E !important;
            border-color: #22C55E !important;
            color: #000000 !important;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            font-weight: bold;
            border-radius: 4px;
        }

        .btn-primary:hover {
            background-color: #38FF14 !important;
            box-shadow: 0 0 10px rgba(56, 255, 20, 0.3) !important;
        }

        .btn-link {
            color: #22C55E !important;
        }

        .badge {
            text-transform: uppercase;
            border-radius: 2px !important;
            letter-spacing: 0.05em;
        }

        .badge-danger {
            background-color: transparent !important;
            border: 1px solid #EF4444 !important;
            color: #EF4444 !important;
        }

        .badge-success {
            background-color: transparent !important;
            border: 1px solid #22C55E !important;
            color: #22C55E !important;
        }

        .badge-secondary,
        .badge-warning {
            background-color: transparent !important;
            border: 1px solid #EAB308 !important;
            color: #EAB308 !important;
        }

        svg {
            fill: currentColor !important;
        }

        .fill-primary {
            fill: #38FF14 !important;
        }

        /* Dashboard metric numbers */
        .display-4 {
            color: #38FF14 !important;
            font-weight: bold !important;
        }

        /* Modals / dropdowns if any */
        .modal-content,
        .dropdown-menu {
            background-color: #000000 !important;
            border: 1px solid #166534 !important;
        }

        .dropdown-item {
            color: #22C55E !important;
        }

        .dropdown-item:hover {
            background-color: rgba(34, 197, 94, 0.1) !important;
            color: #38FF14 !important;
        }

        select,
        input {
            background-color: #000000 !important;
            border: 1px solid #166534 !important;
            color: #22C55E !important;
        }

        select:focus,
        input:focus {
            outline: none !important;
            border-color: #22C55E !important;
            box-shadow: 0 0 10px rgba(34, 197, 94, 0.3) !important;
        }

        /* Override Horizon's internal light/dark mode css */
        html {
            background-color: #0D0D0D !important;
        }

        .bg-light {
            background-color: #0D0D0D !important;
        }

        .bg-white {
            background-color: #000000 !important;
        }

        .table-hover tbody tr:hover {
            background-color: rgba(34, 197, 94, 0.05) !important;
        }

        .alert-warning {
            background-color: rgba(234, 179, 8, 0.1) !important;
            border-color: #EAB308 !important;
            color: #EAB308 !important;
            text-transform: uppercase;
            font-weight: bold;
            letter-spacing: 0.05em;
        }
    </style>
    {{ Laravel\Horizon\Horizon::js() }}
</head>

<body>
    <div id="horizon" v-cloak>
        <alert :message="alert.message" :type="alert.type" :auto-close="alert.autoClose"
            :confirmation-proceed="alert.confirmationProceed" :confirmation-cancel="alert.confirmationCancel"
            v-if="alert.type"></alert>

        <!-- Native Blade VAST.FARM Top Nav (Matrix Theme Hardcoded) -->
        <nav class="relative z-50 border-b border-[#38FF14] border-opacity-30 bg-black/50"
            style="backdrop-filter: blur(12px);">
            <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div class="flex h-20 justify-between items-center">
                    <div class="flex items-center gap-8">
                        <a href="/" class="flex items-center gap-3 text-decoration-none">
                            <svg class="w-8 h-8 text-[#38FF14]" xmlns="http://www.w3.org/2000/svg" width="24"
                                height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                                stroke-linecap="round" stroke-linejoin="round">
                                <rect width="18" height="18" x="3" y="3" rx="2" />
                                <path d="M7 7h10" />
                                <path d="M7 12h10" />
                                <path d="M7 17h10" />
                            </svg>
                            <span class="text-2xl font-bold tracking-widest text-[#38FF14] m-0">VAST<span
                                    class="opacity-50">.FARM</span></span>
                        </a>

                        <div class="d-none d-sm-flex gap-4">
                            <a href="/dashboard"
                                class="text-[#38FF14] text-decoration-none hover:text-white transition-colors text-sm font-bold uppercase tracking-widest">Dashboard</a>
                            <a href="/leaderboard"
                                class="text-[#38FF14] text-decoration-none hover:text-white transition-colors text-sm font-bold uppercase tracking-widest">Leaderboard</a>
                            <a href="/testing"
                                class="text-[#38FF14] text-decoration-none hover:text-white transition-colors text-sm font-bold uppercase tracking-widest">Testing</a>
                            @if(auth()->check() && auth()->user()->is_admin)
                                <a href="/admin"
                                    class="text-[#38FF14] text-decoration-none hover:text-white transition-colors text-sm font-bold uppercase tracking-widest flex items-center gap-1.5">
                                    <svg class="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24"
                                        viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                                        stroke-linecap="round" stroke-linejoin="round">
                                        <path
                                            d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
                                    </svg>
                                    Admin
                                </a>
                            @endif
                        </div>
                    </div>

                    <div class="d-none d-sm-flex align-items-center gap-4">
                        <div class="relative ms-3">
                            <button type="button" id="user-dropdown-btn"
                                class="inline-flex items-center rounded-md border border-transparent bg-transparent px-3 py-2 text-sm font-medium leading-4 text-[#15803D] transition duration-150 ease-in-out hover:text-[#38FF14] focus:outline-none">
                                {{ auth()->check() ? auth()->user()->name : 'Guest' }}
                                <svg class="-me-0.5 ms-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"
                                    fill="currentColor">
                                    <path fill-rule="evenodd"
                                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                        clip-rule="evenodd" />
                                </svg>
                            </button>

                            <!-- Dropdown Menu -->
                            <div id="user-dropdown-menu"
                                class="hidden absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-black border border-[#166534] py-1">
                                <a href="/profile"
                                    class="block px-4 py-2 text-sm text-[#22C55E] hover:bg-[#166534] hover:text-[#38FF14] text-decoration-none">Profile</a>
                                @if(auth()->check() && auth()->user()->is_admin)
                                    <a href="/admin"
                                        class="px-4 py-2 text-sm text-[#22C55E] hover:bg-[#166534] hover:text-[#38FF14] text-decoration-none flex items-center gap-2">
                                        <svg class="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24"
                                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                                            stroke-linecap="round" stroke-linejoin="round">
                                            <path
                                                d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
                                        </svg>
                                        Admin Panel
                                    </a>
                                @endif
                                <form method="POST" action="/logout" class="m-0 p-0">
                                    @csrf
                                    <button type="submit"
                                        class="w-full text-left block px-4 py-2 text-sm text-[#22C55E] hover:bg-[#166534] hover:text-[#38FF14] border-0 bg-transparent">Log
                                        Out</button>
                                </form>
                            </div>
                        </div>
                    </div>

                    <!-- Mobile Menu Button -->
                    <div class="-me-2 flex items-center sm:hidden">
                        <button id="mobile-menu-btn"
                            class="inline-flex items-center justify-center rounded-md p-2 text-[#15803D] hover:text-[#38FF14] hover:bg-gray-900 focus:outline-none">
                            <svg class="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                    d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Mobile Menu -->
            <div id="mobile-menu" class="hidden sm:hidden border-t border-gray-800 bg-black/90">
                <div class="space-y-1 pb-3 pt-2">
                    <a href="/dashboard"
                        class="block w-full ps-3 pe-4 py-2 border-l-4 border-transparent text-left text-base font-medium text-white hover:bg-white/10 hover:border-[#38FF14]">Dashboard</a>
                    <a href="/leaderboard"
                        class="block w-full ps-3 pe-4 py-2 border-l-4 border-transparent text-left text-base font-medium text-white hover:bg-white/10 hover:border-[#38FF14]">Leaderboard</a>
                    <a href="/testing"
                        class="block w-full ps-3 pe-4 py-2 border-l-4 border-transparent text-left text-base font-medium text-white hover:bg-white/10 hover:border-[#38FF14]">Testing</a>
                    @if(auth()->check() && auth()->user()->is_admin)
                        <a href="/admin"
                            class="flex items-center gap-2 w-full ps-3 pe-4 py-2 border-l-4 border-transparent text-left text-base font-medium text-white hover:bg-white/10 hover:border-[#38FF14]">
                            <svg class="w-4 h-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24"
                                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                                stroke-linecap="round" stroke-linejoin="round">
                                <path
                                    d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
                            </svg>
                            Admin
                        </a>
                    @endif
                </div>
                <div class="border-t border-gray-800 pb-1 pt-4">
                    <div class="px-4">
                        <div class="text-base font-medium text-[#38FF14]">
                            {{ auth()->check() ? auth()->user()->name : 'Guest' }}</div>
                        <div class="text-sm font-medium text-gray-500">
                            {{ auth()->check() ? auth()->user()->email : '' }}</div>
                    </div>
                    <div class="mt-3 space-y-1">
                        <a href="/profile"
                            class="block w-full ps-3 pe-4 py-2 text-left text-base font-medium text-gray-400 hover:text-white hover:bg-white/5">Profile</a>
                        <form method="POST" action="/logout" class="m-0 p-0">
                            @csrf
                            <button type="submit"
                                class="block w-full ps-3 pe-4 py-2 text-left text-base font-medium text-gray-400 hover:text-white hover:bg-white/5 border-0 bg-transparent">Log
                                Out</button>
                        </form>
                    </div>
                </div>
            </div>
        </nav>

        <!-- Admin Sub Navbar -->
        <nav class="border-b border-gray-800 bg-black/90 sticky top-0 z-40" style="backdrop-filter: blur(10px);">
            <div class="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <svg class="w-6 h-6 text-[#38FF14]" xmlns="http://www.w3.org/2000/svg" width="24" height="24"
                        viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                        stroke-linejoin="round">
                        <polyline points="4 17 10 11 4 5" />
                        <line x1="12" x2="20" y1="19" y2="19" />
                    </svg>
                    <span class="text-lg font-bold text-[#38FF14] tracking-wider m-0">
                        VAST<span class="opacity-50">ADMIN</span>
                        <span class="text-xs ml-2 text-[#15803D] uppercase">[ horizon ]</span>
                    </span>
                </div>
                <div class="flex items-center gap-4 text-xs font-mono">
                    <a href="/admin"
                        class="text-[#15803D] hover:text-[#38FF14] transition-colors text-decoration-none">DASHBOARD</a>
                    <a href="/admin/settings"
                        class="text-[#15803D] hover:text-[#38FF14] transition-colors text-decoration-none">SETTINGS</a>
                    <a href="/admin/wallet"
                        class="text-[#15803D] hover:text-[#38FF14] transition-colors text-decoration-none">WALLET</a>
                    <a href="/admin/payouts"
                        class="text-[#15803D] hover:text-[#38FF14] transition-colors text-decoration-none">PAYOUTS</a>
                    <a href="/admin/cost-report"
                        class="text-[#15803D] hover:text-[#38FF14] transition-colors text-decoration-none">COSTS</a>
                    <a href="/horizon"
                        class="text-[#38FF14] border-b border-[#166534] pb-0.5 text-decoration-none flex items-center gap-1">
                        HORIZON <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                            stroke-linejoin="round">
                            <path
                                d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.48 12H2" />
                        </svg>
                    </a>
                    <a href="/dashboard"
                        class="text-[#15803D] hover:text-[#38FF14] transition-colors text-decoration-none">&larr;
                        POOL</a>
                </div>
            </div>
        </nav>

        <!-- Dropdown & Mobile Menu Script -->
        <script>
            document.addEventListener('DOMContentLoaded', () => {
                const btn = document.getElementById('user-dropdown-btn');
                const menu = document.getElementById('user-dropdown-menu');
                btn?.addEventListener('click', () => {
                    menu.classList.toggle('hidden');
                });

                document.addEventListener('click', (e) => {
                    if (btn && menu && !btn.contains(e.target) && !menu.contains(e.target)) {
                        menu.classList.add('hidden');
                    }
                });

                const mobileBtn = document.getElementById('mobile-menu-btn');
                const mobileMenu = document.getElementById('mobile-menu');
                mobileBtn?.addEventListener('click', () => {
                    mobileMenu.classList.toggle('hidden');
                });
            });
        </script>

        <!-- Horizon Main Content Container -->
        <div class="container mb-5 mt-4">

            <div class="row pt-4">
                <!-- Sidebar -->
                <div class="col-2 sidebar">
                    <ul class="nav flex-column">
                        <li class="nav-item">
                            <router-link active-class="active" to="/dashboard"
                                class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd"
                                        d="M4.25 2A2.25 2.25 0 002 4.25v2.5A2.25 2.25 0 004.25 9h2.5A2.25 2.25 0 009 6.75v-2.5A2.25 2.25 0 006.75 2h-2.5zm0 9A2.25 2.25 0 002 13.25v2.5A2.25 2.25 0 004.25 18h2.5A2.25 2.25 0 009 15.75v-2.5A2.25 2.25 0 006.75 11h-2.5zm9-9A2.25 2.25 0 0011 4.25v2.5A2.25 2.25 0 0013.25 9h2.5A2.25 2.25 0 0018 6.75v-2.5A2.25 2.25 0 0015.75 2h-2.5zm0 9A2.25 2.25 0 0011 13.25v2.5A2.25 2.25 0 0013.25 18h2.5A2.25 2.25 0 0018 15.75v-2.5A2.25 2.25 0 0015.75 11h-2.5z"
                                        clip-rule="evenodd" />
                                </svg>
                                <span>Dashboard</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/monitoring"
                                class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd"
                                        d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                                        clip-rule="evenodd" />
                                </svg>
                                <span>Monitoring</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/metrics" class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path
                                        d="M15.5 2A1.5 1.5 0 0014 3.5v13a1.5 1.5 0 001.5 1.5h1a1.5 1.5 0 001.5-1.5v-13A1.5 1.5 0 0016.5 2h-1zM9.5 6A1.5 1.5 0 008 7.5v9A1.5 1.5 0 009.5 18h1a1.5 1.5 0 001.5-1.5v-9A1.5 1.5 0 0010.5 6h-1zM3.5 10A1.5 1.5 0 002 11.5v5A1.5 1.5 0 003.5 18h1A1.5 1.5 0 006 16.5v-5A1.5 1.5 0 004.5 10h-1z" />
                                </svg>
                                <span>Metrics</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/batches" class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd"
                                        d="M2 3.75A.75.75 0 012.75 3h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 3.75zm0 4.167a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75zm0 4.166a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75zm0 4.167a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75z"
                                        clip-rule="evenodd" />
                                </svg>
                                <span>Batches</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/jobs/pending"
                                class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd"
                                        d="M2 10a8 8 0 1116 0 8 8 0 01-16 0zm5-2.25A.75.75 0 017.75 7h.5a.75.75 0 01.75.75v4.5a.75.75 0 01-.75.75h-.5a.75.75 0 01-.75-.75v-4.5zm4 0a.75.75 0 01.75-.75h.5a.75.75 0 01.75.75v4.5a.75.75 0 01-.75.75h-.5a.75.75 0 01-.75-.75v-4.5z"
                                        clip-rule="evenodd" />
                                </svg>
                                <span>Pending Jobs</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/jobs/completed"
                                class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd"
                                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                                        clip-rule="evenodd" />
                                </svg>
                                <span>Completed Jobs</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/jobs/silenced"
                                class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path
                                        d="M4 8c0-.26.017-.517.049-.77l7.722 7.723a33.56 33.56 0 01-3.722-.01 2 2 0 003.862.15l1.134 1.134a3.5 3.5 0 01-6.53-1.409 32.91 32.91 0 01-3.257-.508.75.75 0 01-.515-1.076A11.448 11.448 0 004 8zM17.266 13.9a.756.756 0 01-.068.116L6.389 3.207A6 6 0 0116 8c.001 1.887.455 3.665 1.258 5.234a.75.75 0 01.01.666zM3.28 2.22a.75.75 0 00-1.06 1.06l14.5 14.5a.75.75 0 101.06-1.06L3.28 2.22z" />
                                </svg>
                                <span>Silenced Jobs</span>
                            </router-link>
                        </li>
                        <li class="nav-item">
                            <router-link active-class="active" to="/failed" class="nav-link d-flex align-items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                                    <path fill-rule="evenodd"
                                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                                        clip-rule="evenodd" />
                                </svg>
                                <span>Failed Jobs</span>
                            </router-link>
                        </li>
                    </ul>
                </div>

                <div class="col-10">
                    @if ($isDownForMaintenance)
                        <div class="alert alert-warning">
                            This application is in "maintenance mode". Queued jobs may not be processed unless your worker
                            is using the "force" flag.
                        </div>
                    @endif

                    <router-view></router-view>
                </div>
            </div>
        </div>
    </div>
</body>

</html>