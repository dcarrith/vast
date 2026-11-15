"""
BagService — the secure-the-bag overlay on the chia_pool v2 engine.

Subclasses :class:`chia_pool.service.service.Service` and swaps the payout
mechanism: instead of paying farmers with a chunked ``send_transaction``
(capped by ``max_additions_per_transaction``), it secures the same payouts in a
permissionless on-chain coin tree (see :mod:`vast_pool.bag` / :mod:`vast_pool.payouts`).

Two responsibilities, driven by the pooling-task group:

- ``submit_payments`` (overridden) — the existing point→payout computation,
  then escrow the payouts as a new bag rather than sending them directly.
- ``bag_maintenance`` — promote pending bags (root confirmed) and advance the
  unwind of secured bags one node level per call (resumable; a crash simply
  re-derives on the next call).

The fee policy for now: the pool wallet funds the root (``send_transaction``
fee=0, as the stock service does) and the unwind spends carry no fee — the
pool absorbs the unwind fees, decoupled from the farmers. A recipient-paid
priority fee (the CAT-tool's per-node ``AssertAnnouncement``-linked fee tx)
is the next step; the coin tree already emits the anchor
``CREATE_COIN_ANNOUNCEMENT(b"$")`` each unwind tx can assert against.

``BAG_ENABLED=false`` (env) reverts ``submit_payments`` to the stock behaviour
for a safe A/B during the cutover window.
"""

from __future__ import annotations

import logging
import os
import pathlib
from typing import cast

from chia_pool.api.node_rpc import NodeRPC
from chia_pool.api.store import Store
from chia_pool.api.wallet_rpc import Payment, Wallet
from chia_pool.service.service import Service, convert_payout_instructions

from chia_rs.sized_ints import uint64

from vast_pool import payouts
from vast_pool.bag import Target

logger = logging.getLogger(__name__)


def _bag_enabled() -> bool:
    return os.environ.get("POOL_V2_BAG_ENABLED", "true").lower() not in ("0", "false", "no")


class BagService(Service):
    """The v2 pool service with payouts escrowed in secure-the-bag coin trees."""

    def __init__(self) -> None:  # Service.create() constructs via cls()
        super().__init__()
        self.bag_store: payouts.BagStore | None = None
        self.bag_leaf_width: int = 2
        self.bag_max_bundles: int = 256
        self.bag_unwind_fee: uint64 = uint64(0)
        self._reward_hash_to_launcher_id = {}

    @classmethod
    async def start(
        cls, *, store: Store, full_node: NodeRPC, wallet: Wallet, root_path: pathlib.Path
    ) -> "BagService":
        """Create a BagService (delegating config load to Service.create) with the
        bag store + parameters attached. Used by the entrypoint in place of
        ``Service.create``."""
        service = cast("BagService", cls.create(store=store, full_node=full_node, wallet=wallet, root_path=root_path))
        db_path = pathlib.Path(os.environ.get("POOL_V2_BAG_DB_PATH", "/var/pool-v2/bags.sqlite"))
        service.bag_store = payouts.BagStore(db_path)
        service.bag_leaf_width = int(os.environ.get("POOL_V2_BAG_LEAF_WIDTH", "2"))
        service.bag_max_bundles = int(os.environ.get("POOL_V2_BAG_MAX_BUNDLES", "256"))
        service.bag_unwind_fee = uint64(int(os.environ.get("POOL_V2_BAG_UNWIND_FEE", "0")))
        return service

    async def bag_maintenance(self) -> None:
        """One maintenance pass: promote pending bags, advance the unwind of
        secured bags, mark fully-unwound bags. Run by the pooling-task group.

        Per-bag errors are isolated so one bad bag (a transient wallet-RPC
        blip) cannot stall the others or crash the loop; the next tick retries.
        """
        if self.bag_store is None:
            return
        now = self.current_time
        try:
            await payouts.promote_pending_bags(node_rpc=self.full_node, wallet=self.wallet, bag_store=self.bag_store, now=now)
        except Exception:
            logger.exception("bag promotion pass failed")
        for bag in await self.bag_store.get_by_status("secured"):
            try:
                if await payouts.is_bag_unwound(node_rpc=self.full_node, bag=bag):
                    await self.bag_store.set_status(bag.bag_id, "unwound")
                    logger.info("bag %s fully unwound", bag.bag_id)
                    continue
                await payouts.unwind_bag_tick(
                    node_rpc=self.full_node, wallet=self.wallet, bag=bag, fee=self.bag_unwind_fee
                )
            except Exception:
                logger.exception("bag %s unwind tick failed; retrying next tick", bag.bag_id)

    async def submit_payments(self) -> None:
        """Payout farmers from the pool wallet.

        Identical point→payout computation to the stock service; the payouts
        are then escrowed in a secure-the-bag coin tree (default) instead of
        sent with a chunked ``send_transaction``. ``POOL_V2_BAG_ENABLED=false``
        selects the stock behaviour.
        """
        timestamp = self.current_time
        user_difficulty_points: dict[bytes32, int] = {}
        user_payout_instructions: dict[bytes32, str] = {}
        last_payout = await self.store.get_latest_payout()
        for launcher_id in (await self.store.get_launcher_ids())["launcher_ids"]:
            since = 0 if last_payout is None else last_payout["timestamp"]
            unpaid_partials = (
                await self.store.get_partials(launcher_id=launcher_id, since=uint64(since), before=timestamp, confirmed=True)
            )["partials"]
            if len(unpaid_partials) > 0:
                user_difficulty_points[launcher_id] = sum(partial.difficulty for partial in unpaid_partials)
                user_payout_instructions[launcher_id] = (await self.store.get_farmer(launcher_id=launcher_id))["payout_instructions"]

        BASIS = 10000
        reward_claims = await self.store.get_unpaid_reward_claims()
        reward_total = int(sum(claim["amount"] for claim in reward_claims["claims"]) * (1 - self.config["fee_basis_points"] / BASIS))
        if reward_total == 0 or user_difficulty_points == {}:
            return

        # Largest-remainder allocation of reward_total across difficulty points.
        total_points = sum(user_difficulty_points.values())
        raw = {user: reward_total * points / total_points for user, points in user_difficulty_points.items()}
        payouts_map = {u: int(v) for u, v in raw.items()}
        remainder = reward_total - sum(payouts_map.values())
        for user, _ in sorted(raw.items(), key=lambda item: item[1] - int(item[1]), reverse=True)[:remainder]:
            payouts_map[user] += 1

        claims_ts = [claim["timestamp"] for claim in reward_claims["claims"]]

        if _bag_enabled() and self.bag_store is not None:
            targets = [
                Target(puzzle_hash=convert_payout_instructions(user_payout_instructions[user]), amount=uint64(amount))
                for user, amount in payouts_map.items()
            ]
            root_ph, root_amount, tx_id = await payouts.secure_bag(wallet=self.wallet, targets=targets, leaf_width=self.bag_leaf_width)
            bstate = getattr(self, "blockchain_state", None) or {}
            peak_obj = bstate.get("peak") if isinstance(bstate, dict) else None
            created_height = int(getattr(peak_obj, "height", 0) or 0)
            bag_id = await self.bag_store.add_pending(
                root_ph=root_ph,
                root_amount=root_amount,
                leaf_width=self.bag_leaf_width,
                targets=targets,
                tx_id=tx_id,
                created_at=timestamp,
                created_height=created_height,
            )
            logger.info("escrowed %d payouts (%s mojos) in bag %s root=%s", len(targets), root_amount, bag_id, root_ph.hex())
            await self.store.add_payout(timestamp=timestamp)
            if claims_ts:
                await self.store.set_claims_statuses(timestamps=claims_ts)
            return

        # Stock behaviour: chunked wallet send (the path bags replace).
        for i in range(0, len(payouts_map), self.config["max_additions_per_transaction"]):
            users = list(payouts_map.keys())[i : min(i + self.config["max_additions_per_transaction"], len(payouts_map))]
            payments = []
            for user in users:
                puzzle_hash = convert_payout_instructions(user_payout_instructions[user])
                payments.append(Payment(puzzle_hash=puzzle_hash, amount=uint64(payouts_map[user]), memos=[puzzle_hash.hex()]))
            if payments:
                await self.wallet.send_transaction(payments=payments, fee=uint64(0))
        await self.store.add_payout(timestamp=timestamp)
        if claims_ts:
            await self.store.set_claims_statuses(timestamps=claims_ts)