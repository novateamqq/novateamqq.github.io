# NOVA NEXT — participant profile model

**Status:** user-approved product rules; platform-neutral implementation specification.  
**Date:** 2026-12-24

This document defines participant and guest profile fields, access boundaries, and lifecycle rules for NOVA NEXT. It does not select or claim deployment of any database, authentication, storage, or server platform.

## 1. Identity

- `member_id`: permanent internal identifier for a NOVA member; never derived from a nickname.
- Guests are registered contacts/friends who are not NOVA members. They have a separate `guest` role and must not receive member status, member permissions, or access to member-only workflows merely by having a profile.
- Guest identity must also use a stable internal identifier, separate from a mutable nickname or display name.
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
| `admin_contact_method` | Preferred contact channel for administrators (e.g. Telegram, Discord, or another approved method) | Optional; private to the participant and administrators |
| `admin_contact_value` | Contact handle/address supplied by the participant | Optional; private to the participant and administrators |
| `photo_storage_path` | Authenticated profile photo storage reference | Optional; managed by administrators; visible only inside authenticated profile views; image bytes stored outside the profile document |
| `photo_updated_at` | Last photo update | Supports replacement/audit |
| `status` | Active / deactivated / removed | Lifecycle state; see section 5 |
| `created_at`, `updated_at` | Record timestamps | System-managed |

## 3. Access matrix

The system has separate authenticated roles: NOVA member, guest, and administrator. Authentication alone does not grant NOVA membership.

| Data / action | Guest (own profile) | Guest viewing NOVA members | NOVA member viewing members | NOVA member viewing guests | Administrator | Unauthenticated visitor |
|---|---:|---:|---:|---:|---:|---:|
| Own profile | Read | — | Read | Read | Read / edit | No access |
| Other NOVA member profiles | No access | No access | Read | — | Read / edit | No access |
| Guest profiles | No access to other guests by default | — | Read | Read | Read / edit | No access |
| Current nickname / display name | Own only | No access | Read | Read | Read / edit | No access |
| Nickname history | No access | No access | No access by default | No access by default | Read | No access |
| Private fields (game phone, admin contact, join date) | Own fields only | No access | Own fields only | Own fields only | Read / edit according to permissions | No access |
| Character selection and unlocked appearance | Own guest avatar only, if enabled | No access | Own member avatar | No access to edit another person's avatar | Allowed | No access |
| Profile photo management | No access | No access | No access | No access | Allowed | No access |
| Internal status and notes | No access | No access | No access | No access | Read / edit | No access |

Guest-to-guest profile visibility is not approved; default must be deny until explicitly decided otherwise. Guests may view the NOVA artifact catalogue and artifact details, subject to the safeguards in section 4.

## 4. Security requirements

- Member and guest profiles are not public. A visitor who has not signed in must not be able to view or retrieve any profile.
- After successful authentication, a NOVA member may view NOVA member profiles and guest profiles. A guest may view only their own profile and must not be able to view, enumerate, search for, or retrieve NOVA member profiles or member lists.
- Guests may browse the NOVA artifact catalogue and actively explore individual artifacts: inspect their appearance, animations, descriptions, lore, characteristics, and other discovery content made available in the guest experience. This is read-only discovery access, not membership access.
- Artifact exploration may include interactive presentation (for example, rotating/zooming a model, revealing public description layers, or examining visual details) provided it does not grant ownership, unlock member rewards, or change persistent artifact data.
- Guest artifact views must not reveal the identity of a NOVA member to whom an artifact is assigned, links to that member's profile, private assignment history, internal notes, hidden admin-only data, or other member-only information. If an artifact display normally includes its owner's identity, the guest projection must omit or anonymize that association.
- Guests must not be able to claim, assign, transfer, edit, delete, or administer artifacts, or access member-only task queues, internal rankings, member rosters, internal artifact administration, or other NOVA operational functions.
- A guest profile may be visible to its owner, administrators, and authenticated NOVA members. Other guests must not see it unless a future explicit decision grants guest-to-guest visibility.
- Administrators have profile administration access according to assigned permissions.
- A participant may read only their own private fields, even though other authenticated participants can view the general profile.
- A participant must not be able to edit `profile_description`, `joined_at`, status, permissions, or administrator notes.
- A participant may add, update, or remove their own `game_phone_number`. This field remains private: only its owner and administrators may read it.
- A participant may optionally provide, update, or remove a contact method and contact value specifically for communication with NOVA administrators (for example, a Telegram handle or another supported contact channel). These details are separate from the in-game phone number and are readable only by the participant and administrators; other participants and unauthenticated visitors must not receive them.
- The interface must explain that the contact is provided for administrator communication, must not imply that it is required, and must not publish it in participant-facing profile views, public pages, page metadata, or search indexes.
- A participant may submit a new current in-game nickname themselves. The system must validate it, check uniqueness according to NOVA nickname rules, and update the current nickname without changing the permanent `member_id` or `member_code`.
- Every successful nickname change must automatically append the previous nickname, the new nickname, and the change timestamp to the administrative nickname history. Participants cannot edit or delete nickname-history entries; administrators can view the full history.
- A participant may update explicitly permitted self-service fields: their current nickname, own in-game phone number, administrator contact details, and their selected character appearance within the items unlocked for them under NOVA's approved unlock rules. A participant cannot upload, replace, or remove the administrator-managed profile photo.
- Administrators may read and edit participant records according to their assigned permissions.
- Authenticated profile views must use deliberately limited role-specific projections. Never expose a private profile document directly to another user.
- Enforce asymmetric visibility in trusted server-side authorization and database/storage rules, not only by hiding links or filtering the interface. A guest must not be able to bypass the restriction by guessing a profile ID, calling an API directly, changing a URL, or querying a collection.
- Guest accounts and guest profiles must remain distinct from NOVA membership. Promotion from guest to NOVA member is a separate administrator-controlled membership action with explicit role change and audit record.
- No profile data may be returned to unauthenticated requests or included in publicly crawlable pages, metadata, page HTML, or search indexes. A `noindex` directive is only supplementary; authentication and server-side authorization are mandatory.
- Game phone number and join date must never be included in public API responses, page HTML, client-side bundles, or public search indexes.
- The public profile photo is managed only by administrators. A participant cannot upload, replace, or remove this photo. An administrator may add, replace, remove, or moderate it.
- The profile photo may be shown only inside authenticated NOVA profiles to signed-in participants and administrators. It must never be exposed on an unauthenticated/public page or public API. The profile's authentication boundary also applies to image delivery; an unguessable Storage URL alone is not an access-control strategy.
- Photo processing must happen before upload: validate that the file is a supported raster image, decode it, correct orientation, resize it to a configured maximum dimension, and compress it to an efficient web format (prefer WebP, with JPEG fallback where needed). Generate a smaller profile-thumbnail variant as well if the interface needs one.
- Upload only optimized output files to Cloud Storage, not the original full-resolution photo. Strip EXIF and other metadata, including embedded GPS location. Reject unsupported, corrupt, or oversized input files and enforce output size/dimension limits.
- Image optimization improves speed and reduces data use, but it is not a security boundary: validate file type, dimensions, size, and administrator authorization again on the trusted upload/backend path. Use randomized storage object names and prevent executable or HTML content from being served as an image.
- Do not assume every browser can decode HEIC/HEIF. If that format is accepted, provide a reliable conversion path or a clear unsupported-format message.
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
- Guest-to-guest profile visibility is not approved; default is deny.
- Guests may browse and actively explore the artifact catalogue and public artifact details in read-only mode, without seeing member identities or private artifact assignment data. Interactive inspection does not grant ownership, rewards, or the ability to alter persistent artifact data.
- The exact guest profile fields and whether guests can select a limited character/avatar appearance remain to be designed. The approved access direction is: guest sees own profile; administrators and authenticated NOVA members can see guest profiles; guests cannot see NOVA member profiles.
- Public presentation of a voluntarily deactivated participant's historical record is not yet decided. Unauthenticated visitors have no access to player profiles in any case.

## 8. Administrator-managed profile photo

The profile photo is separate from the catalog-based character avatar and its customizable appearance.

- Only an administrator may add, replace, remove, or moderate the profile photo.
- A participant cannot upload, replace, or remove the profile photo.
- The photo is visible only inside authenticated NOVA profiles to signed-in participants and administrators.
- If image files are uploaded by administrators, optimize them before upload: validate and decode, correct orientation, remove EXIF and other metadata, resize, and compress. Store image bytes in Cloud Storage and references/metadata in Firestore.
- Validate file type, dimensions, size, and administrator authorization on the trusted upload/backend path. An unguessable Storage URL alone is not access control.

## 9. Catalog-based character avatar and appearance

The character avatar is a separate, layered visual identity assembled from NOVA-approved catalog assets. It is not an arbitrary uploaded profile photo.

- A participant selects a base character from the approved NOVA character catalog.
- The participant may customize that character using only appearance items currently unlocked for them under NOVA's approved unlock rules, subject to compatibility rules defined by the avatar system.
- The participant may change the combination of unlocked appearance items without losing previously earned achievements or unlock history.
- An administrator may change the selected character and any appearance items on the participant's behalf, including when the participant asks verbally rather than submitting an in-app request.
- Administrative changes must be recorded in a restricted audit history with the administrator, timestamp, and changed character/appearance values. A verbal request does not remove the requirement to record the administrator action.
- The exact unlock conditions for appearance items (rank, achievements, or a combination) remain to be defined in the separate avatar-system specification. Unlocks do not automatically force one specific appearance.
- The detailed catalog, item slots, compatibility rules, unlock conditions, and behavior after rank changes must be defined in a separate avatar-system specification before implementation.

### 9.1 Approved character universe

The approved visual direction is **human space explorers**. NOVA's character catalog will not mix human explorers with robots, monsters, or unrelated fantasy species as base characters.

The initial set of proposed specializations is:

- **Першопроходець** — explores unknown worlds; the universal explorer archetype.
- **Науковець** — studies signals, artifacts, and anomalies.
- **Інженер** — builds technology and maintains equipment.
- **Розвідник** — surveys unknown and potentially hazardous locations.
- **Пілот** — travels between planets and star systems.
- **Захисник** — protects expeditions and discoveries.
- **Археолог** — studies ancient civilizations and cosmic relics.
- **Навігатор** — charts routes through unexplored space.

These specializations are visual/personality directions, not participant ranks, mandatory gameplay classes, or permission levels. A player chooses the character they prefer; specialization does not restrict their participation or capabilities.

All base characters must share one coherent NOVA art direction. Individuality should come from character design, unlocked equipment and accessories, and separately displayed artifacts. The precise visual design and asset catalogue remain to be developed.


## 10. Role-based access acceptance scenarios

These scenarios are the minimum authorization test cases for the first working release. They must be tested against Firestore/Storage rules and trusted backend operations, not only against visible interface controls.

| Scenario | Expected result |
|---|---|
| Unauthenticated visitor opens a member or guest profile URL directly | Deny; no profile fields or photo bytes are returned |
| Unauthenticated visitor requests a profile document or profile image through a direct API/Storage request | Deny |
| Authenticated guest opens their own profile | Allow only their own permitted profile projection and private fields |
| Authenticated guest guesses a NOVA member ID or queries the member collection | Deny; no member profile, member list, or existence-sensitive data is disclosed |
| Authenticated guest searches for or opens another guest's profile | Deny by default |
| Authenticated guest opens the artifact catalogue and an artifact detail | Allow read-only catalogue and discovery content |
| Authenticated guest inspects an artifact currently assigned to a member | Allow public artifact details; omit member identity, profile link, assignment history, and internal notes |
| Authenticated guest attempts to claim, assign, transfer, edit, or delete an artifact | Deny, including direct API/backend requests |
| Authenticated NOVA member opens another member's profile | Allow general profile projection; deny private fields and nickname history |
| Authenticated NOVA member opens a guest profile | Allow the approved general guest-profile projection; deny private fields and management actions |
| Authenticated NOVA member tries to open another participant's game phone, admin contact, or join date | Deny |
| Authenticated NOVA member attempts to edit another person's nickname, avatar, profile photo, status, or permissions | Deny |
| Participant changes their own nickname | Allow only after validation and uniqueness check; preserve stable ID and append a protected history entry |
| Participant changes their own allowed appearance item | Allow only if the item is unlocked and compatible; do not change achievement or artifact ownership records |
| Administrator performs an action within their assigned permissions | Allow and write the required audit record |
| Guest is promoted to NOVA member by an authorized administrator | Change role only through the explicit audited promotion workflow; member access becomes available after the trusted role change |
| Removed participant attempts to sign in or use member functions | Deny participant access; the removal workflow must also revoke current artifact assignments and annul achievements as specified in section 5.2 |

**Release gate:** each scenario must have an automated allow/deny test, including direct document/API/Storage access attempts. A passing UI demonstration alone is not sufficient evidence of authorization.
