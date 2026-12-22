import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
  Deno.env.get("SUPABASE_ANON_KEY") ??
  "";

const allowedOrigins = new Set(
  (Deno.env.get("NOVA_ALLOWED_ORIGINS") ??
    "https://novateamqq.github.io,http://localhost:4173,http://127.0.0.1:4173")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
);

function corsHeaders(origin: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-request-id",
    "Vary": "Origin",
  };
  if (origin && allowedOrigins.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(data: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function routeFromUrl(url: URL): string {
  const marker = "/nova-api";
  const index = url.pathname.indexOf(marker);
  const raw = index >= 0 ? url.pathname.slice(index + marker.length) : url.pathname;
  return raw || "/";
}

function getUserToken(req: Request): string | null {
  const header = req.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  const value = await req.json().catch(() => null);
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function createUserScopedClient(token: string | null) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("Supabase environment is not configured.");
  }
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: {
      headers: token ? { Authorization: "Bearer " + token } : {},
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function requirePermission(
  supabase: ReturnType<typeof createUserScopedClient>,
  token: string | null,
  permission: string,
): Promise<{ ok: true; userId: string } | { ok: false; status: number; message: string }> {
  if (!token) {
    return { ok: false, status: 401, message: "Потрібен вхід адміністратора." };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) {
    return { ok: false, status: 401, message: "Сеанс недійсний або завершився." };
  }

  const { data: allowed, error: permissionError } = await supabase.rpc(
    "nova_has_permission",
    { permission_key: permission },
  );

  if (permissionError) {
    console.error("Permission check failed:", permissionError.message);
    return { ok: false, status: 500, message: "Не вдалося перевірити права доступу." };
  }
  if (allowed !== true) {
    return { ok: false, status: 403, message: "Недостатньо прав для цієї операції." };
  }
  return { ok: true, userId: userData.user.id };
}

type PublicRouteResult = {
  data: unknown;
  error: { message: string } | null;
  page?: {
    limit: number;
    hasMore: boolean;
    nextCursor: number | null;
  };
};

async function publicRoute(
  supabase: ReturnType<typeof createUserScopedClient>,
  route: string,
  searchParams: URLSearchParams,
): Promise<PublicRouteResult | null> {
  if (route === "/public/members") {
    return await supabase.from("nova_public_members")
      .select("*").order("member_code", { ascending: true }).limit(1000);
  }

  const memberMatch = route.match(/^\/public\/members\/([^/]+)$/);
  if (memberMatch) {
    return await supabase.from("nova_public_members")
      .select("*")
      .eq("member_code", decodeURIComponent(memberMatch[1]))
      .maybeSingle();
  }

  const dossierMatch = route.match(/^\/public\/member-dossiers\/([^/]+)$/);
  if (dossierMatch) {
    const memberCode = decodeURIComponent(dossierMatch[1]);
    const [memberResult, rankResult, awardResult, artifactResult, contributionResult] = await Promise.all([
      supabase.from("nova_public_members")
        .select("*")
        .eq("member_code", memberCode)
        .maybeSingle(),
      supabase.from("nova_public_rank_history")
        .select("*")
        .eq("member_code", memberCode)
        .order("assigned_at", { ascending: true })
        .limit(500),
      supabase.from("nova_public_member_awards")
        .select("*")
        .eq("member_code", memberCode)
        .order("granted_at", { ascending: false })
        .limit(500),
      supabase.from("nova_public_artifact_assignments")
        .select("*")
        .eq("member_code", memberCode)
        .order("assigned_at", { ascending: false })
        .limit(500),
      supabase.from("nova_public_contributions")
        .select("*")
        .eq("contributor_member_code", memberCode)
        .order("occurred_at", { ascending: false })
        .order("contribution_id", { ascending: false })
        .limit(500)
    ]);

    const failed = [memberResult, rankResult, awardResult, artifactResult, contributionResult]
      .find((result) => result.error);
    if (failed) return { data: null, error: { message: failed.error.message } };
    if (!memberResult.data) return { data: null, error: null };

    return {
      data: {
        member: memberResult.data,
        rank_history: rankResult.data || [],
        awards: awardResult.data || [],
        artifacts: artifactResult.data || [],
        contributions: contributionResult.data || []
      },
      error: null
    };
  }

  if (route === "/public/artifacts") {
    const requestedLimit = Number(searchParams.get("limit") || 100);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(200, Math.max(1, Math.trunc(requestedLimit)))
      : 100;
    const requestedCursor = Number(searchParams.get("cursor") || 0);
    const cursor = Number.isFinite(requestedCursor) ? Math.max(0, requestedCursor) : 0;
    let query = supabase.from("nova_public_artifacts")
      .select("*").order("catalog_order", { ascending: true }).limit(limit + 1);
    if (cursor > 0) query = query.gt("catalog_order", cursor);
    const result = await query;
    if (result.error) return result;
    const rows = result.data || [];
    const hasMore = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    return {
      data: pageRows,
      error: null,
      page: {
        limit,
        hasMore,
        nextCursor: hasMore && pageRows.length ? pageRows[pageRows.length - 1].catalog_order : null
      }
    };
  }

  const artifactMatch = route.match(/^\/public\/artifacts\/([^/]+)$/);
  if (artifactMatch) {
    return await supabase.from("nova_public_artifacts")
      .select("*")
      .eq("artifact_id", decodeURIComponent(artifactMatch[1]))
      .maybeSingle();
  }

  if (route === "/public/artifact-assignments") {
    return await supabase.from("nova_public_artifact_assignments")
      .select("*").order("assigned_at", { ascending: false }).limit(2000);
  }

  if (route === "/public/events") {
    return await supabase.from("nova_public_events")
      .select("*").order("starts_at", { ascending: true }).limit(500);
  }

  if (route === "/public/hall-contributions") {
    const requestedLimit = Number(searchParams.get("limit") || 200);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(200, Math.max(1, Math.trunc(requestedLimit)))
      : 200;
    const requestedOffset = Number(searchParams.get("offset") || 0);
    const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.trunc(requestedOffset)) : 0;
    let query = supabase.from("nova_public_contributions")
      .select("*")
      .order("occurred_at", { ascending: false })
      .order("contribution_id", { ascending: false })
      .range(offset, offset + limit);
    const result = await query;
    if (result.error) return result;
    const rows = result.data || [];
    const hasMore = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    return {
      data: pageRows,
      error: null,
      page: {
        limit,
        offset,
        hasMore,
        nextOffset: hasMore ? offset + limit : null
      }
    };
  }

  if (route === "/public/budget-summary") {
    return await supabase.from("nova_public_budget_summary").select("*");
  }

  if (route === "/public/journal") {
    return await supabase.from("nova_public_journal")
      .select("*").order("sort_order", { ascending: true })
      .order("published_at", { ascending: false }).limit(500);
  }

  return null;
}

async function adminRoute(
  supabase: ReturnType<typeof createUserScopedClient>,
  token: string | null,
  req: Request,
  route: string,
  origin: string | null,
): Promise<Response> {
  if (route === "/admin/dashboard" && req.method === "GET") {
    const auth = await requirePermission(supabase, token, "dashboard.read");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);

    const can = async (permission: string) => {
      const result = await supabase.rpc("nova_has_permission", { permission_key: permission });
      return !result.error && result.data === true;
    };

    const permissions = {
      members: await can("members.manage"),
      ranks: await can("ranks.manage"),
      artifacts: await can("artifacts.manage"),
      contributions: await can("contributions.manage"),
      events: await can("events.manage"),
      budget: await can("budget.manage"),
    };

    const counts: Record<string, number | null> = {
      members: null, artifacts: null, contributions: null, events: null, budgetEntries: null,
    };

    const queries = await Promise.all([
      permissions.members
        ? supabase.from("nova_members").select("member_id", { count: "exact", head: true })
        : Promise.resolve({ count: null, error: null }),
      permissions.artifacts
        ? supabase.from("nova_artifacts").select("artifact_id", { count: "exact", head: true })
        : Promise.resolve({ count: null, error: null }),
      permissions.contributions
        ? supabase.from("nova_contributions").select("contribution_id", { count: "exact", head: true })
        : Promise.resolve({ count: null, error: null }),
      permissions.events
        ? supabase.from("nova_events").select("event_id", { count: "exact", head: true })
        : Promise.resolve({ count: null, error: null }),
      permissions.budget
        ? supabase.from("nova_budget_entries").select("budget_entry_id", { count: "exact", head: true })
        : Promise.resolve({ count: null, error: null }),
    ]);

    const names = ["members", "artifacts", "contributions", "events", "budgetEntries"];
    for (let i = 0; i < names.length; i++) {
      if (queries[i].error) {
        console.error("Dashboard count failed:", names[i], queries[i].error.message);
        return json({ error: "Не вдалося завантажити адміністративну статистику." }, 500, origin);
      }
      counts[names[i]] = queries[i].count;
    }

    return json({ data: { counts, permissions } }, 200, origin);
  }


  if (route === "/admin/members" && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "members.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.nickname !== "string") {
      return json({ error: "Потрібно вказати нікнейм учасника." }, 400, origin);
    }
    const { data, error } = await supabase.rpc("nova_admin_create_member", {
      p_nickname: body.nickname,
      p_joined_at: typeof body.joinedAt === "string" && body.joinedAt ? body.joinedAt : null,
      p_public_bio: typeof body.publicBio === "string" ? body.publicBio : null,
      p_is_public: typeof body.isPublic === "boolean" ? body.isPublic : true
    });
    if (error) {
      console.error("Create member failed:", error.message);
      return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    }
    return json({ data: Array.isArray(data) ? data[0] : data }, 201, origin);
  }


  if (route === "/admin/ranks" && req.method === "GET") {
    const auth = await requirePermission(supabase, token, "ranks.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const result = await supabase.from("nova_ranks")
      .select("rank_code,rank_name,sort_order,description,is_active")
      .eq("is_active", true).order("sort_order", { ascending: true });
    if (result.error) return json({ error: "Не вдалося завантажити ранги." }, 500, origin);
    return json({ data: result.data }, 200, origin);
  }

  if (route === "/admin/members/search" && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "members.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);

    const rawBody = await req.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {};
    const canReadRanks = await supabase.rpc("nova_has_permission", { permission_key: "ranks.manage" });
    const rankJoin = !canReadRanks.error && canReadRanks.data === true
      ? ",nova_member_rank_history(rank_code,is_current,assigned_at,reason)"
      : "";
    let query = supabase.from("nova_members")
      .select("member_id,member_code,status,joined_at,public_bio,private_notes,is_public,created_at,updated_at,nova_member_nicknames(nickname,is_current,valid_from)" + rankJoin)
      .order("member_code", { ascending: true }).limit(500);

    if (body.status) query = query.eq("status", String(body.status));
    if (body.query) {
      const term = String(body.query).trim().slice(0, 80).replace(/[,%()]/g, " ");
      if (term) query = query.ilike("member_code", "%" + term + "%");
    }
    const result = await query;
    if (result.error) return json({ error: "Не вдалося завантажити учасників." }, 500, origin);
    return json({ data: result.data }, 200, origin);
  }



  const memberNicknameMatch = route.match(/^\/admin\/members\/([^/]+)\/nicknames$/);
  if (memberNicknameMatch && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "members.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.nickname !== "string" || typeof body.reason !== "string") {
      return json({ error: "Потрібні новий нікнейм і причина зміни." }, 400, origin);
    }
    const { data, error } = await supabase.rpc("nova_admin_change_nickname", {
      p_member_id: decodeURIComponent(memberNicknameMatch[1]),
      p_nickname: body.nickname,
      p_reason: body.reason
    });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data: { nickname_id: data } }, 201, origin);
  }

  const memberRankMatch = route.match(/^\/admin\/members\/([^/]+)\/ranks$/);
  if (memberRankMatch && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "ranks.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.rankCode !== "string" || typeof body.reason !== "string") {
      return json({ error: "Потрібні код рангу та причина рішення." }, 400, origin);
    }
    const { data, error } = await supabase.rpc("nova_admin_assign_rank", {
      p_member_id: decodeURIComponent(memberRankMatch[1]),
      p_rank_code: body.rankCode,
      p_reason: body.reason
    });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data: { rank_history_id: data } }, 201, origin);
  }

  const adminMemberMatch = route.match(/^\/admin\/members\/([^/]+)$/);
  if (adminMemberMatch && req.method === "GET") {
    const auth = await requirePermission(supabase, token, "members.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const memberId = decodeURIComponent(adminMemberMatch[1]);
    const canReadRanks = await supabase.rpc("nova_has_permission", { permission_key: "ranks.manage" });
    const rankJoin = !canReadRanks.error && canReadRanks.data === true
      ? ",nova_member_rank_history(rank_code,assigned_at,valid_until,is_current,decision_type,reason,rank_at_source)"
      : "";
    const result = await supabase.from("nova_members")
      .select("member_id,member_code,status,joined_at,public_bio,private_notes,is_public,created_at,updated_at,nova_member_nicknames(nickname,valid_from,valid_until,is_current)" + rankJoin)
      .eq("member_id", memberId)
      .maybeSingle();
    if (result.error) return json({ error: "Не вдалося завантажити досьє учасника." }, 500, origin);
    if (!result.data) return json({ error: "Учасника не знайдено." }, 404, origin);
    return json({ data: result.data }, 200, origin);
  }
  if (adminMemberMatch && req.method === "PATCH") {
    const auth = await requirePermission(supabase, token, "members.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.reason !== "string") {
      return json({ error: "Для зміни профілю потрібна причина." }, 400, origin);
    }
    const { reason, ...patch } = body;
    const { data, error } = await supabase.rpc("nova_admin_update_member", {
      p_member_id: decodeURIComponent(adminMemberMatch[1]),
      p_patch: patch,
      p_reason: reason
    });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data }, 200, origin);
  }


  if (route === "/admin/artifacts" && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "artifacts.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body) return json({ error: "Потрібні дані артефакту." }, 400, origin);
    const { data, error } = await supabase.rpc("nova_admin_create_artifact", { p_data: body });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data: { artifact_id: data } }, 201, origin);
  }

  if (route === "/admin/artifacts/search" && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "artifacts.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);

    const rawBody = await req.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === "object" && !Array.isArray(rawBody) ? rawBody : {};
    const requestedLimit = Number(body.limit || 60);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(200, Math.max(1, Math.trunc(requestedLimit)))
      : 60;
    const requestedCursor = Number(body.cursor || 0);
    const cursor = Number.isFinite(requestedCursor) ? Math.max(0, requestedCursor) : 0;
    let query = supabase.from("nova_artifacts").select("*")
      .order("catalog_order", { ascending: true }).limit(limit + 1);
    if (cursor > 0) query = query.gt("catalog_order", cursor);
    if (body.lifecycleState) query = query.eq("lifecycle_state", String(body.lifecycleState));
    if (body.query) {
      const term = String(body.query).trim().slice(0, 100).replace(/[^A-Za-z0-9А-Яа-яІіЇїЄєҐґ _-]/g, " ").trim();
      if (term) query = query.or("name.ilike.%"+term+"%,artifact_id.ilike.%"+term+"%");
    }
    const result = await query;
    if (result.error) return json({ error: "Не вдалося завантажити каталог артефактів." }, 500, origin);
    const rows = result.data || [];
    const hasMore = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    return json({
      data: pageRows,
      page: {
        limit,
        hasMore,
        nextCursor: hasMore && pageRows.length ? pageRows[pageRows.length - 1].catalog_order : null
      }
    }, 200, origin);
  }



  const artifactAssignmentMatch = route.match(/^\/admin\/artifacts\/([^/]+)\/assignments$/);
  if (artifactAssignmentMatch && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "artifacts.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.memberId !== "string" || typeof body.assignmentPath !== "string") {
      return json({ error: "Потрібні учасник і шлях призначення." }, 400, origin);
    }
    const { data, error } = await supabase.rpc("nova_admin_assign_artifact", {
      p_artifact_id: decodeURIComponent(artifactAssignmentMatch[1]),
      p_member_id: body.memberId,
      p_assignment_path: body.assignmentPath,
      p_reason: typeof body.reason === "string" ? body.reason : null,
      p_legacy_nickname_snapshot: typeof body.legacyNicknameSnapshot === "string" ? body.legacyNicknameSnapshot : null
    });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data: { assignment_id: data } }, 201, origin);
  }

  const adminArtifactMatch = route.match(/^\/admin\/artifacts\/([^/]+)$/);
  if (adminArtifactMatch && req.method === "GET") {
    const auth = await requirePermission(supabase, token, "artifacts.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const artifactId = decodeURIComponent(adminArtifactMatch[1]);
    const result = await supabase.from("nova_artifacts")
      .select("*,nova_artifact_tags(tag,tag_kind),nova_artifact_versions(version_number,snapshot,change_reason,changed_at),nova_artifact_assignments(assignment_id,member_id,assignment_path,assignment_status,assigned_at,ended_at,reason,legacy_nickname_snapshot)")
      .eq("artifact_id", artifactId)
      .maybeSingle();
    if (result.error) return json({ error: "Не вдалося завантажити артефакт." }, 500, origin);
    if (!result.data) return json({ error: "Артефакт не знайдено." }, 404, origin);
    return json({ data: result.data }, 200, origin);
  }
  if (adminArtifactMatch && req.method === "PATCH") {
    const auth = await requirePermission(supabase, token, "artifacts.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.reason !== "string") {
      return json({ error: "Для зміни артефакту потрібна причина." }, 400, origin);
    }
    const { reason, ...patch } = body;
    const { data, error } = await supabase.rpc("nova_admin_update_artifact", {
      p_artifact_id: decodeURIComponent(adminArtifactMatch[1]),
      p_patch: patch,
      p_reason: reason
    });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data }, 200, origin);
  }




  if (route === "/admin/contributions/search" && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "contributions.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    const filters = body || {};
    let query = supabase.from("nova_contributions")
      .select("contribution_id,member_id,category_key,category_label_snapshot,recipient_member_id,recipient_nickname_snapshot,destination,amount,currency_code,quantity,unit_label,occurred_at,description,status,rank_at_time,legacy_nickname_snapshot")
      .order("occurred_at", { ascending: false }).limit(500);
    if (typeof filters.status === "string" && filters.status) query = query.eq("status", filters.status);
    if (typeof filters.categoryKey === "string" && filters.categoryKey) query = query.eq("category_key", filters.categoryKey);
    if (typeof filters.memberId === "string" && filters.memberId) query = query.eq("member_id", filters.memberId);
    const result = await query;
    if (result.error) return json({ error: "Не вдалося завантажити внески." }, 500, origin);
    return json({ data: result.data }, 200, origin);
  }

  if (route === "/admin/contributions/categories" && req.method === "GET") {
    const auth = await requirePermission(supabase, token, "contributions.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const result = await supabase.from("nova_contribution_categories")
      .select("category_key,label,description,unit_kind,is_active,sort_order")
      .order("sort_order", { ascending: true });
    if (result.error) return json({ error: "Не вдалося завантажити категорії внесків." }, 500, origin);
    return json({ data: result.data }, 200, origin);
  }

  if (route === "/admin/contributions" && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "contributions.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body) return json({ error: "Потрібні дані внеску." }, 400, origin);
    const { data, error } = await supabase.rpc("nova_admin_create_contribution", { p_data: body });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data: { contribution_id: data } }, 201, origin);
  }

  const contributionStatusMatch = route.match(/^\/admin\/contributions\/([^/]+)\/status$/);
  if (contributionStatusMatch && req.method === "POST") {
    const auth = await requirePermission(supabase, token, "contributions.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const body = await readJsonObject(req);
    if (!body || typeof body.status !== "string" || typeof body.reason !== "string") {
      return json({ error: "Потрібні новий статус і причина." }, 400, origin);
    }
    const { data, error } = await supabase.rpc("nova_admin_update_contribution_status", {
      p_contribution_id: decodeURIComponent(contributionStatusMatch[1]),
      p_status: body.status,
      p_reason: body.reason
    });
    if (error) return json({ error: error.message }, error.code === "42501" ? 403 : 400, origin);
    return json({ data }, 200, origin);
  }

  if (route === "/admin/access/users" && req.method === "GET") {
    const auth = await requirePermission(supabase, token, "admins.manage");
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    const result = await supabase.from("nova_admin_users")
      .select("user_id,role,permissions,is_active,created_at,updated_at")
      .order("created_at", { ascending: true });
    if (result.error) return json({ error: "Не вдалося завантажити адміністраторів." }, 500, origin);
    return json({ data: result.data }, 200, origin);
  }

  // Import commit/rollback and administrator management remain withheld until their dedicated transactional operations are added.
  if (route.startsWith("/admin/")) {
    const permission = route.startsWith("/admin/artifacts") ? "artifacts.manage"
      : route.startsWith("/admin/members") ? "members.manage"
      : route.startsWith("/admin/contributions") ? "contributions.manage"
      : route.startsWith("/admin/imports") ? "imports.manage"
      : route.startsWith("/admin/access") ? "admins.manage"
      : "dashboard.read";
    const auth = await requirePermission(supabase, token, permission);
    if (!auth.ok) return json({ error: auth.message }, auth.status, origin);
    return json({
      error: "Цю зміну ще не підключено. Спочатку буде додано транзакційну серверну операцію та журнал аудиту.",
      code: "MUTATION_NOT_IMPLEMENTED"
    }, 501, origin);
  }

  return json({ error: "Маршрут не знайдено." }, 404, origin);
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (!["GET", "POST", "PATCH"].includes(req.method)) {
    return json({ error: "HTTP-метод не підтримується." }, 405, origin);
  }
  if (origin && !allowedOrigins.has(origin)) {
    return json({ error: "Origin не дозволений." }, 403, origin);
  }

  try {
    const token = getUserToken(req);
    const supabase = createUserScopedClient(token);
    const route = routeFromUrl(new URL(req.url));

    if (route.startsWith("/public/")) {
      if (req.method !== "GET") return json({ error: "Публічний API доступний лише для читання." }, 405, origin);
      const result = await publicRoute(supabase, route, new URL(req.url).searchParams);
      if (!result) return json({ error: "Маршрут не знайдено." }, 404, origin);
      if (result.error) {
        console.error("Public query failed:", result.error.message);
        return json({ error: "Не вдалося отримати публічні дані." }, 500, origin);
      }
      return json({ data: result.data, ...(result.page ? { page: result.page } : {}) }, 200, origin);
    }

    if (route.startsWith("/admin/")) {
      return await adminRoute(supabase, token, req, route, origin);
    }

    return json({ error: "Маршрут не знайдено." }, 404, origin);
  } catch (error) {
    console.error("NOVA API error:", error);
    return json({ error: "Внутрішня помилка NOVA NEXT API." }, 500, origin);
  }
});
