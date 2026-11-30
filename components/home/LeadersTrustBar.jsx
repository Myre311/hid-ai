import { Container } from "@/components/ui/Container";

/**
 * Section « Construit pour les exigences des leaders de l'IA ».
 *
 * ⚠️ **Les pastilles sont désormais ATTRIBUÉES, et c'est tout l'enjeu.**
 * Elles listaient « ISO 27001 » et « AICPA SOC 2 » à plat, à côté de
 * « RGPD » et « AES-256 », sur la page d'accueil de HID AI et sous un
 * intitulé « Trust ». Rien ne distinguait ce que HID AI met en œuvre de ce
 * que ses hébergeurs détiennent : un lecteur en concluait que HID AI est
 * elle-même certifiée ISO 27001 et auditée SOC 2. C'est la première chose
 * qu'un acheteur grand compte demande à vérifier, et la plus coûteuse à ne
 * pas pouvoir produire.
 *
 * ⚠️ **On ne perd rien en le disant correctement.** Les certifications des
 * hébergeurs sont réelles et elles comptent ; elles valent simplement d'être
 * mises au nom de qui les possède. Vérifié le 30/11/2026 sur les centres de
 * confiance : Vercel annonce SOC 2 et ISO/IEC 27001, Supabase annonce
 * SOC 2 Type 2. Aucune ISO 27001 trouvée pour Supabase — elle n'est donc pas
 * revendiquée ici.
 *
 * ⚠️ **À reprendre le jour où HID AI se fait auditer.** Ce sera alors une
 * vraie différence, et elle se dira sans détour.
 */
const MESURES = [
  { name: "RGPD", detail: "Conformité" },
  { name: "AES-256", detail: "Données au repos" },
  { name: "mTLS 1.3", detail: "Données en transit" },
];

const HEBERGEURS = [
  { name: "SOC 2", detail: "Vercel · Supabase" },
  { name: "ISO/IEC 27001", detail: "Vercel" },
];

export function LeadersTrustBar() {
  return (
    <section
      className="bg-background py-20 md:py-28"
      aria-label="Sécurité et conformité"
    >
      <Container className="flex flex-col gap-10 max-w-5xl">
        <div className="flex flex-col gap-3 max-w-3xl">
          <p className="text-xs uppercase tracking-[0.22em] text-muted">
            Trust
          </p>
          <h2 className="t-h2-md">
            Construit pour les exigences des leaders de l&rsquo;IA.
          </h2>
        </div>

        <div className="flex flex-col gap-8">
          <Rangee titre="Ce que nous appliquons" items={MESURES} />
          <Rangee
            titre="Certifications de nos hébergeurs"
            items={HEBERGEURS}
          />
        </div>
      </Container>
    </section>
  );
}

/**
 * ⚠️ **Les pastilles PASSENT À LA LIGNE, elles ne défilent plus.**
 * La rangée était un conteneur à défilement horizontal, hérité de l'époque
 * où elle alignait cinq pastilles d'un seul mot. En leur ajoutant une
 * seconde ligne — celle qui dit à qui appartient la certification — je les
 * ai élargies, et sur un téléphone de 390 px « mTLS 1.3 » se retrouvait
 * coupé au bord droit.
 *
 * ⚠️ **Et rien ne signalait qu'on pouvait faire défiler.** Les dégradés de
 * bord censés le suggérer vont du fond vers le transparent : sur le fond
 * noir du site, ils sont rigoureusement invisibles. Le lecteur ne voyait
 * donc pas un contenu à faire glisser, il voyait un texte tronqué.
 *
 * Deux à trois pastilles par rangée tiennent sur deux lignes sans gêne : le
 * retour à la ligne ne coupe jamais rien, à aucune largeur, et ne demande
 * aucun geste.
 */
function Rangee({ titre, items }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-muted">
        {titre}
      </p>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 md:gap-x-14">
        {items.map((i) => (
          <Pastille key={i.name} name={i.name} detail={i.detail} />
        ))}
      </div>
    </div>
  );
}

function Pastille({ name, detail }) {
  return (
    <span
      aria-label={`${name} — ${detail}`}
      className="inline-flex items-center gap-3 h-12 text-foreground/80 select-none whitespace-nowrap"
    >
      <span
        aria-hidden="true"
        className="inline-block h-2 w-2 rounded-full bg-current"
      />
      <span className="flex flex-col leading-tight">
        <span className="text-xs md:text-sm tracking-[0.22em] font-medium">
          {name}
        </span>
        {/* ⚠️ Le détail n'est pas décoratif : c'est lui qui dit à QUI
            appartient la certification. Sans lui, la pastille revient à la
            formulation qu'on vient de corriger. */}
        <span className="text-[10px] md:text-[11px] tracking-[0.12em] text-muted">
          {detail}
        </span>
      </span>
    </span>
  );
}
