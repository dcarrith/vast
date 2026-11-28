use std::net::SocketAddr;
use tokio::net::TcpListener;

use vast_gateway::build_router;
use vast_gateway::state::{spawn_background_workers, AppConfig, AppState, VAST_VERSION};

#[tokio::main(worker_threads = 4)]
async fn main() {
    let config = AppConfig::from_env();
    let bind_addr = config.bind_addr.clone();

    let state = AppState::new(config).expect("failed to initialize Vast.Farm Rust gateway state");
    spawn_background_workers(state.clone());

    let app = build_router(state);
    let listener = TcpListener::bind(&bind_addr)
        .await
        .unwrap_or_else(|e| panic!("failed to bind {}: {}", bind_addr, e));

    println!(
        "Vast.Farm v{} Rust Gateway listening on http://{} (PoS 2.0 + DataLayer + DIG + dBrain + MCP + NoMoreSlop)",
        VAST_VERSION, bind_addr
    );

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .expect("vast-gateway server error");
}
