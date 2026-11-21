use argon2::{
    password_hash::{
        rand_core::{OsRng, RngCore},
        PasswordHash, PasswordHasher, PasswordVerifier, SaltString,
    },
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
use std::time::Duration;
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

/// Verrou serialisant les acces au compteur de tentatives refusees.
static SIGNIN_FAILURES_LOCK: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));

/// Duree de validite d'un jeton d'acces cree a la connexion.
const SECOND: i64 = 1000;
const MINUTE: i64 = 60 * SECOND;
const HOUR: i64 = 60 * MINUTE;
const DAY: i64 = 24 * HOUR;
const TOKEN_LIFETIME_MS: i64 = 30 * DAY;

fn data_root() -> PathBuf {
    std::env::var_os("DATA_ROOT")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("/tmp/inku-kami-store"))
}

fn user_infos_path(username: &str) -> PathBuf {
    data_root().join(username).join("infos.json")
}

fn user_books_path(username: &str) -> PathBuf {
    data_root().join(username).join("books.json")
}

fn features_path() -> PathBuf {
    data_root().join("features.json")
}

fn tokens_dir() -> PathBuf {
    data_root().join(".tokens")
}

fn token_path(token: &str) -> PathBuf {
    tokens_dir().join(format!("{token}.json"))
}

/// Retourne le jeton Bearer de la requete, s'il est present.
fn bearer_token(req: &poem::Request) -> Option<String> {
    let header = req
        .headers()
        .get(poem::http::header::AUTHORIZATION)?
        .to_str()
        .ok()?;
    header.strip_prefix("Bearer ").map(str::trim).map(String::from)
}

/// Jeton d'acces persiste dans `.tokens/<jeton>.json`.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredToken {
    username: String,
    access_token: String,
    /// Date d'expiration ISO 8601 (UTC).
    expires: String,
}

/// Genere un identifiant UUID version 7 (timestamp + aleatoire).
fn uuid_v7() -> String {
    let mut random = [0u8; 10];
    OsRng.fill_bytes(&mut random);
    let ms = now_ms();
    let mut bytes = [0u8; 16];
    bytes[0] = (ms >> 40) as u8;
    bytes[1] = (ms >> 32) as u8;
    bytes[2] = (ms >> 24) as u8;
    bytes[3] = (ms >> 16) as u8;
    bytes[4] = (ms >> 8) as u8;
    bytes[5] = ms as u8;
    bytes[6] = (random[0] & 0x0F) | 0x70;
    bytes[7] = random[1];
    bytes[8] = (random[2] & 0x3F) | 0x80;
    bytes[9..].copy_from_slice(&random[3..]);
    let hex: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
    format!(
        "{}-{}-{}-{}-{}",
        &hex[0..8],
        &hex[8..12],
        &hex[12..16],
        &hex[16..20],
        &hex[20..32]
    )
}

/// Convertit un nombre de jours en date civile (algorithme de H. Hinnant).
fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let year = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    (if month <= 2 { year + 1 } else { year }, month, day)
}

/// Convertit une date civile en nombre de jours (algorithme de H. Hinnant).
fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = year - era * 400;
    let doy = (153 * (if month > 2 { month - 3 } else { month + 9 }) + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// Formate des millisecondes depuis l'epoch en ISO 8601 UTC.
fn unix_ms_to_iso8601(ms: i64) -> String {
    let (year, month, day) = civil_from_days(ms.div_euclid(86_400_000));
    let millis = ms.rem_euclid(86_400_000);
    let seconds = millis / 1_000;
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}.{:03}Z",
        seconds / 3_600,
        (seconds / 60) % 60,
        seconds % 60,
        millis % 1_000
    )
}

/// Convertit une date ISO 8601 UTC ("YYYY-MM-DDTHH:MM:SS(.sss)?Z") en
/// millisecondes depuis l'epoch.
fn iso8601_to_unix_ms(input: &str) -> Option<i64> {
    let bytes = input.as_bytes();
    if bytes.len() < 19
        || bytes[4] != b'-'
        || bytes[7] != b'-'
        || (bytes[10] != b'T' && bytes[10] != b' ')
        || bytes[13] != b':'
        || bytes[16] != b':'
    {
        return None;
    }
    let year: i64 = input.get(0..4)?.parse().ok()?;
    let month: i64 = input.get(5..7)?.parse().ok()?;
    let day: i64 = input.get(8..10)?.parse().ok()?;
    let hour: i64 = input.get(11..13)?.parse().ok()?;
    let minute: i64 = input.get(14..16)?.parse().ok()?;
    let second: i64 = input.get(17..19)?.parse().ok()?;

    let mut millis = 0i64;
    if let Some(fraction) = input[19..].strip_prefix('.') {
        let digits: String = fraction
            .chars()
            .take_while(|character| character.is_ascii_digit())
            .collect();
        if digits.is_empty() {
            return None;
        }
        let mut scaled = digits.clone();
        while scaled.len() < 3 {
            scaled.push('0');
        }
        millis = scaled[..3].parse().ok()?;
    }

    Some(
        days_from_civil(year, month, day) * 86_400_000
            + (hour * 3_600 + minute * 60 + second) * 1_000
            + millis,
    )
}

/// Ouvre une session : genere un jeton et le persiste avec son expiration.
fn store_token(username: &str) -> String {
    let token = uuid_v7();
    let expires = unix_ms_to_iso8601(now_ms() as i64 + TOKEN_LIFETIME_MS);
    let stored = StoredToken {
        username: username.to_string(),
        access_token: token.clone(),
        expires,
    };
    if let Err(error) = fs::create_dir_all(tokens_dir()) {
        error!(%error, path = %tokens_dir().display(), "impossible de creer le dossier des jetons");
        return token;
    }
    if let Ok(content) = serde_json::to_string(&stored) {
        if let Err(error) = fs::write(token_path(&token), content) {
            error!(%error, path = %token_path(&token).display(), "impossible d'ecrire le jeton");
        }
    }
    token
}

/// Retourne l'utilisateur d'un jeton valide et les secondes restantes avant
/// expiration, ou `None` si le jeton est absent, invalide ou expire.
fn validate_token(token: &str) -> Option<(String, i64)> {
    let content = fs::read_to_string(token_path(token)).ok()?;
    let stored = serde_json::from_str::<StoredToken>(&content).ok()?;
    let expires_ms = iso8601_to_unix_ms(&stored.expires)?;
    let remaining_ms = expires_ms.saturating_sub(now_ms() as i64);
    if remaining_ms <= 0 {
        debug!(token, "purge d'un jeton expire");
        if let Err(error) = fs::remove_file(token_path(token)) {
            warn!(%error, token, "impossible de supprimer le jeton expire");
        }
        return None;
    }
    Some((stored.username, remaining_ms / 1_000))
}

/// Supprime au demarrage les jetons expires du dossier `.tokens`.
/// Les jetons illisibles ou a date d'expiration invalide sont aussi purges :
/// ils ne pourront plus jamais etre valides. Retourne le nombre de jetons supprimes.
fn purge_expired_tokens() -> usize {
    let entries = match fs::read_dir(tokens_dir()) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return 0;
        }
        Err(error) => {
            warn!(%error, path = %tokens_dir().display(), "impossible de lire le dossier des jetons");
            return 0;
        }
    };

    let mut purged = 0;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().is_none_or(|extension| extension != "json") {
            continue;
        }
        let expired = match fs::read_to_string(&path) {
            Ok(content) => match serde_json::from_str::<StoredToken>(&content) {
                Ok(stored) => match iso8601_to_unix_ms(&stored.expires) {
                    Some(expires_ms) => expires_ms <= now_ms() as i64,
                    None => {
                        warn!(path = %path.display(), "date d'expiration invalide : purge du jeton");
                        true
                    }
                },
                Err(error) => {
                    warn!(%error, path = %path.display(), "jeton illisible : purge");
                    true
                }
            },
            Err(error) => {
                warn!(%error, path = %path.display(), "jeton illisible : purge");
                true
            }
        };
        if expired {
            match fs::remove_file(&path) {
                Ok(()) => purged += 1,
                Err(error) => {
                    warn!(%error, path = %path.display(), "impossible de supprimer le jeton");
                }
            }
        }
    }
    purged
}

/// Etat des fonctionnalites activables, persiste dans `features.json`.
/// Une fonctionnalite absente du fichier est consideree comme activee.
#[derive(Deserialize)]
struct StoredFeatures {
    #[serde(default = "default_true")]
    signin: bool,
}

fn default_true() -> bool {
    true
}

impl StoredFeatures {
    fn enabled() -> Self {
        StoredFeatures { signin: true }
    }
}

fn read_features() -> StoredFeatures {
    let content = match fs::read_to_string(features_path()) {
        Ok(content) => content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return StoredFeatures::enabled();
        }
        Err(error) => {
            warn!(%error, path = %features_path().display(), "impossible de lire les fonctionnalites");
            return StoredFeatures::enabled();
        }
    };
    serde_json::from_str::<StoredFeatures>(&content).unwrap_or_else(|error| {
        warn!(%error, path = %features_path().display(), "fonctionnalites illisibles");
        StoredFeatures::enabled()
    })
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

fn signin_failures_path() -> PathBuf {
    data_root().join("signin-failures.json")
}

/// Tentatives refusees persistees (timestamps en millisecondes), par utilisateur.
type StoredFailures = HashMap<String, Vec<u64>>;

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn read_failures() -> StoredFailures {
    fs::read_to_string(signin_failures_path())
        .ok()
        .and_then(|content| serde_json::from_str::<StoredFailures>(&content).ok())
        .unwrap_or_default()
}

fn write_failures(failures: &StoredFailures) {
    if let Ok(content) = serde_json::to_string(failures) {
        if let Err(error) = fs::write(signin_failures_path(), content) {
            warn!(%error, "impossible d'ecrire les tentatives refusees");
        }
    }
}

/// Supprime les tentatives hors de la fenetre glissante.
fn prune_failures(failures: &mut StoredFailures, now: u64) {
    let window = SIGNIN_RATE_LIMIT_WINDOW.as_millis() as u64;
    failures.retain(|_, attempts| {
        attempts.retain(|attempt| now.saturating_sub(*attempt) < window);
        !attempts.is_empty()
    });
}

/// Retourne `true` si l'utilisateur a deja depasse le nombre maximal de tentatives refusees.
fn signins_rate_limited(username: &str) -> bool {
    let _guard = SIGNIN_FAILURES_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut failures = read_failures();
    prune_failures(&mut failures, now_ms());
    failures
        .get(username)
        .is_some_and(|attempts| attempts.len() >= SIGNIN_RATE_LIMIT_MAX_ATTEMPTS)
}

fn record_failed_signin(username: &str) {
    let _guard = SIGNIN_FAILURES_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let now = now_ms();
    let mut failures = read_failures();
    prune_failures(&mut failures, now);
    failures
        .entry(username.to_string())
        .or_default()
        .push(now);
    write_failures(&failures);
}

/// Theme d'affichage par defaut d'un utilisateur.
const DEFAULT_THEME: &str = "system";
const THEMES: [&str; 3] = ["light", "dark", "system"];

fn is_known_theme(theme: &str) -> bool {
    THEMES.contains(&theme)
}

/// Contenu du fichier `infos.json` d'un utilisateur.
#[derive(Serialize, Deserialize)]
struct UserInfos {
    password: String,
    /// Theme choisi (`light`, `dark` ou `system`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    theme: Option<String>,
    /// Champs geres par d'autres fonctionnalites, conserves tels quels.
    #[serde(flatten)]
    extra: serde_json::Map<String, serde_json::Value>,
}

/// Tag d'un livre stocke dans `books.json` (auteur, source, categorie...).
#[derive(Serialize, Deserialize)]
struct StoredTag {
    kind: String,
    value: String,
}

/// Entree de l'historique de lecture d'un livre stocke dans `books.json`.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // champs parses pour valider le format stocke
struct StoredReadingHistoryEntry {
    added_date: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    started_date: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    ended_date: Option<String>,
    state: String,
}

/// Livre stocke dans `books.json`.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // champs parses pour valider le format stocke
struct StoredBook {
    id: String,
    label: String,
    priority: i64,
    #[serde(default)]
    tags: Vec<StoredTag>,
    creation_date: String,
    bought_date: String,
    #[serde(default)]
    reading_history: Vec<StoredReadingHistoryEntry>,
}

/// Contenu du fichier `books.json` d'un utilisateur.
#[derive(Serialize, Deserialize)]
struct StoredBooks {
    #[serde(default)]
    books: Vec<StoredBook>,
}

/// Donnees du formulaire d'ajout d'un livre.
#[derive(Deserialize, Object)]
#[oai(rename_all = "camelCase")]
struct NewBook {
    /// Titre du livre.
    label: String,
    /// ISBN saisi, si renseigne.
    #[oai(default)]
    isbn: Option<String>,
    /// Auteurs du livre, dans l'ordre saisi.
    #[oai(default)]
    authors: Vec<String>,
    /// Categorie choisie.
    #[oai(default)]
    category: Option<String>,
    /// Source choisie.
    #[oai(default)]
    source: Option<String>,
    /// Etat de lecture initial (`to-read`, `reading`, `done`, `not-done`).
    state: String,
    /// Etat d'achat (`new` ou `used`).
    #[oai(default)]
    buying_state: Option<String>,
    /// Possession (`possessed`, `sold` ou `given`).
    #[oai(default)]
    ownership: Option<String>,
    /// Date d'achat saisie, si renseignee.
    #[oai(default)]
    bought_date: Option<String>,
    /// Date d'ajout a la pile.
    added_date: String,
}

/// Livre expose a l'application, avec son etat de lecture courant.
#[derive(Serialize, Object)]
struct BookResponse {
    /// Identifiant unique du livre.
    id: String,
    /// Titre du livre.
    label: String,
    /// Priorite dans la pile (plus petit = plus haut).
    priority: i64,
    /// Etat de lecture courant (`to-read`, `reading`, `done`, `not-done`).
    state: String,
    /// Auteurs du livre.
    authors: Vec<String>,
    /// Source du livre (bibliotheque, collection...), si renseignee.
    source: Option<String>,
}

/// Liste des livres d'un utilisateur.
#[derive(Serialize, Object)]
struct BooksResponse {
    /// Livres de l'utilisateur.
    books: Vec<BookResponse>,
}

fn read_user_books(username: &str) -> Vec<BookResponse> {
    let path = user_books_path(username);
    let content = match fs::read_to_string(&path) {
        Ok(content) => content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            debug!(username, path = %path.display(), "aucun livre stocke pour cet utilisateur");
            return Vec::new();
        }
        Err(error) => {
            warn!(%error, path = %path.display(), username, "impossible de lire les livres");
            return Vec::new();
        }
    };

    let stored = match serde_json::from_str::<StoredBooks>(&content) {
        Ok(stored) => stored,
        Err(error) => {
            warn!(%error, path = %path.display(), username, "livres illisibles");
            return Vec::new();
        }
    };

    stored
        .books
        .into_iter()
        .map(|book| BookResponse {
            id: book.id,
            label: book.label,
            priority: book.priority,
            state: book
                .reading_history
                .last()
                .map(|entry| entry.state.clone())
                .unwrap_or_else(|| "to-read".to_string()),
            authors: book
                .tags
                .iter()
                .filter(|tag| tag.kind == "author")
                .map(|tag| tag.value.clone())
                .collect(),
            source: book
                .tags
                .iter()
                .find(|tag| tag.kind == "source")
                .map(|tag| tag.value.clone()),
        })
        .collect()
}

/// Ajoute un livre a `books.json` en preservant les livres deja presents.
fn add_user_book(username: &str, book: NewBook) -> poem::Result<()> {
    let NewBook {
        label,
        isbn,
        authors,
        category,
        source,
        state,
        buying_state,
        ownership,
        bought_date,
        added_date,
    } = book;

    let path = user_books_path(username);
    let mut stored = match fs::read_to_string(&path) {
        Ok(content) => serde_json::from_str::<StoredBooks>(&content).unwrap_or_else(|error| {
            warn!(%error, path = %path.display(), username, "livres illisibles, ajout sur une pile vide");
            StoredBooks { books: Vec::new() }
        }),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => StoredBooks {
            books: Vec::new(),
        },
        Err(error) => {
            error!(%error, path = %path.display(), username, "impossible de lire les livres");
            return Err(internal_error());
        }
    };

    let priority = stored
        .books
        .iter()
        .map(|book| book.priority)
        .max()
        .unwrap_or(0)
        + 1;

    let mut tags = Vec::new();
    if let Some(isbn) = isbn.map(|value| value.trim().to_string()).filter(|value| !value.is_empty()) {
        tags.push(StoredTag {
            kind: "isbn".to_string(),
            value: isbn,
        });
    }
    if let Some(category) = category
        .map(|value| value.trim().to_lowercase())
        .filter(|value| !value.is_empty())
    {
        tags.push(StoredTag {
            kind: "category".to_string(),
            value: category,
        });
    }
    for author in authors
        .into_iter()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
    {
        tags.push(StoredTag {
            kind: "author".to_string(),
            value: author,
        });
    }
    if let Some(source) = source.filter(|value| !value.trim().is_empty()) {
        tags.push(StoredTag {
            kind: "source".to_string(),
            value: source,
        });
    }
    for (field, value) in [("buying-state", buying_state), ("ownership", ownership)] {
        if let Some(value) = value
            .map(|value| value.trim().to_lowercase())
            .filter(|value| !value.is_empty())
        {
            tags.push(StoredTag {
                kind: field.to_string(),
                value,
            });
        }
    }

    let reading_history = vec![StoredReadingHistoryEntry {
        added_date: added_date.clone(),
        started_date: (state == "reading").then(|| added_date.clone()),
        ended_date: matches!(state.as_str(), "done" | "not-done").then(|| added_date.clone()),
        state,
    }];

    stored.books.push(StoredBook {
        id: uuid_v7(),
        label,
        priority,
        tags,
        creation_date: added_date,
        bought_date: bought_date.unwrap_or_default(),
        reading_history,
    });

    if let Some(parent) = path.parent() {
        if let Err(error) = fs::create_dir_all(parent) {
            error!(%error, path = %parent.display(), username, "impossible de creer le dossier utilisateur");
            return Err(internal_error());
        }
    }

    let content = serde_json::to_string_pretty(&stored).map_err(|error| {
        error!(%error, username, "impossible de serialiser les livres");
        internal_error()
    })?;
    fs::write(&path, content).map_err(|error| {
        error!(%error, path = %path.display(), username, "impossible d'ecrire les livres");
        internal_error()
    })?;

    info!(%username, priority, "livre ajoute a la pile");
    Ok(())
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
        theme: Some(DEFAULT_THEME.to_string()),
        extra: serde_json::Map::new(),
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

fn read_user_infos(username: &str) -> Option<UserInfos> {
    let path = user_infos_path(username);
    let content = match fs::read_to_string(&path) {
        Ok(content) => content,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            debug!(username, "utilisateur inconnu");
            return None;
        }
        Err(error) => {
            error!(%error, path = %path.display(), username, "impossible de lire les infos utilisateur");
            return None;
        }
    };
    match serde_json::from_str::<UserInfos>(&content) {
        Ok(infos) => Some(infos),
        Err(error) => {
            error!(%error, path = %path.display(), username, "infos utilisateur corrompues");
            None
        }
    }
}

fn read_user_theme(username: &str) -> String {
    read_user_infos(username)
        .and_then(|infos| infos.theme)
        .filter(|theme| is_known_theme(theme))
        .unwrap_or_else(|| DEFAULT_THEME.to_string())
}

fn write_user_theme(username: &str, theme: &str) -> poem::Result<()> {
    let mut infos = read_user_infos(username).ok_or_else(|| {
        poem::Error::from_string("User not found.", poem::http::StatusCode::NOT_FOUND)
    })?;
    infos.theme = Some(theme.to_string());

    let path = user_infos_path(username);
    let content = serde_json::to_string(&infos).map_err(|error| {
        error!(%error, username, "impossible de serialiser les infos utilisateur");
        internal_error()
    })?;

    fs::write(&path, content).map_err(|error| {
        error!(%error, path = %path.display(), username, "impossible d'ecrire les infos utilisateur");
        internal_error()
    })?;

    debug!(username, theme, path = %path.display(), "theme utilisateur ecrit");
    Ok(())
}

fn verify_user_password(username: &str, password: &str) -> bool {
    let Some(infos) = read_user_infos(username) else {
        return false;
    };
    let path = user_infos_path(username);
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

/// Reponse de connexion : utilisateur et jeton d'acces.
#[derive(Serialize, Object)]
struct LoginSuccess {
    /// Nom d'utilisateur connecte.
    username: String,
    /// Jeton a joindre aux requetes suivantes (Bearer).
    #[oai(rename = "accessToken")]
    access_token: String,
}

#[derive(Serialize, Object)]
struct FeaturesResponse {
    /// Creation de compte autorisee.
    signin: bool,
}

#[derive(Serialize, Object)]
struct ThemeResponse {
    /// Theme choisi (`light`, `dark` ou `system`).
    theme: String,
}

#[derive(Deserialize, Object)]
struct ThemeUpdate {
    /// Theme choisi (`light`, `dark` ou `system`).
    theme: String,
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
    Success(Json<LoginSuccess>),
    /// Identifiants invalides.
    #[oai(status = 401)]
    Unauthorized,
}

#[derive(ApiResponse)]
enum UserBooksApiResponse {
    /// Livres de l'utilisateur.
    #[oai(status = 200)]
    Ok(Json<BooksResponse>),
    /// Non authentifie.
    #[oai(status = 401)]
    Unauthorized,
    /// Les livres demandes ne correspondent pas a l'utilisateur connecte.
    #[oai(status = 403)]
    Forbidden,
}

#[derive(ApiResponse)]
enum AddBookApiResponse {
    /// Livre ajoute, liste complete a jour.
    #[oai(status = 200)]
    Ok(Json<BooksResponse>),
    /// Non authentifie.
    #[oai(status = 401)]
    Unauthorized,
    /// Les livres demandes ne correspondent pas a l'utilisateur connecte.
    #[oai(status = 403)]
    Forbidden,
}

#[derive(ApiResponse)]
enum UserThemeApiResponse {
    /// Theme de l'utilisateur.
    #[oai(status = 200)]
    Ok(Json<ThemeResponse>),
    /// Non authentifie.
    #[oai(status = 401)]
    Unauthorized,
    /// Le theme demande ne correspond pas a l'utilisateur connecte.
    #[oai(status = 403)]
    Forbidden,
}

/// Informations d'un jeton d'acces.
#[derive(Serialize, Object)]
struct TokenInfoResponse {
    /// Nom d'utilisateur titulaire du jeton.
    username: String,
    /// Secondes restantes avant expiration.
    expires: i64,
}

#[derive(ApiResponse)]
enum TokenInfoApiResponse {
    /// Informations du jeton.
    #[oai(status = 200)]
    Ok(Json<TokenInfoResponse>),
    /// Jeton absent, invalide ou expire.
    #[oai(status = 401)]
    Unauthorized,
}

/// Verifie les identifiants et ouvre une session, ou refuse la connexion.
fn authenticate(credentials: Credentials) -> LoginApiResponse {
    let username = credentials.username.trim().to_string();

    if verify_user_password(&username, &credentials.password) {
        info!(%username, "connexion reussie");
        let token = store_token(&username);
        LoginApiResponse::Success(Json(LoginSuccess {
            username,
            access_token: token,
        }))
    } else {
        warn!(%username, "login refuse : identifiants invalides");
        LoginApiResponse::Unauthorized
    }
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

    /// Fonctionnalites activees/desactivees
    #[oai(path = "/api/features", method = "get")]
    async fn features(&self) -> Json<FeaturesResponse> {
        Json(FeaturesResponse {
            signin: read_features().signin,
        })
    }

    /// Informations du jeton d'acces fourni
    #[oai(path = "/api/tokeninfo", method = "get")]
    async fn tokeninfo(&self, req: &poem::Request) -> TokenInfoApiResponse {
        let Some(token) = bearer_token(req) else {
            warn!("tokeninfo refuse : jeton absent");
            return TokenInfoApiResponse::Unauthorized;
        };
        match validate_token(&token) {
            Some((username, expires)) => {
                debug!(%username, "tokeninfo : jeton valide");
                TokenInfoApiResponse::Ok(Json(TokenInfoResponse { username, expires }))
            }
            None => {
                warn!("tokeninfo refuse : jeton invalide ou expire");
                TokenInfoApiResponse::Unauthorized
            }
        }
    }

    /// Livres d'un utilisateur avec leur etat de lecture courant
    #[oai(path = "/api/users/:username/books", method = "get")]
    async fn user_books(
        &self,
        req: &poem::Request,
        #[oai(name = "username")] username: poem_openapi::param::Path<String>,
        #[oai(name = "state")] state: poem_openapi::param::Query<Option<String>>,
    ) -> UserBooksApiResponse {
        let username = username.0.trim().to_string();

        let Some(token) = bearer_token(req) else {
            warn!(username = %username, "acces aux livres refuse : non authentifie");
            return UserBooksApiResponse::Unauthorized;
        };
        let Some(session_user) = validate_token(&token).map(|(username, _)| username) else {
            warn!(username = %username, "acces aux livres refuse : jeton invalide ou expire");
            return UserBooksApiResponse::Unauthorized;
        };

        if session_user != username {
            warn!(username = %username, session = %session_user, "acces aux livres refuse : session d'un autre utilisateur");
            return UserBooksApiResponse::Forbidden;
        }

        let mut books = read_user_books(&username);
        match state.as_deref() {
            Some("pending") => books.retain(|book| book.state == "reading" || book.state == "to-read"),
            Some("done") => books.retain(|book| book.state == "done" || book.state == "not-done"),
            _ => {}
        }

        UserBooksApiResponse::Ok(Json(BooksResponse { books }))
    }

    /// Ajoute un livre a la pile d'un utilisateur
    #[oai(path = "/api/users/:username/books", method = "post")]
    async fn add_book(
        &self,
        req: &poem::Request,
        #[oai(name = "username")] username: poem_openapi::param::Path<String>,
        body: Json<NewBook>,
    ) -> Result<AddBookApiResponse, poem::Error> {
        let username = username.0.trim().to_string();

        let Some(token) = bearer_token(req) else {
            warn!(username = %username, "ajout refuse : non authentifie");
            return Ok(AddBookApiResponse::Unauthorized);
        };
        let Some(session_user) = validate_token(&token).map(|(username, _)| username) else {
            warn!(username = %username, "ajout refuse : jeton invalide ou expire");
            return Ok(AddBookApiResponse::Unauthorized);
        };
        if session_user != username {
            warn!(username = %username, session = %session_user, "ajout refuse : session d'un autre utilisateur");
            return Ok(AddBookApiResponse::Forbidden);
        }

        let mut book = body.0;
        book.label = book.label.trim().to_string();
        book.added_date = book.added_date.trim().to_string();
        book.state = book.state.trim().to_lowercase();

        if book.label.is_empty() {
            return Err(poem::Error::from_string(
                "Label is required.",
                poem::http::StatusCode::BAD_REQUEST,
            ));
        }
        if !matches!(book.state.as_str(), "to-read" | "reading" | "done" | "not-done") {
            return Err(poem::Error::from_string(
                "Unknown reading state.",
                poem::http::StatusCode::BAD_REQUEST,
            ));
        }
        if book.added_date.is_empty() {
            return Err(poem::Error::from_string(
                "Added date is required.",
                poem::http::StatusCode::BAD_REQUEST,
            ));
        }

        add_user_book(&username, book)?;

        Ok(AddBookApiResponse::Ok(Json(BooksResponse {
            books: read_user_books(&username),
        })))
    }

    /// Theme d'affichage de l'utilisateur
    #[oai(path = "/api/users/:username/theme", method = "get")]
    async fn user_theme(
        &self,
        req: &poem::Request,
        #[oai(name = "username")] username: poem_openapi::param::Path<String>,
    ) -> UserThemeApiResponse {
        let username = username.0.trim().to_string();

        let Some(token) = bearer_token(req) else {
            warn!(username = %username, "acces au theme refuse : non authentifie");
            return UserThemeApiResponse::Unauthorized;
        };
        let Some(session_user) = validate_token(&token).map(|(username, _)| username) else {
            warn!(username = %username, "acces au theme refuse : jeton invalide ou expire");
            return UserThemeApiResponse::Unauthorized;
        };

        if session_user != username {
            warn!(username = %username, session = %session_user, "acces au theme refuse : session d'un autre utilisateur");
            return UserThemeApiResponse::Forbidden;
        }

        UserThemeApiResponse::Ok(Json(ThemeResponse {
            theme: read_user_theme(&username),
        }))
    }

    /// Met a jour le theme d'affichage de l'utilisateur
    #[oai(path = "/api/users/:username/theme", method = "put")]
    async fn update_user_theme(
        &self,
        req: &poem::Request,
        #[oai(name = "username")] username: poem_openapi::param::Path<String>,
        body: Json<ThemeUpdate>,
    ) -> Result<UserThemeApiResponse, poem::Error> {
        let username = username.0.trim().to_string();

        let Some(token) = bearer_token(req) else {
            warn!(username = %username, "mise a jour du theme refusee : non authentifie");
            return Ok(UserThemeApiResponse::Unauthorized);
        };
        let Some(session_user) = validate_token(&token).map(|(username, _)| username) else {
            warn!(username = %username, "mise a jour du theme refusee : jeton invalide ou expire");
            return Ok(UserThemeApiResponse::Unauthorized);
        };

        if session_user != username {
            warn!(username = %username, session = %session_user, "mise a jour du theme refusee : session d'un autre utilisateur");
            return Ok(UserThemeApiResponse::Forbidden);
        }

        let theme = body.0.theme.trim().to_lowercase();
        if !is_known_theme(&theme) {
            return Err(poem::Error::from_string(
                "Unknown theme.",
                poem::http::StatusCode::BAD_REQUEST,
            ));
        }

        write_user_theme(&username, &theme)?;

        Ok(UserThemeApiResponse::Ok(Json(ThemeResponse { theme })))
    }

    /// Creation d'un compte utilisateur (mot de passe hache en argon2id)
    #[oai(path = "/api/users/signin", method = "post")]
    async fn signin(&self, body: Json<Credentials>) -> Result<SigninApiResponse, poem::Error> {
        if !read_features().signin {
            warn!("signin refuse : creation de compte desactivee");
            return Err(poem::Error::from_string(
                "Signin is disabled.",
                poem::http::StatusCode::FORBIDDEN,
            ));
        }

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
        authenticate(body.0)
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

    let purged_tokens = purge_expired_tokens();
    info!(purged = purged_tokens, "jetons expires purges");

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
