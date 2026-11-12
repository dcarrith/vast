//! Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` + `CHIP-0059` + `chia plots create2`) Validator & Simulator.
//!
//! Implements consensus parameter validation for both Chia 2.x Proof-of-Space 1.0 (`k >= 32`)
//! and Chia 3.0 Proof-of-Space 2.0 (`k ∈ {18, 20, 22, 24, 26, 28}` even k-sizes,
//! `plot_strength ∈ [2, 32]`, plus `PUT /v2/farmer` `signature: null` backwards compatibility
//! from `chia-blockchain#21479`).

use serde::{Deserialize, Serialize};

/// Allowed even k-sizes for Chia 3.0 PoS 2.0 (`CHIP-0048` & `chia-blockchain#21430` `create2`).
pub const POS2_ALLOWED_K_SIZES: [u8; 6] = [18, 20, 22, 24, 26, 28];
pub const POS2_MIN_STRENGTH: u8 = 2;
pub const POS2_MAX_STRENGTH: u8 = 32;

pub const POS1_MIN_K_SIZE: u8 = 32;
pub const POS1_MAX_K_SIZE: u8 = 50;

/// Validate Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048`) plot parameters.
pub fn validate_pos2_params(k_size: u8, plot_strength: u8) -> Result<(), String> {
    if !POS2_ALLOWED_K_SIZES.contains(&k_size) {
        return Err(format!(
            "invalid PoS 2.0 k_size {}: expected one of {:?}",
            k_size, POS2_ALLOWED_K_SIZES
        ));
    }
    if !(POS2_MIN_STRENGTH..=POS2_MAX_STRENGTH).contains(&plot_strength) {
        return Err(format!(
            "invalid PoS 2.0 plot_strength {}: expected range {}..={}",
            plot_strength, POS2_MIN_STRENGTH, POS2_MAX_STRENGTH
        ));
    }
    Ok(())
}

/// Validate legacy Chia 1.x / 2.x Proof-of-Space 1.0 plot parameters.
pub fn validate_pos1_params(k_size: u8) -> Result<(), String> {
    if !(POS1_MIN_K_SIZE..=POS1_MAX_K_SIZE).contains(&k_size) {
        return Err(format!(
            "invalid PoS 1.0 k_size {}: expected {}..={}",
            k_size, POS1_MIN_K_SIZE, POS1_MAX_K_SIZE
        ));
    }
    Ok(())
}

/// Effective space bonus multiplier awarded to higher `plot_strength` PoS 2.0 plots (`CHIP-0048`).
pub fn pos2_effective_multiplier(plot_strength: u8) -> f64 {
    let clamped = plot_strength.clamp(POS2_MIN_STRENGTH, POS2_MAX_STRENGTH) as f64;
    let ln_term = (clamped / 2.0).ln();
    1.0 + 0.048 * ln_term + 0.0085 * (clamped - 2.0)
}

/// Bit-drop / Hellman time-memory trade-off compression resistance score (`0.0..=99.9`).
pub fn pos2_compression_resistance_pct(plot_strength: u8) -> f64 {
    let s = plot_strength.clamp(POS2_MIN_STRENGTH, POS2_MAX_STRENGTH) as f64;
    let score = 74.0 + 25.9 * (1.0 - (-0.19 * (s - 1.0)).exp());
    (score * 10.0).round() / 10.0
}

/// Estimated single PoS 2.0 plot file size in GiB (`chia plots create2`).
pub fn pos2_plot_size_gib(k_size: u8, plot_strength: u8) -> f64 {
    let k = k_size as i32;
    // Reference k=28 PoS2 plot is ~19.6 GiB (`2^(k-28)` scaling across even k-sizes).
    let base_gib = 19.6 * 2.0_f64.powi(k - 28);
    let strength_overhead = 1.0 + 0.0035 * ((plot_strength.saturating_sub(2)) as f64);
    base_gib * strength_overhead
}

/// Input parameters for the interactive Chia 3.0 PoS 2.0 Plotter & Economics Simulator.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Pos2SimRequest {
    pub raw_tib: f64,
    pub k_size: u8,
    pub plot_strength: u8,
    #[serde(default = "default_netspace_eib")]
    pub netspace_eib: f64,
    #[serde(default = "default_xch_price")]
    pub xch_price_usd: f64,
    #[serde(default = "default_fee_bps")]
    pub pool_fee_bps: u16,
    #[serde(default)]
    pub contract_address: Option<String>,
}

fn default_netspace_eib() -> f64 {
    18.4
}
fn default_xch_price() -> f64 {
    34.50
}
fn default_fee_bps() -> u16 {
    100
}

/// Computed metrics & CLI command from the PoS 2.0 Simulator.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Pos2SimResponse {
    pub valid: bool,
    pub k_size: u8,
    pub plot_strength: u8,
    pub raw_tib: f64,
    pub plot_size_gib: f64,
    pub plot_size_mib: f64,
    pub total_plots: u64,
    pub effective_multiplier: f64,
    pub effective_tib: f64,
    pub compression_resistance_pct: f64,
    pub security_tier: String,
    pub estimated_partials_per_day: u64,
    pub estimated_etw_days: f64,
    pub net_xch_per_day: f64,
    pub net_xch_per_month: f64,
    pub net_usd_per_month: f64,
    pub create2_cli_command: String,
}

pub fn simulate_pos2(req: &Pos2SimRequest) -> Result<Pos2SimResponse, String> {
    validate_pos2_params(req.k_size, req.plot_strength)?;
    let raw_tib = req.raw_tib.max(0.01);
    let netspace_eib = req.netspace_eib.max(0.001);

    let plot_gib = pos2_plot_size_gib(req.k_size, req.plot_strength);
    let raw_gib = raw_tib * 1024.0;
    let total_plots = (raw_gib / plot_gib).floor().max(1.0) as u64;

    let mult = pos2_effective_multiplier(req.plot_strength);
    let effective_tib = raw_tib * mult;
    let resistance = pos2_compression_resistance_pct(req.plot_strength);

    let security_tier = match req.plot_strength {
        2..=3 => "BASELINE_TESTNET",
        4..=7 => "STANDARD_HARDENED",
        8..=15 => "HIGH_COMPRESSION_RESISTANT",
        _ => "FORTRESS_CHIP0048_MAX",
    }
    .to_string();

    // Chia blocks per day = 4,608; post-halving block reward = 1.0 XCH (4,608 XCH/day network-wide).
    let netspace_tib = netspace_eib * 1_048_576.0;
    let network_share = (effective_tib / netspace_tib).min(1.0);
    let daily_blocks_network = 4608.0;
    let expected_blocks_per_day = network_share * daily_blocks_network;
    let etw_days = if expected_blocks_per_day > 0.0 {
        1.0 / expected_blocks_per_day
    } else {
        9999.0
    };

    let gross_xch_day = expected_blocks_per_day * 1.0;
    let fee_fraction = (req.pool_fee_bps.min(10_000) as f64) / 10_000.0;
    let net_xch_day = gross_xch_day * (1.0 - fee_fraction);
    let net_xch_month = net_xch_day * 30.4375;
    let net_usd_month = net_xch_month * req.xch_price_usd.max(0.0);

    // Calibrated ~10 partials/TiB/day at min difficulty 10, auto-scaled for large farms.
    let est_partials = ((effective_tib * 10.0).round() as u64).clamp(24, 28_800);

    let contract = req
        .contract_address
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("xch1vastfarmpoolcontract00000000000000000000000000000000q9c7x2");

    let cli = format!(
        "chia plots create2 -k {} -s {} -n {} -c {} -t /mnt/nvme-temp -d /mnt/vast-plots",
        req.k_size, req.plot_strength, total_plots, contract
    );

    Ok(Pos2SimResponse {
        valid: true,
        k_size: req.k_size,
        plot_strength: req.plot_strength,
        raw_tib: (raw_tib * 100.0).round() / 100.0,
        plot_size_gib: (plot_gib * 10000.0).round() / 10000.0,
        plot_size_mib: (plot_gib * 1024.0 * 100.0).round() / 100.0,
        total_plots,
        effective_multiplier: (mult * 10000.0).round() / 10000.0,
        effective_tib: (effective_tib * 100.0).round() / 100.0,
        compression_resistance_pct: resistance,
        security_tier,
        estimated_partials_per_day: est_partials,
        estimated_etw_days: (etw_days * 100.0).round() / 100.0,
        net_xch_per_day: (net_xch_day * 1_000_000.0).round() / 1_000_000.0,
        net_xch_per_month: (net_xch_month * 10_000.0).round() / 10_000.0,
        net_usd_per_month: (net_usd_month * 100.0).round() / 100.0,
        create2_cli_command: cli,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_pos2_validation_rules() {
        for k in [18, 20, 22, 24, 26, 28] {
            assert!(validate_pos2_params(k, 2).is_ok());
            assert!(validate_pos2_params(k, 16).is_ok());
            assert!(validate_pos2_params(k, 32).is_ok());
        }
        // Odd k-sizes and legacy k=32 must fail PoS 2.0 validation (`chia-blockchain#21430`)
        assert!(validate_pos2_params(19, 8).is_err());
        assert!(validate_pos2_params(27, 8).is_err());
        assert!(validate_pos2_params(32, 8).is_err());
        // Strength outside 2..=32 must fail
        assert!(validate_pos2_params(28, 1).is_err());
        assert!(validate_pos2_params(28, 33).is_err());
    }

    #[test]
    fn test_pos2_simulator_monotonic_strength_bonus() {
        let low = simulate_pos2(&Pos2SimRequest {
            raw_tib: 500.0,
            k_size: 28,
            plot_strength: 2,
            netspace_eib: 18.4,
            xch_price_usd: 35.0,
            pool_fee_bps: 100,
            contract_address: None,
        })
        .unwrap();

        let high = simulate_pos2(&Pos2SimRequest {
            raw_tib: 500.0,
            k_size: 28,
            plot_strength: 16,
            netspace_eib: 18.4,
            xch_price_usd: 35.0,
            pool_fee_bps: 100,
            contract_address: None,
        })
        .unwrap();

        assert!(high.effective_tib > low.effective_tib);
        assert!(high.compression_resistance_pct > low.compression_resistance_pct);
        assert!(high.net_xch_per_month > low.net_xch_per_month);
        assert!(high.create2_cli_command.contains("chia plots create2 -k 28 -s 16"));
    }
}
