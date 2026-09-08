"""Behavior tests for app_protocol.difficulty_adjustment.get_new_difficulty.

Pure function: (recent_partials, number_of_partials_target, time_target,
current_difficulty, current_time, min_difficulty) -> uint64. List items are
(timestamp, difficulty), most-recent-first.
"""

from chia_rs.sized_ints import uint64

from app_protocol.difficulty_adjustment import get_new_difficulty

T0 = uint64(1_000_000)
CUR = uint64(100)
MIN = uint64(10)


def _run(recent, target=3, time_target=1200, cur=CUR, now=None, min_d=MIN):
    return get_new_difficulty(
        recent, uint64(target), uint64(time_target), cur,
        now if now is not None else T0,
        uint64(min_d),
    )


def test_no_partials_keeps_current() -> None:
    assert _run([]) == CUR


def test_mixed_difficulty_history_keeps_current() -> None:
    # A partial recorded at a different difficulty means we recently updated.
    recent = [  # most recent first
        (uint64(T0 - 100), CUR),
        (uint64(T0 - 200), uint64(50)),
    ]
    assert _run(recent, now=uint64(T0)) == CUR


def test_no_update_with_few_partials_and_fast_pacing() -> None:
    # 2 partials (< target 3) only 100s apart, well under time_target: no update.
    recent = [
        (uint64(T0 - 100), CUR),
        (uint64(T0 - 200), CUR),
    ]
    assert _run(recent, now=uint64(T0)) == CUR


def test_scale_up_when_faster_than_target() -> None:
    # 3 partials evenly 400s apart: time_taken=800 < time_target=1200 ->
    # new = 100 * 1200/800 = 150.
    recent = [
        (uint64(T0 - 400), CUR),
        (uint64(T0 - 800), CUR),
        (uint64(T0 - 1200), CUR),
    ]
    assert _run(recent, now=uint64(T0)) == uint64(150)


def test_scale_down_when_slower_than_target() -> None:
    # 3 partials 800s apart: time_taken=1600 -> 100 * 1200/1600 = 75.
    recent = [
        (uint64(T0 - 800), CUR),
        (uint64(T0 - 1600), CUR),
        (uint64(T0 - 2400), CUR),
    ]
    assert _run(recent, now=uint64(T0)) == uint64(75)


def test_sub_target_count_extrapolates_time_taken() -> None:
    # 2 partials 1500s apart: time_taken=1500 (>= time_target 1200, so the
    # insufficient-data guard passes), then extrapolated 1500 * 3/2 = 2250
    # -> 100 * 1200 / 2250 = 53.
    recent = [
        (uint64(T0 - 1500), CUR),
        (uint64(T0 - 3000), CUR),
    ]
    assert _run(recent, now=uint64(T0)) == uint64(53)


def test_one_hour_stall_halves_difficulty() -> None:
    # Last partial 7200s ago (> 3600, < 3*3600): cur // 1.5 -> 66.
    recent = [(uint64(T0 - 7200), CUR)]
    assert _run(recent, now=uint64(T0)) == uint64(66)


def test_three_hour_stall_divides_by_five() -> None:
    # Last partial 4*3600s ago (> 3*3600): cur // 5 -> 20.
    recent = [(uint64(T0 - 4 * 3600), CUR)]
    assert _run(recent, now=uint64(T0)) == uint64(20)


def test_stall_adjustment_clamps_at_min_difficulty() -> None:
    # cur=15, stall > 3h: 15//5 = 3 < min=10 -> clamped to 10.
    recent = [(uint64(T0 - 4 * 3600), uint64(15))]
    assert _run(recent, cur=uint64(15), now=uint64(T0)) == MIN


def test_scale_down_clamps_at_min_difficulty() -> None:
    # cur=20, extremely slow: 20 * 1200 / 100000 -> 0 -> clamped to min.
    recent = [
        (uint64(T0 - 50000), uint64(20)),
        (uint64(T0 - 100000), uint64(20)),
        (uint64(T0 - 150000), uint64(20)),
    ]
    assert _run(recent, cur=uint64(20), now=uint64(T0)) == MIN
