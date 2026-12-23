# NOVA NEXT — participant profile model

**Status:** user-approved product rules; implementation specification only.  
**Date:** 2026-12-23

This document defines the participant profile fields and access boundaries for NOVA NEXT. It does not claim that Firebase, authentication, storage, or authorization is already deployed.

## 1. Identity

- `member_id`: permanent internal identifier; never derived from a nickname.
- `member_code`: permanent NOVA participant code.
- `current_nickname`: the participant's current in-game nickname.
- Do not maintain a profile nickname-history table or expose previous nicknames. A nickname change updates `current_nickname`.
- Historical source snapshots on old contribution/event records are separate immutable event facts. They must not be used as a participant nickname-history feature or as the primary identity key.

## 2. Profile fields

| Field | Purpose | Notes |
|---|---|---|
| `member_id` | Stable identity | Internal, immutable |
| `member_code` | Human-readable NOVA code | Stable |
| `current_nickname` | Current nickname | Only nickname kept in the profile |
| `joined_at` | Date of joining NOVA | Not the account creation date |
| `public_bio` | Profile description | Editing restricted to administrators; publication visibility still requires an explicit product decision |
| `game_phone_number` | In-game phone number | Private field |
| `photo_storage_path` | Storage object reference | Optional; image bytes stored outside the profile document |
| `photo_visibility` | Whether the photo may appear publicly | Default: private |
| `photo_consent_at` | Time public-display consent was given | Separate from upload |
| `photo_updated_at` | Last photo update | Supports replacement/audit |
| `status` | Active / temporarily inactive / archived | Controlled field |
| `created_at`, `updated_at` | Record timestamps | System-managed |

## 3. Access matrix

| Data / action | Participant (own profile) | Administrator | Public visitor |
|---|---:|---:|---:|
| Current nickname | Read | Read / edit | Read |
| Nickname history | Not stored | Not stored | Not available |
| Join date | Read | Read / edit | No access |
| Profile description | Read | Read / edit | Only if later approved for publication |
| Game phone number | Read | Read / edit | No access |
| Own photo upload / replacement | Allowed | Moderation / hide | No access to private photo |
| Public photo display | Only with explicit consent | Can moderate / hide | Only when consent and public visibility are both set |
| Internal status and notes | No access | Read / edit | No access |

## 4. Security requirements

- A participant may read only their own private profile fields.
- A participant must not be able to edit `public_bio`, `joined_at`, `game_phone_number`, status, permissions, or administrator notes.
- A participant may update only explicitly permitted self-service fields, such as their current nickname and photo, subject to validation and policy.
- Administrators may read and edit participant records according to their assigned permissions.
- Public pages must use a deliberately limited public projection. Never expose the private profile document directly.
- Game phone number and join date must never be included in public API responses, page HTML, client-side bundles, or public search indexes.
- Photo upload consent and public-display consent are separate. A photo upload alone does not authorize public display.
- Authorization must be enforced server-side and by database security rules; hiding controls in the interface is not security.

## 5. Architecture boundary

The approved target is Firebase Authentication, Cloud Firestore, Cloud Storage, and server-verified privileged operations. The existing Supabase SQL/admin prototype is a reference artifact only; it must not be treated as the production data model or connected to real participant data.

Before implementation, translate this specification into Firebase document structure, Storage paths/rules, Firestore rules, server-side role checks, and automated tests for anonymous, participant, and administrator access.

## 6. Open product decision

The public visibility of `public_bio` is not yet approved. The administrator-only editing rule is approved; publication visibility remains undecided until explicitly confirmed.
