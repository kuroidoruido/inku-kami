# inku-kami-backend

API du projet Inku Kami, écrite en Rust avec [Poem](https://github.com/poem-web/poem).

## Lancement

```bash
cargo run
```

Le serveur écoute sur `http://127.0.0.1:8000`.

## Endpoints

| Méthode | Chemin          | Réponse                              |
| ------- | --------------- | ------------------------------------ |
| GET     | `/api/health`   | `{"status":"READY","version":"0.1.0"}` |
| GET     | `/api.json`     | Spécification OpenAPI 3.0 (JSON)     |
| GET     | `/docs`         | Swagger UI                           |

Ouvrez [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) pour explorer l'API.

## OpenAPI

La spécification est générée automatiquement par [`poem-openapi`](https://github.com/poem-web/poem) à partir des dérivés `#[OpenApi]` et `#[derive(Object)]`. Ajoutez un nouveau endpoint en déclarant une méthode dans l'impl `Api` :

```rust
#[OpenApi]
impl Api {
    /// Sante du service
    #[oai(path = "/api/health", method = "get")]
    async fn health(&self) -> Json<HealthResponse> { /* ... */ }
}
```
