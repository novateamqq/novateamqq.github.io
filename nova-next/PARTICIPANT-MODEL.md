# NOVA NEXT — participant profile model

**Status:** user-approved product rules; implementation specification only.  
**Date:** 2026-12-23

This document defines the participant profile fields, access boundaries, and lifecycle rules for NOVA NEXT. It does not claim that Firebase, authentication, storage, or authorization is already deployed.

## 1. Identity

- `member_id`: permanent internal identifier; never derived from a nickname.
- `member_code`: permanent NOVA participant code.
- `current_nickname`: the participant's current in-game nickname.
- Nickname history is maintained as a separate administrative profile feature. Administrators must be able to see previous nicknames and the dates of changes.
- The participant-facing and public visibility of nickname history is not approved; do not expose it publicly by default.
- Historical nickname snapshots on old contribution/event records remain immutable facts of those events. They are separate from the profile nickname-history feature and must not be used as the primary identity key.

## 2. Profile fields

| Field | Purpose | Notes |
|---|---|---|
| `member_id` | Stable identity | Internal, immutable |
| `member_code` | Human-readable NOVA code | Stable |
| `current_nickname` | Current nickname | Current profile value |
| `nickname_history` | Previous nicknames and change dates | Visible to administrators |
| `joined_at` | Date of joining NOVA | Not the account creation date |
| `public_bio` | Profile description | Editing restricted to administrators; publication visibility still requires an explicit product decision |
| `game_phone_number` | In-game phone number | Private field |
| `photo_storage_path` | Storage object reference | Optional; image bytes stored outside the profile document |
| `photo_visibility` | Whether the photo may appear publicly | Default: private |
| `photo_consent_at` | Time public-display consent was given | Separate from upload |
| `photo_updated_at` | Last photo update | Supports replacement/audit |
| `status` | Active / deactivated / removed | Lifecycle state; see section 5 |
| `created_at`, `updated_at` | Record timestamps | System-managed |

## 3. Access matrix

| Data / action | Participant (own profile) | Other authenticated participant | Administrator | Unauthenticated visitor |
|---|---:|---:|---:|---:|
| Profile access | Read | Read | Read / edit | No access |
| Current nickname | Read | Read | Read / edit | No access |
| Nickname history | Not yet decided | No access by default | Read | No access |
| Join date | Read | No access | Read / edit | No access |
| Profile description | Read | Read | Read / edit | No access |
| Game phone number | Read | No access | Read / edit | No access |
| Own photo upload / replacement | Allowed | No access | Moderation / hide | No access |
| Internal status and notes | No access | No access | Read / edit | No access |

## 4. Security requirements

- Participant profiles are not public. A visitor who has not signed in must not be able to view or retrieve any player profile.
- After successful authentication, a participant may view player profiles; administrators have profile administration access.
- A participant may read only their own private fields, even though other authenticated participants can view the general profile.
- A participant must not be able to edit `public_bio`, `joined_at`, `game_phone_number`, status, permissions, or administrator notes.
- A participant may update only explicitly permitted self-service fields, such as their current nickname and photo, subject to validation and policy.
- Administrators may read and edit participant records according to their assigned permissions.
- Authenticated profile views must use a deliberately limited participant projection. Never expose the private profile document directly to another participant.
- No profile data may be returned to unauthenticated requests or included in publicly crawlable pages, metadata, page HTML, or search indexes. A `noindex` directive is only supplementary; authentication and server-side authorization are mandatory.
- Game phone number and join date must never be included in public API responses, page HTML, client-side bundles, or public search indexes.
- Photo upload consent and public-display consent are separate. A photo upload alone does not authorize public display.
- Authorization must be enforced server-side and by database security rules; hiding controls in the interface is not security.

## 5. Participant lifecycle

There are two distinct administrative outcomes. They must never be implemented as one generic delete/deactivate action.

### 5.1 Voluntary deactivation

Used when a participant leaves the game or stops participating voluntarily.

- Mark the participant as `deactivated`; do not delete their identity or event history.
- Preserve historical contributions, completed tasks, achievements, and artifact assignment history.
- Remove the participant from active rosters and active participation workflows.
- The same `member_id` can be reactivated later.
- Whether a deactivated participant's historical profile, achievements, or contributions remain visible publicly is still an open product decision. Do not erase or publish that history by assumption.

### 5.2 Removal from NOVA

Used when an administrator removes a participant for a rule violation.

The administrator action **“Вилучити з NOVA”** must apply these consequences:

1. Annul all achievements belonging to that participant.
2. Release every artifact currently assigned to that participant back into the free artifact pool. Those artifacts become available for assignment to other participants.
3. Remove the participant's appearances from all public site modules in one administrative action, including profile/dossier, Hall of Fame, Galaxy, rank/member lists, artifact displays, public search, and public API projections.
4. Revoke the participant's access to NOVA participant functions.
5. Record the administrative action, its actor, timestamp, and reason in a restricted audit record.

The operation must be designed as one consistent, repeat-safe administrative workflow. Public removal and access revocation must not depend on manually visiting each page or module.

This action does **not** mean automatically hard-deleting every historical database record. Keep only the minimum restricted records justified by operational and applicable legal requirements. A separate personal-data erasure request requires its own deletion/anonymization and retention process.

## 6. Architecture boundary

The approved target is Firebase Authentication, Cloud Firestore, Cloud Storage, and server-verified privileged operations. The existing Supabase SQL/admin prototype is a reference artifact only; it must not be treated as the production data model or connected to real participant data.

Before implementation, translate this specification into Firebase document structure, Storage paths/rules, Firestore rules, server-side role checks, a transactional removal workflow, and automated tests for anonymous, participant, and administrator access.

## 7. Open product decisions

- Participant-facing visibility of nickname history is not yet decided; administrators must be able to view the full history and change dates.
- Public presentation of a voluntarily deactivated participant's historical record is not yet decided. Unauthenticated visitors have no access to player profiles in any case.
