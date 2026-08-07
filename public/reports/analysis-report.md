# Static Analysis Report

**Generated**: 2026-03-20 20:52:51
**Engine**: Larastan (PHPStan)
**Level**: 8

## Summary

| Metric | Value |
|--------|-------|
| Total Errors | 10 |
| Files with Errors | 4 |
| Internal Errors | 0 |

## Errors by File

### `app/Console/Commands/RecordPoolStats.php` (4 errors)

| Line | Message |
|------|----------|
| 30 | Method App\Console\Commands\RecordPoolStats::handle() has no return type specified. |
| 95 | Method App\Console\Commands\RecordPoolStats::calculateEtw() has no return type specified. |
| 95 | Method App\Console\Commands\RecordPoolStats::calculateEtw() has parameter $netspace with no type specified. |
| 95 | Method App\Console\Commands\RecordPoolStats::calculateEtw() has parameter $poolspace with no type specified. |

### `app/Http/Controllers/PoolController.php` (3 errors)

| Line | Message |
|------|----------|
| 58 | Cannot call method format() on Carbon\Carbon\|null. |
| 77 | Relation 'farmer' is not found in App\Models\Block model. |
| 84 | Access to an undefined property App\Models\Block::$farmer. |

### `app/Http/Requests/Auth/LoginRequest.php` (2 errors)

| Line | Message |
|------|----------|
| 27 | Method App\Http\Requests\Auth\LoginRequest::rules() return type has no value type specified in iterable type array. |
| 53 | Cannot access property $is_admin on App\Models\Farmer\|null. |

### `app/Models/Block.php` (1 errors)

| Line | Message |
|------|----------|
| 28 | Method App\Models\Block::farmer() has no return type specified. |

