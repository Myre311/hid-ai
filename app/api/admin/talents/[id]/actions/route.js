import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/guard";
import { logAdminAction } from "@/lib/admin/audit";

/**
 * POST /api/admin/talents/[id]/actions
 * Body : { action: "suspend" | "reactivate" | "reset_session" | "activate_manual" | "resend_email" | "downgrade_to_specialist" | "delete_account" }
 *
 *  - suspend         : account_status='suspended', clôt la session active
 *  - reactivate      : account_status='active'
 *  - reset_session   : supprime la session active + tous les test_results
 *                      → le candidat repassera tout
 *  - activate_manual : force session.status='activated' avec ai_native_score recalculé
 *  - resend_email    : déclenche /api/email/send-activation pour cette session
 *  - delete_account  : SUPER_ADMIN seulement. Suppression définitive :
 *                      inscription, sessions, test_results, fichiers KYC dans
 *                      Storage, compte auth.users, ligne admin_users si présente.
 */
export async function POST(request, { params }) {
  const guard = await requireAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { service, user } = guard;

  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const action = body?.action;
  const allowed = ["suspend", "reactivate", "reset_session", "activate_manual", "resend_email", "downgrade_to_specialist", "delete_account"];
  if (!allowed.includes(action)) {
    return NextResponse.json({ error: "action invalide" }, { status: 400 });
  }

  // Suppression définitive : super_admin only
  if (action === "delete_account" && guard.role !== "super_admin") {
    return NextResponse.json(
      { error: "Suppression définitive réservée aux super-admins." },
      { status: 403 }
    );
  }

  const { data: talent } = await service
    .from("inscriptions_talents")
    .select("id, email, prenom, nom, telephone, metier, doc_recto_path, doc_verso_path, selfie_path")
    .eq("id", params.id)
    .maybeSingle();

  if (!talent) {
    return NextResponse.json({ error: "Candidat introuvable" }, { status: 404 });
  }

  const targetLabel = `${talent.prenom} ${talent.nom} (${talent.email})`;
  const auditBase = {
    service,
    admin: { id: user.id, email: user.email },
    targetType: "talent",
    targetId: talent.id,
    targetLabel,
  };

  // Trouve la session active liée à l'inscription
  const { data: session } = await service
    .from("evaluation_sessions")
    .select("*")
    .eq("inscription_talent_id", talent.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  try {
    if (action === "suspend") {
      await service
        .from("inscriptions_talents")
        .update({ account_status: "suspended" })
        .eq("id", talent.id);
      await logAdminAction({ ...auditBase, action: "talent.account.suspend" });
      return NextResponse.json({ ok: true, account_status: "suspended" });
    }

    if (action === "reactivate") {
      await service
        .from("inscriptions_talents")
        .update({ account_status: "active" })
        .eq("id", talent.id);
      await logAdminAction({ ...auditBase, action: "talent.account.reactivate" });
      return NextResponse.json({ ok: true, account_status: "active" });
    }

    if (action === "reset_session") {
      if (!session) {
        return NextResponse.json({ error: "Pas de session à reset" }, { status: 404 });
      }
      // DELETE test_results + session
      await service.from("test_results").delete().eq("session_id", session.id);
      await service.from("evaluation_sessions").delete().eq("id", session.id);
      await logAdminAction({
        ...auditBase,
        action: "talent.session.reset",
        metadata: { previous_session_id: session.id },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "activate_manual") {
      if (!session) {
        return NextResponse.json({ error: "Pas de session à activer" }, { status: 404 });
      }
      // Recalcule le score AI-Native depuis les tests existants
      const { data: tests } = await service
        .from("test_results")
        .select("*")
        .eq("session_id", session.id);
      const { calculateAiNativeScore } = await import("@/lib/evaluation/aiNativeScore");
      const aiNativeScore = calculateAiNativeScore(tests || []);

      await service
        .from("evaluation_sessions")
        .update({
          status: "activated",
          ai_native_score: aiNativeScore,
          activated_at: new Date().toISOString(),
        })
        .eq("id", session.id);

      await logAdminAction({
        ...auditBase,
        action: "talent.activate.manual",
        metadata: { ai_native_score: aiNativeScore, tests_count: tests?.length || 0 },
      });
      return NextResponse.json({ ok: true, ai_native_score: aiNativeScore });
    }

    if (action === "downgrade_to_specialist") {
      // Rétrograde un AI Engineer en AI Specialist :
      // - UPDATE inscriptions_talents.metier = 'specialist'
      // - DELETE les 4 test_results engineer (peu importe leur status)
      // - Si session activée : recalcule ai_native_score sur les 4 specialist restants
      if (talent.metier === "specialist") {
        return NextResponse.json(
          { error: "Talent déjà en specialist" },
          { status: 400 }
        );
      }

      const purge = { tests_deleted: 0, score_before: null, score_after: null };

      // 1. UPDATE metier (on vérifie l'erreur : sinon un blocage RLS/trigger
      //    renverrait un faux succès sans rien changer)
      const { error: metierErr } = await service
        .from("inscriptions_talents")
        .update({ metier: "specialist" })
        .eq("id", talent.id);
      if (metierErr) {
        return NextResponse.json(
          { error: "Échec de la rétrogradation", detail: metierErr.message },
          { status: 500 }
        );
      }

      // 2. DELETE tests engineer de la session (s'il y en a)
      if (session) {
        const { data: deletedTests } = await service
          .from("test_results")
          .delete()
          .eq("session_id", session.id)
          .eq("test_category", "engineer")
          .select("id");
        purge.tests_deleted = deletedTests?.length || 0;

        // 3. Met la session en cohérence avec un profil specialist (4 tests, index 0-3)
        const sessionUpdate = {};

        // 3a. Clamp du pointeur "test courant" dans la plage specialist (0-3)
        //     — sinon il peut rester sur un test engineer supprimé (4-7).
        if (typeof session.current_test_index === "number" && session.current_test_index > 3) {
          sessionUpdate.current_test_index = 3;
          purge.current_test_index_before = session.current_test_index;
          purge.current_test_index_after = 3;
        }

        // 3b. Recalcule le score sur les 4 tests restants dès qu'un score existe
        //     (session terminée OU activée) — sinon le score reste calculé sur 8.
        if (session.status === "activated" || session.status === "completed") {
          purge.score_before = session.ai_native_score;
          const { data: remainingTests } = await service
            .from("test_results")
            .select("*")
            .eq("session_id", session.id);
          const { calculateAiNativeScore } = await import("@/lib/evaluation/aiNativeScore");
          const newScore = calculateAiNativeScore(remainingTests || []);
          purge.score_after = newScore;
          sessionUpdate.ai_native_score = newScore;
        }

        if (Object.keys(sessionUpdate).length > 0) {
          const { error: sessErr } = await service
            .from("evaluation_sessions")
            .update(sessionUpdate)
            .eq("id", session.id);
          if (sessErr) {
            return NextResponse.json(
              { error: "Rétrogradation partielle : échec MAJ session", detail: sessErr.message },
              { status: 500 }
            );
          }
        }
      }

      await logAdminAction({
        ...auditBase,
        action: "talent.downgrade_to_specialist",
        metadata: {
          previous_metier: talent.metier,
          ...purge,
        },
      });

      return NextResponse.json({ ok: true, purge });
    }

    if (action === "delete_account") {
      const purge = { deleted: [], skipped: [] };

      // 1. Supprime les sessions + test_results (cascade)
      const { data: sessions } = await service
        .from("evaluation_sessions")
        .select("id")
        .eq("inscription_talent_id", talent.id);
      for (const s of sessions || []) {
        await service.from("test_results").delete().eq("session_id", s.id);
        await service.from("evaluation_sessions").delete().eq("id", s.id);
        purge.deleted.push(`session ${s.id.slice(0, 8)}`);
      }

      // 2. Supprime les fichiers KYC dans Storage
      const filesToRemove = [talent.doc_recto_path, talent.doc_verso_path, talent.selfie_path].filter(Boolean);
      if (filesToRemove.length > 0) {
        const { error: stErr } = await service.storage.from("kyc-documents").remove(filesToRemove);
        if (stErr) purge.skipped.push(`storage: ${stErr.message}`);
        else purge.deleted.push(`${filesToRemove.length} fichier(s) KYC`);
      }

      // 3. Trouve et supprime le compte auth.users correspondant
      try {
        const { data: list } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const phoneNoPlus = (talent.telephone || "").replace(/[^\d]/g, "");
        const authUser = list?.users?.find(
          (u) =>
            (talent.email && u.email === talent.email) ||
            (phoneNoPlus && u.phone === phoneNoPlus)
        );
        if (authUser) {
          // Retire d'abord d'admin_users si présent (cascade le fait aussi via auth.users delete)
          await service.from("admin_users").delete().eq("user_id", authUser.id);
          const { error: delErr } = await service.auth.admin.deleteUser(authUser.id);
          if (delErr) purge.skipped.push(`auth.users: ${delErr.message}`);
          else purge.deleted.push(`auth.users ${authUser.id.slice(0, 8)}`);
        } else {
          purge.skipped.push("auth.users : aucune correspondance email/téléphone");
        }
      } catch (err) {
        purge.skipped.push(`auth.users: ${err?.message || err}`);
      }

      // 4. Supprime l'inscription_talents
      const { error: delTalentErr } = await service
        .from("inscriptions_talents")
        .delete()
        .eq("id", talent.id);
      if (delTalentErr) {
        return NextResponse.json({ error: delTalentErr.message }, { status: 500 });
      }
      purge.deleted.push("inscription_talents");

      await logAdminAction({
        ...auditBase,
        action: "talent.account.delete",
        metadata: purge,
      });

      return NextResponse.json({ ok: true, purge });
    }

    if (action === "resend_email") {
      if (!session) {
        return NextResponse.json({ error: "Pas de session" }, { status: 404 });
      }
      // Appelle /api/email/send-activation en interne
      const base = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
      let sendResult = { ok: false };
      try {
        const r = await fetch(`${base}/api/email/send-activation`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: session.user_id, session_id: session.id }),
        });
        sendResult = { ok: r.ok, status: r.status };
      } catch (err) {
        sendResult = { ok: false, error: err?.message };
      }
      await logAdminAction({
        ...auditBase,
        action: "talent.email.resend",
        metadata: sendResult,
      });
      return NextResponse.json({ ok: sendResult.ok, result: sendResult });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Action échouée" },
      { status: 500 }
    );
  }

  return NextResponse.json({ error: "Action non gérée" }, { status: 400 });
}
