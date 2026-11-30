import { Container } from "@/components/ui/Container";

/**
 * Bandeau de conformité : texte réglementaire seul, pas de logos.
 *
 * ⚠️ **« Sont certifiées conformes » a été retiré.** La phrase disait que
 * « l'infrastructure et les opérations de notre plate-forme cloud sont
 * certifiées conformes aux normes et cadres de meilleures pratiques de
 * l'industrie ». Elle ne nommait aucune norme, aucun organisme et aucune
 * date — mais elle employait le mot « certifiées », qui désigne un audit par
 * un tiers accrédité. Posée juste sous des pastilles « ISO 27001 » et
 * « AICPA SOC 2 », elle revenait à revendiquer deux certifications que
 * HID AI ne détient pas.
 *
 * ⚠️ **Ce qui la remplace est plus précis, pas plus modeste.** On nomme les
 * mesures que HID AI applique réellement et les hébergeurs qui portent les
 * certifications. Une affirmation vérifiable vaut mieux qu'une affirmation
 * large : la première se confirme en trois clics, la seconde s'effondre à la
 * première question d'un acheteur grand compte.
 *
 * Vérifié le 30/11/2026 sur les centres de confiance des hébergeurs
 * (`security.vercel.com`, `supabase.com/security`).
 */
export function CertificationsBadges() {
  return (
    <section className="bg-background py-20 md:py-28">
      <Container className="flex flex-col items-center max-w-4xl">
        <p className="text-center text-[11px] md:text-xs uppercase tracking-[0.22em] text-foreground/60 leading-relaxed max-w-3xl">
          Conformité RGPD · chiffrement AES-256 au repos et mTLS 1.3 en
          transit · plate-forme hébergée sur des infrastructures certifiées
          SOC 2, Vercel étant également certifié ISO/IEC 27001
        </p>
      </Container>
    </section>
  );
}
