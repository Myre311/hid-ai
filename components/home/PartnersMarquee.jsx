/**
 * Les logos affichés sous le héros de l'accueil.
 *
 * ⚠️ **Sept références tierces ont été RETIRÉES le 30/11/2026** : OMC, OTAN,
 * CEA, SUEZ, IRSN, CCI Occitanie et Lafayette Psychology Center. Deux
 * raisons, et chacune suffirait :
 *
 *  1. **Ce ne sont pas les références de HID AI.** Elles venaient de Major
 *     Exchanges, et les images étaient d'ailleurs chargées à chaud depuis
 *     `major-exchanges.com`. Présenter l'OTAN et l'OMC comme « entreprises
 *     partenaires » d'une société d'annotation de données est une
 *     affirmation qu'on ne peut pas tenir devant la première question d'un
 *     prospect — et qu'aucune de ces organisations n'a autorisée.
 *  2. **Le chargement à chaud est fragile et indiscret.** Chaque visiteur de
 *     hid-ai.com déclenchait sept requêtes vers un autre domaine : le jour
 *     où ce domaine bouge, le bandeau se vide tout seul, et entre-temps il
 *     signale à ce domaine qui consulte le nôtre.
 *
 * ⚠️ **« Roder 5 » est parti avec**, pour une autre raison : la marque
 * s'appelle RODR depuis son renommage, et RODER5 a déjà été supprimé du site
 * Major Exchanges. Le laisser ici faisait vivre un nom enterré ailleurs.
 *
 * ⚠️ **Major Exchanges a suivi, et la liste est donc VIDE.** Un logo seul,
 * sans intitulé visible, n'apprend rien à un visiteur : il ne dit ni ce
 * qu'est cette société, ni ce qui la lie à HID AI. Mieux vaut pas de
 * bandeau du tout qu'un bandeau qui pose une question sans y répondre.
 *
 * ⚠️ **Le composant reste, et c'est délibéré.** La section disparaît d'elle-
 * même tant que la liste est vide (`return null` ci-dessous) : le jour où
 * une vraie référence arrive, il suffit d'ajouter une ligne ici — le
 * bandeau revient, et le défilement avec, dès la quatrième. Supprimer le
 * fichier obligerait à tout réécrire, et à repayer les écueils consignés
 * au-dessus.
 */
const PARTNERS = [];

/**
 * ⚠️ **En dessous de ce seuil, le défilement s'arrête et les logos se
 * centrent.** Un carrousel infini qui fait repasser le même logo toutes les
 * deux secondes ne donne pas l'impression d'avoir des partenaires : il donne
 * l'impression d'en manquer. Le seuil est ici parce que la liste va
 * regrossir — le jour où de vraies références arrivent, il suffit de les
 * ajouter ci-dessus et l'animation revient d'elle-même.
 */
const SEUIL_DEFILEMENT = 4;

export function PartnersMarquee() {
  if (PARTNERS.length === 0) return null;

  const defile = PARTNERS.length >= SEUIL_DEFILEMENT;

  return (
    <section
      className="relative overflow-hidden bg-background py-12 md:py-16"
      aria-label="Entreprises partenaires"
    >
      {defile ? <Defilant partners={PARTNERS} /> : <Statique partners={PARTNERS} />}
    </section>
  );
}

/**
 * Carousel partenaires : défilement CSS continu, non-interruptible.
 * - Animation `translateX(-50%)` infinie sur la track dupliquée → boucle invisible
 * - `pointer-events: none` empêche tout scroll, touch, hover, wheel
 * - Respecte `prefers-reduced-motion` (animation stoppée pour les sensibles)
 */
function Defilant({ partners }) {
  const doubled = [...partners, ...partners];

  return (
    <div className="relative overflow-hidden" style={{ minHeight: "5rem" }}>
      <div className="hid-marquee-track flex items-center gap-10 md:gap-24 w-max">
        {doubled.map((p, i) => (
          <PartnerLogo key={`${p.name}-${i}`} partner={p} />
        ))}
      </div>

      {/* Edge fades */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 md:w-32 bg-gradient-to-r from-background to-transparent z-10" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 md:w-32 bg-gradient-to-l from-background to-transparent z-10" />
    </div>
  );
}

/**
 * ⚠️ **Ni dégradés de bord ni hauteur minimale ici.** Les premiers n'ont de
 * sens qu'au-dessus d'un contenu qui sort du cadre ; posés sur une rangée
 * centrée, ils délavent les logos par les deux côtés sans rien masquer.
 */
function Statique({ partners }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-10 md:gap-24">
      {partners.map((p) => (
        <PartnerLogo key={p.name} partner={p} />
      ))}
    </div>
  );
}

function PartnerLogo({ partner }) {
  // Wrapper avec largeur fixe → la track conserve sa largeur même si les
  // images externes mettent du temps à charger ou échouent sur mobile.
  return (
    <div
      className="flex-shrink-0 flex items-center justify-center h-14 md:h-16 w-[120px] md:w-[180px]"
      aria-label={partner.alt ?? partner.name}
    >
      {partner.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={partner.src}
          alt={partner.alt ?? partner.name}
          loading="eager"
          decoding="async"
          draggable="false"
          referrerPolicy="no-referrer"
          className="max-h-full max-w-full object-contain opacity-75 select-none"
        />
      ) : (
        <span className="inline-flex items-center gap-2 text-foreground/70 select-none whitespace-nowrap">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border border-current" />
          <span className="text-sm tracking-[0.2em] font-medium">{partner.name}</span>
        </span>
      )}
    </div>
  );
}
