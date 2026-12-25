# Student X'Orb editorial CMS database proposal

**Status:** remediation proposal only. No SQL has been executed or connected to the live database. The SQL requires an offline PostgreSQL parser and staging validation before it is eligible for deployment.

## Verified live information and missing details

Supplied live inspection confirms `public.colleges`, `public.favourites`, `public.journeys`, and `public.settings`; RLS is enabled on all four. Supplied relationships are `favourites.college_id → colleges.id`, `favourites.user_id → auth.users.id`, and `journeys.user_id → auth.users.id`. The proposal does not alter those tables or policies.

Not supplied: full columns/types/defaults/nullability/primary keys; FK delete/update actions; policy expressions and target roles; index/constraint definitions; table/schema grants and default privileges; whether RLS is forced; complete deployed migration IDs; existence of other editorial objects; live PostgreSQL/CLI versions; and storage policy state. Checked-in migrations are not evidence of deployment. Obtain the complete live schema/history export before final review.

## ER diagram

```mermaid
erDiagram
  AUTH_USERS ||--o{ EDITORIAL_ROLE_ASSIGNMENTS : assigned
  AUTH_USERS ||--o{ EDITORIAL_ARTICLES : owns_or_creates
  AUTH_USERS ||--o| EDITORIAL_AUTHORS : optional_profile_link
  EDITORIAL_CATEGORIES o|--o{ EDITORIAL_ARTICLES : classifies
  EDITORIAL_AUTHORS o|--o{ EDITORIAL_ARTICLES : byline_profile
  EDITORIAL_ARTICLES ||--o{ EDITORIAL_ARTICLE_TAGS : tagged
  EDITORIAL_TAGS ||--o{ EDITORIAL_ARTICLE_TAGS : applied
  EDITORIAL_ARTICLES ||--o{ EDITORIAL_ARTICLE_REVISIONS : revisions
  EDITORIAL_ARTICLES ||--o{ EDITORIAL_ARTICLE_REVIEWS : reviews
  EDITORIAL_ARTICLES ||--o{ EDITORIAL_ACTIVITY_LOGS : audited
  EDITORIAL_ARTICLES ||--o{ EDITORIAL_REVALIDATION_OUTBOX : invalidations
```

`editorial_articles.id` is an internal UUID. `legacy_route_id` preserves `/articles/1`, `/articles/2`, and `/articles/3`. Those three legacy rows retain `slug = NULL`; no slugs are inferred. `byline`, `author_bio`, and exact `category_label` are preserved as text. Profile, owner, and category relation IDs stay null unless verified. New articles require a valid slug in both the application and `editorial_create_article`.

## Schema, constraints, and indexes

The additive SQL adds role assignments; categories; author profiles; articles; tags and join rows; revisions; reviews; media metadata; activity records; and a durable revalidation outbox. It uses `auth.users` for account references and does not modify `auth.users`.

- Status is constrained to `draft`, `in_review`, `approved`, `scheduled`, `published`, or `archived`, with a `draft` default.
- `version` increments for every mutation and provides optimistic concurrency. `content_version` increments only on content edits and binds review approval to the reviewed content.
- Article/revision/content versions must be positive; rejected reviews require a nonblank comment; scheduled rows require `scheduled_at`; tags/categories require a valid non-null slug.
- Slug uniqueness is case-insensitive and partial for non-null values. Null is reserved for legacy routes. Public author profiles default private (`is_public=false`) and require explicit editorial publication.
- History/tag/outbox FKs restrict deletion; category/author profile FKs set null; user actor/ownership FKs set null, except role assignment removal cascades with account deletion.
- Indexes cover role lookup, public publication, status/update, owner/status, category/publication, schedules, slugs, history timelines/actors, article creator/profile FKs, media uploader, activity lookups, and pending outbox delivery.
- Article RPCs update `updated_at` on every edit/transition. Category/author timestamps have no trigger and those tables have no app write grants in this foundation; future management APIs must update them consistently and audit changes.

## Role and permission matrix

| Capability | Author | Reviewer | Editor | Editor-in-Chief | Administrator | Super Admin |
|---|---:|---:|---:|---:|---:|---:|
| Read published | Yes | Yes | Yes | Yes | Yes | Yes |
| Read own drafts | Yes | No | Yes | Yes | Yes | Yes |
| Edit | Own draft | No | Drafts | Drafts | Drafts | Drafts |
| Submit for review | Own draft | No | Yes | Yes | Yes | Yes |
| Approve/reject | No | Yes | Yes | Yes | Yes | Yes |
| Publish/schedule/unpublish/archive/return-to-draft | No | No | No | Yes | Yes | Yes |
| Assign roles | No | No | No | No | Editor/Reviewer/Author | Any |
| Read activity log | No | No | No | No | Yes | Yes |

**Self-review is prohibited for every role**, including administrators. A person who owns an article cannot approve or reject it even if also assigned Reviewer or Administrator. In-review articles cannot be content-edited; a reviewer/editor must reject with a comment before edits resume. Publishing requires an approval decision for the current `content_version`.

## Public data and RLS

All new base tables have RLS enabled. Anonymous reads of articles/authors/article tags use only `editorial_public_articles`, `editorial_public_authors`, and `editorial_public_article_tags`. The article view filters explicitly to `status='published'`; it returns editorial fields and public route fields only, with no internal article UUID, owner, creator, scheduled time, version, or account identifier. The author view returns only `display_name`, `biography`, and `profile_image_url` for `is_public=true`, with no author UUID or account identifier. The tag view returns `legacy_route_id`, article slug, and tag slug/name only for published articles; it has no internal article/tag UUID, ownership, creator, account, or version fields. These views use PostgreSQL's default owner-context semantics (`security_invoker=false`) plus `security_barrier=true`: the trusted migration owner must retain required base-table access, and the view owner executes the underlying query. `security_barrier` is not access control. Only the explicit view projections are granted to `anon`; `authenticated` receives those views and editorial reads, while anon/authenticated/service_role have no base article/author/article-tag grants from this migration. Verify effective grants, view owner, and deployed PostgreSQL view semantics during staging.

Authenticated RLS limits article reads to editorial roles, an author's own rows, and reviewers' in-review rows. Revisions and reviews are visible to authorized editors, article owners, and reviewers while the story is in review. Activity logs are Admin/Super Admin read-only. There are no direct application writes to articles, history, logs, roles, media, or outbox. SQL RPCs verify `auth.uid()`, role, ownership, transition, and expected version. RPC failures roll back all related writes. The service-role secret remains server-only; server worker endpoints must authenticate their caller and never return the key.

## Transactional operations in the migration

- `editorial_create_article(payload)`: requires an authoring role, validates a nonempty title and valid slug, forces Draft and caller ownership, then inserts initial revision and activity in the same transaction. Author-only users need an account-linked profile; the RPC takes their byline/biography from that profile and does not let them select another profile. Editors may assign verified profiles.
- `editorial_update_article(id, expected_version, payload)`: locks row, rejects stale version, permits Authors to edit their own drafts and editorial roles to edit drafts, excludes status/owner/version fields, increments both versions, and writes revision/activity atomically. Rich HTML must be sanitized in the server application before RPC.
- `editorial_transition_article(...)`: locks row and verifies expected version, allowed role and state transition; rejects self-review; requires rejection comment; checks submitted/approved event against current content version; writes status, review event, revision, and activity atomically. Includes submit, approve, reject, publish, schedule, unpublish, unschedule, archive, restore, and return-to-draft for approved/scheduled/published items.
- `editorial_import_legacy_article(route_id, payload)`: Super Admin only; accepts only string IDs `1`, `2`, and `3`, explicit published status, the complete expected set of source fields and allowed optional fields, valid JSON types, and no unknown keys. It requires payload ID to match route ID, rejects nonempty slugs and untrimmed title values, maps every original field, leaves slug/profile/owner/published timestamp null, and copies a source publication date only when supplied. Identical duplicate imports return the existing row without inserting; conflicting data fails.
- `editorial_assign_role(...)`: Super Admin may assign any listed role; Administrator may assign/remove Editor, Reviewer, or Author. It validates actor permissions, target account existence, role name, and non-null target/operation. Assignment and removal take the same transaction-level advisory lock before authorization and mutation; the last Super Admin cannot be removed. Role change and activity event share the transaction.
- `editorial_publish_due_articles(limit)`: service-role JWT only; locks due scheduled rows using `SKIP LOCKED`, verifies latest approval/content version, publishes once, and adds revision/activity/outbox rows atomically.
- `editorial_claim_revalidation_events` and `editorial_complete_revalidation_event`: service-role JWT only; claims use a random lease token and expiry, with a maximum of eight attempts. Completion requires the current unexpired lease token; stale/double completion fails. Failed final attempts and exhausted expired leases become dead letters.

Every SECURITY DEFINER function sets `search_path=pg_catalog` and schema-qualifies application/auth objects. `has_editorial_role` is the sole helper executable by anon/authenticated, and it evaluates only the caller's roles; mutation RPCs are granted only to authenticated and enforce `auth.uid()` plus role/ownership checks. Worker RPCs are granted only to service_role and check `auth.role()='service_role'`; ordinary authenticated callers have no EXECUTE grant. The internal history helper has no application-role EXECUTE grant. This remains a design proposal until SQL parser and real-role staging tests pass.

## Scheduling, cache invalidation, and media

Publish, unpublish, archive, and import operations enqueue the homepage and affected article path in the same transaction. A server worker claims outbox entries with a lease token, calls the authenticated Next.js revalidation endpoint, then acknowledges success using the exact current token. Failed events retry with capped exponential backoff for at most eight claims; final failure and expired final leases are marked dead-lettered and excluded from automatic claims. Operations should alert on dead-letter count, inspect `last_error` and affected paths, repair the endpoint/configuration, then use an explicitly reviewed service-side recovery procedure to reset `attempts`, `next_attempt_at`, `dead_lettered_at`, and lease fields for a manual retry. There is no user-facing SQL recovery function in this migration. Delivery is at-least-once, so the endpoint must be idempotent.

A verified scheduler (protected server worker or hosted cron invoking the server endpoint) calls the due-publication RPC. The RPC uses row locks and conditional state checks; repeated/overlapping calls cannot publish the same row twice. The scheduling platform, endpoint authentication, and revalidation secret are not configured here.

The media table is metadata only. Before uploads are enabled, separately create a private Storage bucket, validate size and file signatures/MIME, randomize object keys, scan/transform as needed, apply Storage policies by role/ownership, define public derivative or signed-URL behavior, and handle deletion/orphans. No upload or Storage policy is claimed as implemented.

## Legacy import, idempotency, and rollback

The preflight expects exactly IDs `1`, `2`, `3` as strings, explicit `published`, all required source fields with valid types, only known optional fields (`slug`, `publicationDate`), no nonempty stored slug, valid date values, and no unmapped fields. It outputs route IDs, source field names, booleans, and canonical source checksums only. It performs no writes or database access. The database RPC rejects malformed/incomplete payloads; identical duplicate imports return the existing row without creating a duplicate, while conflicts fail.

Mapping: `id → legacy_route_id`; `title → title`; `category → category_label`; `author → byline`; `authorBio → author_bio`; `readTime → read_time`; `imageUrl → featured_image`; `excerpt → excerpt`; `content → body`; `status → published`. Keep slug, author profile, owner, and `published_at` null. Copy `publicationDate` only if present in the source; the current three rows have none. Keep the JSON files unchanged as backups.

The DDL is enclosed in a transaction with a short lock timeout. PostgreSQL transactional DDL should roll back all statements if a statement fails in the transaction. The migration is deliberately not idempotent: run once only after matching live migration history; after failure, inspect transaction state and catalogs before any retry. No destructive down migration is provided. Application rollback requires stopping writes or reconciling DB-only changes before switching to JSON.

## Supabase CLI migration filename

Repository history contains legacy eight-digit date prefixes and this proposal's 12-digit prefix; those are not proof of the installed CLI convention or deployed migration history. Supabase documents new names as `YYYYMMDDHHmmss_name.sql` (14 digits) in its [CLI migration reference](https://supabase.com/docs/reference/cli/supabase-migration-new). Propose `20261129000000_create_editorial_cms.sql`; it is unique among filenames currently present in this checkout. The live history is unknown, so this timestamp is provisional. After review and before any staging/deployment, inspect the target history and checkout files, confirm no collision, then perform an explicit `git mv supabase/migrations/202611280001_create_editorial_cms.sql supabase/migrations/20261129000000_create_editorial_cms.sql` and update references if any. Do not overwrite an existing file and do not infer deployed history from this repository. No rename has been performed.

## Staging-only validation still required

1. Parse/apply the SQL in a disposable Supabase staging project using the intended Postgres/CLI versions; force a statement failure and verify complete rollback.
2. Inspect resulting grants, views, RLS, policies, FKs, indexes, function ownership/execute rights, and default privileges. Confirm anon cannot query base article/author data or obtain owner, creator, account, or version fields.
3. Test each role with real JWTs: ownership, self-review rejection, invalid transitions, stale-version conflict, draft privacy, publisher authorization, role assignment boundaries, and history read scope.
4. Test create/edit/submit/reject/approve/publish/unpublish atomically, including author profile ownership and submission completeness. Inject history/outbox failures and confirm article changes roll back. Verify history is append-only for all application roles and direct service-role table DML is denied.
5. Dry-run/import all three records, compare all mapped fields/checksums and route IDs, confirm no slug/profile/owner/date was created, repeat import and verify no duplicates.
6. Confirm public views and existing URLs `/articles/1`, `/articles/2`, `/articles/3`; drafts and scheduled stories remain private.
7. Exercise overlapping schedule workers, lease expiry, exactly-once state transition, revalidation retry, unpublish/archive cache removal, and database/network errors.
8. Validate Storage bucket policies, file signature/size checks, and safe image delivery before any media feature ships.

## Repository risks that remain

Checked-in migrations have previously identified ordering/status/policy assumptions that may or may not exist in production; do not replay or edit them. The current app middleware reads `user_roles`, while this proposal uses `editorial_role_assignments`; app auth must be migrated or given a reviewed compatibility view before cutover. Current JSON persistence remains development-only. No staging or production validation is claimed.
