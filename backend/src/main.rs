use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Algorithm, Argon2, Params, Version,
};
use poem::{
    listener::TcpListener, middleware::CatchPanic, middleware::Tracing, EndpointExt, Route, Server,
};
use poem_openapi::{payload::Json, ApiResponse, Object, OpenApi, OpenApiService};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};
use tracing::{debug, error, info, warn};
use tracing_subscriber::{fmt, EnvFilter};

const VERSION: &str = env!("CARGO_PKG_VERSION");

/// Initialise les logs (sortie standard). Le niveau se regle avec `RUST_LOG`
/// (par defaut `info`), par exemple `RUST_LOG=debug` pour les details internes
/// (utilisateur inconnu, mot de passe incorrect, ecriture du magasin...).
fn init_tracing() {
    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"));
    fmt().with_env_filter(filter).init();
}

/// Convertit un panic en reponse 500 en le loggant (sinon la connexion est
/// coupee et rien n'apparait dans les logs applicatifs).
fn log_panic(err: Box<dyn std::any::Any + Send + 'static>) -> (poem::http::StatusCode, &'static str) {
    let message = err
        .downcast_ref::<&str>()
        .map(|message| (*message).to_string())
        .or_else(|| err.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "panic sans message".to_string());
    error!(panic = %message, "requete interrompue par un panic");
    (
        poem::http::StatusCode::INTERNAL_SERVER_ERROR,
        "Internal server error.",
    )
}

/// Parametres Argon2id (RFC 9106, option recommandee) : 64 Mio, 2 tours, 4 threads.
const ARGON2_M_COST: u32 = 65536;
const ARGON2_T_COST: u32 = 2;
const ARGON2_P_COST: u32 = 4;

/// Nombre de creations de compte refusees au-dela duquel le rate limit s'applique.
const SIGNIN_RATE_LIMIT_MAX_ATTEMPTS: usize = 5;
/// Fenetre glissante du rate limit.
const SIGNIN_RATE_LIMIT_WINDOW: Duration = Duration::from_secs(5 * 60);

/// Tentatives de creation de compte refusees, par nom d'utilisateur.
static FAILED_SIGNINS: LazyLock<Mutex<HashMap<String, Vec<Instant>>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

fn data_root() -> PathBuf {
    std::env::var_os("DATA_ROOT")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("/tmp/inku-kami-store"))
}

fn user_infos_path(username: &str) -> PathBuf {
    data_root().join(username).join("infos.json")
}

fn internal_error() -> poem::Error {
    poem::Error::from_status(poem::http::StatusCode::INTERNAL_SERVER_ERROR)
}

fn argon2() -> poem::Result<Argon2<'static>> {
    let params = Params::new(ARGON2_M_COST, ARGON2_T_COST, ARGON2_P_COST, None).map_err(|error| {
        error!(%error, "parametres Argon2 invalides");
        internal_error()
    })?;
    Ok(Argon2::new(Algorithm::Argon2id, Version::V0x13, params))
}

/// Retourne `true` si l'utilisateur a deja depasse le nombre maximal de tentatives refusees.
fn signins_rate_limited(username: &str) -> bool {
    let mut failed = FAILED_SIGNINS.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let attempts = failed.entry(username.to_string()).or_default();
    attempts.retain(|attempt| attempt.elapsed() < SIGNIN_RATE_LIMIT_WINDOW);
    attempts.len() >= SIGNIN_RATE_LIMIT_MAX_ATTEMPTS
}

fn record_failed_signin(username: &str) {
    let mut failed = FAILED_SIGNINS.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    failed
        .entry(username.to_string())
        .or_default()
        .push(Instant::now());
}

/// Contenu du fichier `infos.json` d'un utilisateur.
#[derive(Serialize, Deserialize)]
struct UserInfos {
    password: String,
}

fn store_user(username: &str, password: &str) -> poem::Result<()> {
    let path = user_infos_path(username);
    if let Some(parent) = path.parent() {
        if let Err(error) = fs::create_dir_all(parent) {
            error!(%error, path = %parent.display(), username, "impossible de creer le dossier utilisateur");
            return Err(internal_error());
        }
    }

    let salt = SaltString::generate(&mut OsRng);
    let password_hash = argon2()?
        .hash_password(password.as_bytes(), &salt)
        .map_err(|error| {
            error!(%error, username, "impossible de hasher le mot de passe");
            internal_error()
        })?
        .to_string();

    let content = serde_json::to_string(&UserInfos {
        password: password_hash,
    })
    .map_err(|error| {
        error!(%error, username, "impossible de serialiser les infos utilisateur");
        internal_error()
    })?;

    if let Some(parent) = path.parent() {
        if let Err(error) = fs::create_dir_all(parent) {
            error!(%error, path = %parent.display(), username, "impossible de recreer le dossier utilisateur");
            return Err(internal_error());
        }
    }

    fs::write(&path, content).map_err(|error| {
        error!(%error, path = %path.display(), username, "impossible d'ecrire les infos utilisateur");
        internal_error()
    })?;

    debug!(username, path = %path.display(), "infos utilisateur ecrites");
    Ok(())
}

fn verify_user_password(username: &str, password: &str) -> bool {
    let path = user_infos_path(username);
    let content = match fs::read_to_string(&path) {
        Ok(content) => content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            debug!(username, "utilisateur inconnu");
            return false;
        }
        Err(error) => {
            error!(%error, path = %path.display(), username, "impossible de lire les infos utilisateur");
            return false;
        }
    };
    let infos = match serde_json::from_str::<UserInfos>(&content) {
        Ok(infos) => infos,
        Err(error) => {
            error!(%error, path = %path.display(), username, "infos utilisateur corrompues");
            return false;
        }
    };
    let parsed_hash = match PasswordHash::new(&infos.password) {
        Ok(parsed_hash) => parsed_hash,
        Err(error) => {
            error!(%error, path = %path.display(), username, "hash de mot de passe invalide dans les infos utilisateur");
            return false;
        }
    };
    let argon2 = match argon2() {
        Ok(argon2) => argon2,
        Err(_) => return false,
    };

    match argon2.verify_password(password.as_bytes(), &parsed_hash) {
        Ok(()) => true,
        Err(error) => {
            debug!(username, %error, "mot de passe incorrect");
            false
        }
    }
}

#[derive(Serialize, Object)]
struct HealthResponse {
    /// État du service.
    status: String,
    /// Version du backend.
    version: String,
}

#[derive(Deserialize, Object)]
struct Credentials {
    username: String,
    password: String,
}

#[derive(Serialize, Object)]
struct AuthSuccess {
    username: String,
}

#[derive(Serialize, Object)]
struct ErrorBody {
    error: String,
}

#[derive(ApiResponse)]
enum SigninApiResponse {
    /// Compte cree avec succes.
    #[oai(status = 201)]
    Created(Json<AuthSuccess>),
    /// Nom d'utilisateur deja utilise.
    #[oai(status = 403)]
    AlreadyUsed(Json<ErrorBody>),
    /// Trop de tentatives : reessayer dans 5 minutes.
    #[oai(status = 429)]
    RateLimited,
}

#[derive(ApiResponse)]
enum LoginApiResponse {
    /// Connexion reussie.
    #[oai(status = 200)]
    Success(Json<AuthSuccess>),
    /// Identifiants invalides.
    #[oai(status = 401)]
    Unauthorized,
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

    /// Creation d'un compte utilisateur (mot de passe hache en argon2id)
    #[oai(path = "/api/users/signin", method = "post")]
    async fn signin(&self, body: Json<Credentials>) -> Result<SigninApiResponse, poem::Error> {
        let username = body.0.username.trim().to_string();
        let password = body.0.password;

        if username.is_empty() {
            warn!("signin refuse : nom d'utilisateur vide");
            return Err(poem::Error::from_string(
                "Username is required.",
                poem::http::StatusCode::BAD_REQUEST,
            ));
        }

        if signins_rate_limited(&username) {
            warn!(%username, "signin refuse : trop de tentatives (rate limit)");
            return Ok(SigninApiResponse::RateLimited);
        }

        if user_infos_path(&username).exists() {
            record_failed_signin(&username);
            warn!(%username, "signin refuse : nom d'utilisateur deja utilise");
            return Ok(SigninApiResponse::AlreadyUsed(Json(ErrorBody {
                error: "Username already used.".to_string(),
            })));
        }

        store_user(&username, &password)?;
        info!(%username, "compte cree");

        Ok(SigninApiResponse::Created(Json(AuthSuccess { username })))
    }

    /// Connexion avec un compte existant
    #[oai(path = "/api/login", method = "post")]
    async fn login(&self, body: Json<Credentials>) -> LoginApiResponse {
        let username = body.0.username.trim().to_string();

        if verify_user_password(&username, &body.0.password) {
            info!(%username, "connexion reussie");
            LoginApiResponse::Success(Json(AuthSuccess { username }))
        } else {
            warn!(%username, "login refuse : identifiants invalides");
            LoginApiResponse::Unauthorized
        }
    }
}

#[tokio::main]
async fn main() -> Result<(), std::io::Error> {
    init_tracing();

    // Le magasin de donnees est conserve d'un redemarrage a l'autre :
    // on s'assure seulement que le repertoire existe.
    let store = data_root();
    if let Err(error) = fs::create_dir_all(&store) {
        error!(%error, path = %store.display(), "impossible de creer le magasin de donnees");
        return Err(error);
    }
    info!(version = VERSION, data_root = %store.display(), "magasin de donnees pret");
    info!(path = %store.display(), "chemin du data store");

    let api_service = OpenApiService::new(Api, "Inku Kami Backend", VERSION)
        .server("http://127.0.0.1:8000")
        .description("API du projet Inku Kami");

    let ui = api_service.swagger_ui();
    let spec_endpoint = api_service.spec_endpoint();

    let app = Route::new()
        .nest("/", api_service)
        .nest("/docs", ui)
        .nest("/api.json", spec_endpoint)
        .with(CatchPanic::new().with_handler(log_panic))
        .with(Tracing);

    let addr = "127.0.0.1:8000";
    info!(addr, "demarrage du serveur");
    info!("Swagger UI : http://{addr}/docs");

    if let Err(error) = Server::new(TcpListener::bind(addr)).run(app).await {
        error!(%error, addr, "arret du serveur");
        return Err(error);
    }
    info!(addr, "serveur arrete");
    Ok(())
}
