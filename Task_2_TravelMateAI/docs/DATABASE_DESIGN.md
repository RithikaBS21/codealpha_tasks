# TravelMate AI — Database Design

## 1. Storage Strategy

TravelMate AI uses a clean two-stage storage architecture (`backend/app/database.py` and `backend/app/models/entities.py`):
- **Seed Dataset (`backend/data/faqs.json`):** Stores the initial curated 208 travel FAQs in version-controlled JSON.
- **Managed Runtime Database (`SQLite` + `SQLAlchemy`):** On first startup, `init_database()` populates the `faqs` table from `faqs.json` if empty. Afterward, SQLite acts as the single authoritative source of truth for FAQs, query analytics, user feedback, unanswered queries, and administrator credentials. All database queries use SQLAlchemy parameterized ORM statements to protect against SQL injection.

## 2. Schema Tables

### `faqs`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `String(32)` | Primary key (e.g., `FAQ001`) |
| `category` | `String(120)` | Indexed, not null |
| `question` | `Text` | Primary question, not null |
| `alternative_questions` | `JSON` | List of alternate question phrasings |
| `answer` | `Text` | Retrieved answer text |
| `keywords` | `JSON` | List of topic keywords |
| `source_url` | `String(500)` | Nullable official citation URL |
| `jurisdiction` | `String(120)` | Default `"General"` (`India`, `India / International`, etc.) |
| `verification_status` | `String(32)` | Indexed: `pending`, `verified`, `needs_review` |
| `last_verified` | `String(32)` | Nullable ISO date string (`YYYY-MM-DD`) |
| `related_faq_ids` | `JSON` | List of related FAQ IDs |
| `created_at` | `DateTime(tz)` | UTC timestamp |
| `updated_at` | `DateTime(tz)` | UTC timestamp auto-updated |

### `query_analytics`
Stores anonymized retrieval metrics (never written when `privacy_mode=true`; never stores raw user text).
- `id` (`Integer`, PK), `timestamp` (`DateTime`, indexed), `matched_faq_id` (`String(32)`, indexed, nullable), `similarity_score` (`Float`), `match_status` (`String(24)`, indexed: `high` / `moderate` / `low`), `category` (`String(120)`, indexed, nullable), `response_time_ms` (`Float`).

### `feedback`
- `id` (`Integer`, PK), `faq_id` (`String(32)`, indexed, nullable), `rating` (`String(16)`, indexed: `up` / `down`), `comment` (`Text`, nullable), `timestamp` (`DateTime`, indexed).

### `unanswered_questions`
- `id` (`Integer`, PK), `question` (`Text`), `similarity_score` (`Float`), `timestamp` (`DateTime`, indexed), `review_status` (`String(24)`, indexed: `pending` / `resolved` / `dismissed`).

### `admin_users`
- `id` (`Integer`, PK), `username` (`String(80)`, unique, indexed), `password_hash` (`String(256)` — salted `scrypt$<salt_hex>$<hash_hex>`, never plaintext), `created_at` (`DateTime`).
