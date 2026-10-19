use poem::{listener::TcpListener, middleware::Tracing, EndpointExt, Route, Server};
use poem_openapi::{payload::Json, OpenApi, OpenApiService};
use serde::Serialize;

const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Serialize, poem_openapi::Object)]
struct HealthResponse {
    /// État du service.
    status: String,
    /// Version du backend.
    version: String,
}

struct Api;

#[OpenApi]
impl Api {
    /// Sante du service
    #[oai(path = "/api/health", method = "get")]
    async fn health(&self) -> Json<HealthResponse> {
        Json(HealthResponse {
            status: "READY".to_string(),
            version: VERSION.to_string(),
        })
    }
}

#[tokio::main]
async fn main() -> Result<(), std::io::Error> {
    let api_service = OpenApiService::new(Api, "Inku Kami Backend", VERSION)
        .server("http://127.0.0.1:8000")
        .description("API du projet Inku Kami");

    let ui = api_service.swagger_ui();
    let spec_endpoint = api_service.spec_endpoint();

    let app = Route::new()
        .nest("/", api_service)
        .nest("/docs", ui)
        .nest("/api.json", spec_endpoint)
        .with(Tracing);

    let addr = "127.0.0.1:8000";
    println!("inku-kami-backend listening on http://{addr}");
    println!("Swagger UI : http://{addr}/docs");

    Server::new(TcpListener::bind(addr))
        .run(app)
        .await
}
