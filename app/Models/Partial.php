<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Partial extends Model
{
    use HasFactory;

    protected $fillable = [
        'launcher_id',
        'timestamp',
        'difficulty',
        'harvester_id',
    ];

    public function farmer()
    {
        return $this->belongsTo(Farmer::class, 'launcher_id', 'launcher_id');
    }
}
