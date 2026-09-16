"""
vast.farm pool overlays for the Chia-Network/pool2-reference engine (chia_pool).

chia_pool stays a pristine pinned submodule; this package subclasses its
Service and owns the secure-the-bag XCH payout path:

- ``bag.py``     pure coin-tree construction (no I/O) — build, lookup, coin math
- ``payouts.py`` on-chain payout path — secure the bag, idempotent unwind
- ``service.py`` BagService(Service) — drops into chia_pool's service loop
- ``entrypoint.py``  ``python -m vast_pool.entrypoint`` (mirrors chia_pool.reference.start_async)
"""
