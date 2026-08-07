<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PoolSetting extends Model
{
    /** @use HasFactory<\Database\Factories\PoolSettingFactory> */
    use HasFactory;

    protected $fillable = ['key', 'value', 'type', 'group', 'label'];

    /**
     * Get the typed value.
     */
    public function getTypedValueAttribute(): mixed
    {
        return match ($this->type) {
            'integer' => (int) $this->value,
            'decimal' => (float) $this->value,
            'boolean' => filter_var($this->value, FILTER_VALIDATE_BOOLEAN),
            'json' => json_decode((string) $this->value, true),
            default => $this->value,
        };
    }
}
