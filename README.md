# Suivi Alternance

Application web **personnelle** pour préparer, organiser et suivre une recherche d'alternance.
Elle fonctionne **entièrement dans le navigateur** : pas de serveur, pas d'API Claude, pas de clé, pas de base distante.
Trois fonctions seulement interrogent un service extérieur, et uniquement quand vous cliquez : la page *Prospection* (registre public des entreprises), le bouton *Localiser* de la page *Recherche Claude* (API Géo de l'État) et la vérification orthographique d'un CV adapté (LanguageTool).
Vous copiez des prompts dans **Claude Pro** (vous-même, à la main), puis vous réimportez les résultats en JSON.

- React + TypeScript (strict) + Vite + Tailwind CSS 4 + lucide-react + React Router (`HashRouter`)
- Données : **IndexedDB** locale (profil, critères, offres, entreprises, CV en fichier)
- Déployable tel quel sur **GitHub Pages**

## Installation et lancement

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # vérifie TypeScript puis génère dist/
npm run preview    # sert dist/ en local
npm run typecheck  # TypeScript seul
npm test           # tests automatisés (Vitest)
```

## Déploiement sur GitHub Pages

1. Créez un dépôt GitHub et poussez le projet sur la branche `main`.
2. Dépôt → **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. Chaque push sur `main` déclenche `.github/workflows/deploy.yml` : `npm ci`, `npm test`, `npm run build`, puis publication de `dist/`. Un test en échec bloque la publication. Les mêmes contrôles tournent sur chaque pull request (`ci.yml`).
4. Le site est disponible sur `https://<utilisateur>.github.io/<depot>/`.

Aucune configuration supplémentaire : `vite.config.ts` utilise `base: './'` (chemins relatifs) et le routage par `#` évite les erreurs 404 au rechargement.
Le site est marqué `noindex`. Attention : une page GitHub Pages est **publique**, mais elle ne contient aucune donnée personnelle (elles restent dans votre navigateur). Si votre dépôt est privé, la publication Pages privée dépend de votre offre GitHub.

## Parcours d'utilisation

1. **Profil** : renseignez vos informations, importez votre CV (PDF) et éventuellement votre lettre de base. Les fichiers restent dans IndexedDB.
   Le bouton *Extraire le texte de mon CV (PDF)* remplit le champ « Texte de mon CV de base » : c'est ce texte, et non le fichier, qui est inclus dans les prompts.
2. **Critères** : créez un ou plusieurs profils de recherche (« Alternance développeur web Toulouse », « Alternance développeur Python »…). Un profil est « actif ».
   Ajoutez d'**autres intitulés à chercher** : la même alternance paraît sous des noms différents (des suggestions sont proposées selon le métier). Chacun est cherché par Claude et sur les sites d'emploi.
   En plus du métier, de la zone et des technologies, précisez ce qui est propre à l'alternance : rythme imposé par l'école, durée du contrat, secteurs visés, mots-clés à écarter et ancienneté maximale des offres (30 jours par défaut).
3. **Recherche Claude** : choisissez l'action (offres, entreprises, offres d'une entreprise, entreprises similaires, vérifier une offre) → un prompt complet est généré → **Copier et ouvrir Claude**.
   - **Précisions pour cette recherche** : une consigne ponctuelle (« uniquement des PME », « offres de cette semaine ») ajoutée aux prompts sans toucher aux critères enregistrés.
   - **Ne pas reproposer ce que je suis déjà** (coché par défaut) : vos entreprises et vos offres sont listées dans le prompt, pour que Claude cherche du nouveau au lieu de répéter les mêmes résultats.
   - **Chercher directement sur les sites d'emploi** : liens vers La bonne alternance, France Travail, Indeed, HelloWork, LinkedIn, Apec, Welcome to the Jungle et Google, pré-remplis avec l'intitulé choisi, votre ville, votre rayon et le filtre alternance quand le site le permet. Cliquez une fois sur *Localiser* : La bonne alternance, France Travail et l'Apec ont besoin du code ou de la position de la commune. Un rayon qu'un site ne propose pas est arrondi au palier supérieur ; l'Apec cherche dans tout le département.
   - **Repérer des employeurs** : liens vers l'Apec, HelloWork, Indeed et France Travail pour une technologie ou un mot-clé de vos critères, **sans** le filtre alternance. Une entreprise qui recrute sur Zabbix ou Ansible l'utilise sans doute : c'est une piste de candidature spontanée, même si elle ne publie aucune alternance. LinkedIn n'y figure pas : hors connexion, il ignore le mot cherché.
4. Dans Claude Pro, collez le prompt dans une conversation où la recherche web est activée. Claude termine sa réponse par un bloc JSON.
5. **Importer résultat Claude** (bouton en haut de page) : collez toute la réponse (le JSON est détecté automatiquement), ou le seul bloc JSON, ou chargez un fichier `.json`. Un aperçu permet de cocher ce qui est importé ; les doublons sont signalés.
6. **Accueil** : ce qu'il y a à faire aujourd'hui (relances dues ou en retard, candidatures prêtes à envoyer, entretiens), puis les six jours suivants avec les jours fériés. « Relance faite » date l'échange et programme la relance suivante.
7. **Offres** : liste triée par prochaine échéance, avec recherche, filtres, tri et pagination. Quatre raccourcis filtrent la liste (toutes, à traiter aujourd'hui, en entretien, à analyser). Sur un écran d'au moins 1280 px, l'offre choisie s'affiche à droite de la liste, et les flèches haut et bas passent de l'une à l'autre ; en dessous, elle s'ouvre dans une fenêtre. L'étape se change directement dans la liste. **Kanban** : glissez-déposez entre colonnes (sauvegarde automatique).
8. **Ajouter une offre**, de deux façons :
   - **Bouton de capture** (le plus rapide) : dans *Recherche Claude*, glissez le bouton « Suivi Alternance » dans votre barre de favoris. Sur la page d'une offre, cliquez sur ce favori : l'offre s'ouvre dans l'application, déjà remplie (poste, entreprise, lieu, contrat, dates de publication et d'expiration, salaire, compétences, description). Vous confirmez, elle est ajoutée.
   - **À la main** : collez l'URL, cliquez *Ajouter* (ou *Ajouter et analyser*).

   L'application n'essaie **jamais** de lire elle-même la page d'une offre : le favori lui transmet ce que la page affiche déjà dans votre navigateur.
9. **Analyser avec Claude** sur une offre → prompt (profil + offre + entreprise) → Claude renvoie analyse, score 0-100, lettre → *Importer le résultat* depuis la fiche : l'offre est mise à jour (score, explication, lettre).
10. **CV adapté** : voir la section dédiée ci-dessous.
11. **Générer ma lettre** : choisissez les formats (lettre complète, courte, email, message LinkedIn) et copiez le prompt. Importez la réponse : les textes sont conservés dans l'onglet *Lettres* de l'offre.
12. **Prospection** : cherchez dans le registre officiel les entreprises d'un secteur, d'une zone (rayon de 5 à 50 km autour d'une ville, département ou commune) et d'une taille données, puis ajoutez celles qui vous intéressent. Chaque entreprise suit alors son propre parcours de candidature spontanée (*À contacter → Contactée → À relancer → Échange en cours / Sans suite*), avec une date de relance qui remonte sur l'accueil.
13. **Contacts** : la fiche d'une entreprise tient un carnet de contacts (fonction, coordonnées, source, historique daté des échanges). Elle propose des recherches pré-remplies pour trouver un recruteur, le responsable de l'équipe ou un ancien de votre école, un prompt *Trouver des interlocuteurs* dont le résultat s'importe, et un prompt de message (candidature spontanée, prise de contact, relance, remerciement). Noter un premier échange fait passer l'entreprise en « Contactée ».
14. **Un CV par entreprise, en un prompt** : dans *Entreprises*, le bouton *Copier le prompt pour Claude* copie les consignes et toutes les informations de vos entreprises : fiche, contacts, échanges, offres et suivi. Collez-le dans une nouvelle conversation Claude et joignez votre CV original. Claude prépare un CV en PDF par entreprise et un tableau récapitulatif, sans rien ajouter qui ne soit pas dans votre CV.
    - **Quelles entreprises** : celles de la liste affichée (recherche et filtre compris), ou seulement celles que vous cochez. Le compteur indique combien le prompt en contient.
    - **Exclure les déjà traitées** : retire de la liste et du prompt les entreprises contactées ou sans suite, et celles dont une candidature est prête ou envoyée. Une entreprise dont une offre attend encore n'est jamais exclue.
    - **Prompt trop long** : au-delà de 45 000 caractères, l'application propose plusieurs prompts. Chacun reprend les consignes et des entreprises entières. Le découpage est aussi proposé à partir de 11 entreprises.
    - Les CV et lettres déjà générés dans le site sont signalés sans leur texte : Claude doit partir de votre CV original.
15. **Suivi** : dans la fiche d'une offre, onglet *Suivi* (dates, contact RH, prochaine action). Passer une offre en « Postulé » fixe la date de candidature et une relance (7 jours par défaut, réglable dans *Données*). Les relances en retard et les entretiens à venir apparaissent sur l'accueil.

Le score de compatibilité est **toujours fourni par Claude** puis importé ; l'application ne le calcule pas. Une recherche donne une **estimation rapide** par offre (affichée « ≈ 84/100 », bordure en pointillés) qui sert à trier les résultats ; l'analyse détaillée la remplace par le score définitif. Sans l'un ni l'autre, l'offre affiche « Non analysé ».

**État de l'annonce** : chaque recherche ou vérification indique si l'annonce est en ligne, expirée ou douteuse, avec la date du contrôle. Les offres expirées ou douteuses portent un badge et peuvent être masquées dans le tableau (« Masquer les expirées »). Le bouton **Vérifier l'annonce** de la fiche génère le prompt de contrôle ; son résultat met à jour l'offre sans toucher à votre statut ni à vos notes.

**École possible** : une grande part des annonces d'alternance est publiée par des écoles, et non par l'entreprise qui recrute. Ce badge s'affiche quand le nom de l'employeur ressemble à celui d'une école ou d'un centre de formation. C'est un signalement d'après une liste de noms (`src/utils/schools.ts`), forcément incomplète : l'offre n'est jamais écartée.

**Recherche dans les offres et les entreprises** : tous les mots saisis doivent être présents. Un sigle se cherche en entier (« SOC » ne trouve pas « société »), et une ou deux fautes de frappe sont tolérées quand un mot n'existe nulle part.

## CV adapté à chaque offre

Pour chaque offre, l'application prépare un CV réécrit avec le vocabulaire de l'annonce, vérifie son score ATS et l'exporte.

1. **CV de base** (page *Profil*) : importez votre CV en PDF puis cliquez sur *Extraire le texte de mon CV (PDF)* : le texte est lu dans le navigateur (pdf.js), rien n'est envoyé. Relisez-le et complétez-le avec ce qui n'y figure pas encore (nouveau projet, nouvelle compétence). Renseignez aussi votre e-mail et votre téléphone : ils apparaissent en tête des CV mais sont retirés des prompts, même s'ils figurent dans le texte de votre CV (voir *Confidentialité*).
2. **Générer** : bouton *CV* dans la liste des offres, ou onglet *CV adapté* de la fiche. Le prompt contient votre profil, l'offre et l'éventuelle analyse ; il impose à Claude de ne rien inventer et de relever tous les mots-clés de l'offre, y compris ceux que vous n'avez pas.
3. **Importer** la réponse depuis la fiche : le CV est rattaché à l'offre.
4. **Score ATS**, calculé par l'application sur le texte réel du CV (et non déclaré par Claude) :

   | Critère | Points |
   | --- | --- |
   | Mots-clés de l'offre présents (indispensables comptés double) | 70 |
   | Termes de l'intitulé repris dans le titre ou le résumé | 10 |
   | Rubriques standard : résumé, compétences, expériences ou projets, formation | 10 |
   | Coordonnées : nom, e-mail, téléphone | 5 |
   | Longueur : 250 à 900 mots | 5 |

   Le seuil visé est **80 %** (`ATS_TARGET` dans `src/utils/ats.ts`) ; le prompt demande 85 % pour garder une marge. Il n'existe pas de score ATS universel : chaque logiciel (Workday, Taleo, Teamtailor…) et chaque outil de présélection par IA a ses propres règles, non publiées. Ce score mesure ce qu'ils vérifient tous ; il ne garantit pas le résultat d'un logiciel donné.
5. **Sous 80 %** : les mots-clés manquants sont listés. *Je maîtrise* ajoute la compétence à votre profil (elle servira pour toutes les offres suivantes) ; *Améliorer avec Claude* génère un prompt qui reprend le CV actuel, les mots-clés manquants et les points faibles. Claude n'ajoute jamais une compétence absente du profil : si l'offre exige ce que vous n'avez pas, le score peut rester sous le seuil, et c'est voulu.
6. **Retoucher et vérifier** : *Modifier* ouvre un éditeur par rubrique ; *Orthographe* envoie le texte du CV (sans nom ni coordonnées) à l'API publique de LanguageTool et propose les corrections, en ignorant vos technologies, votre école et les mots-clés de l'offre.
7. **Exporter** : *PDF* ouvre une page d'impression A4 sur une colonne (« Enregistrer au format PDF » donne un PDF dont le texte reste lisible par les ATS) ; *Word* produit un .docx avec de vrais titres et des puces natives, format que la plupart des ATS lisent le mieux ; *Texte* copie une version brute pour les formulaires en ligne. Les fichiers sont nommés `CV-Prenom-Nom-Entreprise`.

Un nouvel import remplace le CV de l'offre et incrémente son numéro de version ; les mots-clés ajoutés à la main sont conservés.

## Thème Jour / Nuit

- Bouton soleil / lune dans l'en-tête ; réglage à trois états (Jour, Nuit, Système) dans *Données → Apparence*.
- Sans choix enregistré, le thème de l'appareil est suivi (y compris en direct si l'appareil change). Un choix manuel est mémorisé dans `localStorage` (clé `suivi-alternance:theme`).
- Un petit script dans `index.html` applique le thème avant le premier rendu : pas de clignotement.
- Les couleurs passent par des variables CSS sémantiques (`--background`, `--foreground`, `--card`, `--muted`, `--border`, `--primary`, `--accent`, `--danger`, `--success`, `--warning`, `--nav` pour le menu, `--today` pour la journée en cours…) définies dans `src/index.css` pour `:root` et `:root.dark`, puis exposées à Tailwind (`bg-card`, `text-muted-foreground`, `border-border`…). Les teintes de badges (statuts, scores) sont dans `src/data/tones.ts`.
- Les polices (Bricolage Grotesque pour les titres, Instrument Sans pour le texte) sont livrées avec le site par les paquets `@fontsource-variable` : aucun appel à Google Fonts.
- Les animations (changement de thème, ouverture des modales) sont désactivées si le système demande `prefers-reduced-motion`.

## Stockage local et confidentialité

- Base IndexedDB `suivi-alternance` (stores : `profile`, `criteria`, `companies`, `jobs`, `files`, `settings`). Migrations versionnées dans `src/lib/db.ts`.
- Sauvegarde automatique à chaque modification (formulaires : après ~0,7 s d'inactivité, ou aussitôt si vous quittez la page).
- **Plusieurs onglets** : une modification faite dans un onglet (une offre capturée, par exemple) apparaît aussitôt dans les autres.
- **Coordonnées dans les prompts** : e-mails, numéros de téléphone français et adresses postales sont retirés de tous les textes libres du profil (CV, lettre, expériences, projets, informations complémentaires), ainsi que l'e-mail et le téléphone saisis dans le profil. Votre nom, votre ville et vos liens LinkedIn, GitHub et portfolio restent. La détection repose sur des formats courants : relisez le prompt si votre CV contient une adresse inhabituelle.
- **Coordonnées de vos contacts** : le prompt de la page *Entreprises* contient leurs e-mails, téléphones et profils LinkedIn, nécessaires au tableau récapitulatif. Les autres prompts ne reprennent que leur nom, leur fonction et vos notes. Comme eux, il ne part que si vous le collez vous-même dans Claude.
- **Données abîmées** : un champ absent ou du mauvais type prend sa valeur par défaut au lieu de bloquer l'affichage. Si une page échoue malgré tout, un message le dit et mène à la sauvegarde.
- Les liens sortants (bouton « Ouvrir Claude », dont l'adresse est modifiable dans *Recherche Claude*, liens vers les sites d'emploi, recherches de personnes, page d'une offre) ouvrent simplement un onglet quand vous cliquez.
- **Correcteur orthographique** : le bouton *Orthographe* d'un CV adapté envoie son texte à l'API publique de LanguageTool (`api.languagetool.org`, LanguageTool GmbH, Allemagne). Le texte du CV ne contient ni votre nom ni vos coordonnées, ajoutés depuis le profil à l'affichage. Limites du service gratuit : 20 vérifications par minute.
- **Bouton Localiser** : il envoie le nom de la ville à l'API Géo de l'État, puis garde le résultat dans vos réglages.
- **Page Prospection** : quand vous cliquez sur *Chercher*, elle interroge deux API publiques de l'État, sans clé ni compte : l'API Géo (`geo.api.gouv.fr`) pour retrouver la commune et la liste des communes du rayon (environ 0,9 Mo, téléchargée une fois par visite), et l'API Recherche d'entreprises (`recherche-entreprises.api.gouv.fr`) pour le registre. Seuls la ville, le secteur (codes NAF), la taille et l'éventuel mot-clé saisis leur sont envoyés ; votre profil, vos offres et votre suivi ne quittent jamais le navigateur.
- **Bouton de capture** : les données de l'offre passent du favori à l'application dans le fragment de l'adresse (après `#`), qui n'est envoyé à aucun serveur. L'adresse est nettoyée dès que l'offre est ajoutée ou refusée.
- Vider les données du site dans le navigateur, ou changer de navigateur/appareil, fait perdre les données : **exportez régulièrement une sauvegarde** (page *Données*).

## Page « Données »

- Export JSON complet (avec ou sans fichiers), import d'une sauvegarde (remplace tout, avec confirmation ; l'écriture se fait en une seule transaction, donc un échec laisse vos données actuelles intactes). Une sauvegarde d'une version antérieure reste lisible : les champs ajoutés depuis prennent leur valeur par défaut.
- Export CSV des candidatures (séparateur `;`, ouverture directe dans Excel). Un texte qui commence comme une formule (`=`, `+`, `-`, `@`) est précédé d'une apostrophe pour qu'Excel ne l'exécute pas.
- Espace utilisé, suppression des fichiers seuls, suppression de toutes les données.
- Chargement des données de démonstration (5 entreprises, 10 offres, statuts, scores et relances variés).

Format de sauvegarde (`format: "suivi-alternance-backup"`, `version: 1`) : `profile`, `criteria`, `companies`, `jobs`, `settings`, `files` (fichiers en base64). Les types exacts sont dans `src/types/index.ts`.

## Format JSON attendu de Claude

Les prompts l'imposent déjà à Claude. Toutes les clés sont facultatives ; les champs inconnus sont `""`, `[]` ou `null`. Dates : `YYYY-MM-DD`. Score : entier 0-100 (borné sinon).
Les schémas exacts sont dans `src/prompts/schemas.ts` et visibles dans *Données → Format JSON attendu de Claude*.

**Recherche d'entreprises / d'offres**

```json
{
  "schemaVersion": 1,
  "companies": [
    {
      "name": "", "sector": "", "location": "", "website": "", "careersUrl": "",
      "description": "", "compatibilityReasons": [], "sources": [], "verifiedAt": "YYYY-MM-DD",
      "jobs": [
        { "title": "", "url": "", "location": "", "contractType": "", "description": "",
          "requirements": [], "skills": [], "salary": "", "publishedAt": null,
          "startDate": "", "duration": "", "rhythm": "", "studyLevel": "",
          "source": "", "verifiedAt": "YYYY-MM-DD", "availability": "open",
          "matchScore": 0, "matchReasons": [] }
      ]
    }
  ],
  "jobs": []
}
```

`jobs` (premier niveau) accepte aussi des offres avec un champ `companyName`.
`availability` vaut `open`, `expired` ou `doubtful`. `matchScore` est l'estimation rapide d'une recherche (0-100) et `matchReasons` ses raisons. `notes` (entreprise) sert à la marche à suivre pour une candidature spontanée.

**Vérification d'une offre** : `{ "company": { … }, "job": { … mêmes champs qu'une offre, dont "availability" et "verifiedAt" }, "jobs": [] }`. La clé `job` rattache le résultat à l'offre depuis laquelle la vérification a été lancée.

**Analyse d'une offre**

```json
{
  "schemaVersion": 1,
  "company": { "name": "", "website": "", "careersUrl": "", "description": "", "location": "", "sector": "", "sources": [] },
  "job": { "title": "", "url": "", "location": "", "contractType": "", "description": "", "requirements": [], "skills": [], "publishedAt": null, "source": "" },
  "analysis": {
    "compatibilityScore": 0, "scoreExplanation": "", "matchingSkills": [], "missingSkills": [],
    "strengths": [], "weaknesses": [], "keyPoints": [], "applicationArguments": [],
    "companyInsights": { "activities": "", "products": "", "recentProjects": "", "careersUrl": "" },
    "recommendation": "", "sources": []
  },
  "coverLetters": { "full": "" },
  "jobs": []
}
```

**Lettres** : `{ "coverLetters": { "full": "", "short": "", "emailSubject": "", "email": "", "linkedin": "" } }`

**CV adapté** (sans nom ni coordonnées : l'application les ajoute)

```json
{
  "schemaVersion": 1,
  "cv": {
    "headline": "", "summary": "",
    "skills": [{ "label": "", "items": [] }],
    "experiences": [{ "title": "", "organization": "", "location": "", "start": "MM/AAAA", "end": "", "bullets": [] }],
    "projects": [{ "name": "", "context": "", "bullets": [], "technologies": [], "link": "" }],
    "education": [{ "degree": "", "school": "", "location": "", "start": "", "end": "", "details": [] }],
    "certifications": [], "languages": [], "interests": [],
    "keywords": [{ "term": "", "variants": [], "importance": "required | preferred" }],
    "changes": [], "toConfirm": []
  }
}
```

**Interlocuteurs**

```json
{
  "schemaVersion": 1,
  "company": {
    "name": "", "website": "", "careersUrl": "", "notes": "", "sources": [],
    "contacts": [
      { "name": "", "role": "", "email": "", "phone": "", "linkedin": "", "source": "", "notes": "" }
    ]
  }
}
```

Les contacts sont ajoutés à l'entreprise depuis laquelle le prompt a été lancé, même si Claude l'écrit autrement. Un contact déjà connu (même e-mail ou même nom) est complété, jamais dupliqué ; ses notes et son historique sont conservés. Une adresse e-mail mal formée est ignorée avec un avertissement.

Une offre accepte aussi `"expiresAt"` (date limite annoncée, `YYYY-MM-DD`) : une fois dépassée, l'offre est marquée comme expirée sans attendre de vérification.

### Import et doublons

- Le texte collé peut contenir du texte autour du JSON : les blocs ```` ```json ```` puis les accolades équilibrées sont recherchés.
- Erreurs claires : JSON invalide (message du parseur), JSON valide mais sans clé attendue, éléments ignorés avec avertissement (offre sans titre ni URL, adresse invalide, date illisible, score hors bornes).
- Nettoyage à l'import : les valeurs de remplissage (« non disponible », « N/A »…) deviennent des champs vides ; seules les adresses `http(s)` sont conservées (`www.exemple.fr` est complétée en `https://`) ; le type de contrat est ramené à une valeur de la liste (« Contrat d'apprentissage » → « Apprentissage ») pour que les filtres fonctionnent.
- Doublons d'offres, par priorité : **1)** URL exacte, **2)** URL nettoyée (sans `utm_*`, `gclid`, `ref`…, `www.`, slash final ; pour LinkedIn et Indeed, seul l'identifiant de l'offre compte), **3)** entreprise + intitulé + localisation. Cette dernière comparaison ignore la forme juridique (« Groupe Nébula SAS » = « Nebula »), les mentions de genre (« (H/F) », « alternant(e) »), la mention du contrat (« Alternance - Analyste SOC » = « Analyste SOC en alternance ») et le détail du lieu (« Toulouse (31) » = « Toulouse, France »). Si l'un des lieux est inconnu, deux adresses différentes d'un même site restent deux offres. Un doublon n'est jamais recréé : il complète l'offre existante (champs vides, analyse, lettres, état de l'annonce) sans toucher à vos statuts ni à vos notes.
- Importer depuis la fiche d'une offre rattache l'analyse, la vérification ou la lettre à cette offre. Depuis le bouton général, une analyse ou une lettre sans offre demande à quelle offre la rattacher.

## Prompts

Tous les prompts sont dans `src/prompts/` et se modifient facilement :

| Fichier | Rôle |
| --- | --- |
| `buildPrompt.ts` | `buildPrompt(template, data)` : remplace les `{{clés}}` (valeur absente → « Non renseigné ») ; `{{clé?}}` est un bloc facultatif, supprimé s'il est vide |
| `searchCompanies.ts`, `searchJobs.ts`, `findCompanyJobs.ts`, `verifyJob.ts`, `similarCompanies.ts` | recherches |
| `analyzeJob.ts` | analyse de compatibilité + entreprise + lettre |
| `generateCoverLetter.ts` | lettre, version courte, email, LinkedIn |
| `findContacts.ts` | recherche des interlocuteurs d'une entreprise (informations professionnelles publiées uniquement, aucune adresse devinée) |
| `tailorCv.ts` | CV adapté à une offre, et prompt d'amélioration à partir du CV actuel et de son rapport ATS |
| `companyCvs.ts` | un CV par entreprise : consignes, toutes les informations des entreprises retenues, et découpage en plusieurs prompts (réponse en PDF, sans JSON) |
| `contactMessage.ts` | message à une personne : candidature spontanée, prise de contact, relance, remerciement (réponse en texte, sans JSON) |
| `schemas.ts` | schémas JSON et règles communes (pas d'invention, sources, dates), et `SEARCH_METHOD` : la méthode de recherche d'alternance (vocabulaire à varier, sites à consulter, annonce d'origine, contrôles par offre) |
| `format.ts` | conversion profil / critères / offre / entreprise en texte, liste de ce qui est déjà suivi, date du jour |

## Structure

```
src/
  components/  Sidebar, Header, StatCard, WeekStrip (semaine de l'accueil), JobTable, JobPanel (détail), JobCard, KanbanBoard, CompanyTable, CompanyPromptBar et CompanyPromptParts (prompt des entreprises), SearchFilters,
               ProfileForm, SearchCriteriaForm, PromptModal, ImportJsonModal, JobDetailsModal,
               StatusBadge, ScoreBadge, EmptyState, ConfirmDialog, Toast, ContactsSection,
               ProspectStatusSelect, BookmarkletInstall, …
  pages/       Dashboard, Profile, Criteria, Search, Prospection, Capture, Jobs, Kanban, Companies,
               CompanyDetail, Data
  hooks/       useStore (état + persistance), useToast, useUi (modales globales), useJobActions (gestes rapides), useCopyPrompt, useAutosave, useDraft
  lib/         db.ts (IndexedDB + migrations), factories.ts, clipboard.ts
  services/    storage.ts, claudeParser.ts, claudeImport.ts, backup.ts,
               tabSync.ts (synchronisation des onglets), capture.ts (bouton de capture), companyDirectory.ts (registre des entreprises, API Géo),
               cvExport.ts (texte, Word), spellcheck.ts (LanguageTool), pdfText.ts (lecture du CV PDF)
  prompts/     modèles de prompts
  types/       Profile, SearchCriteria, Company, JobOffer, Application, ClaudeAnalysis, PromptResult,
               FollowUpTask, AppSettings, …
  utils/       dates, url, dedupe, csv, tasks, week (semaine et échéances), jobFilters, jobBoards, peopleSearch, contacts, companies (entreprise déjà traitée), availability, ats, text,
               textSearch (recherche), privacy (coordonnées), schools (écoles)
  data/        constantes (statuts…), données de démonstration, sectors.ts : secteurs proposés
               en prospection (codes NAF) et tranches d'effectif, titleFamilies.ts : intitulés suggérés
  test/        aide aux tests de composants ; les tests sont à côté du code (`*.test.ts`)
```

## Limites connues

- Pas de lecture automatique des offres (choix volontaire : aucun scraping).
- Le bouton de capture dépend de ce que chaque site publie : la plupart des sites d'emploi fournissent des données d'offre structurées, mais pas tous. Sans elles, seuls le titre, l'adresse et le texte que vous aviez sélectionné sont repris. Il s'installe sur ordinateur (barre de favoris) et reste lié à l'adresse du site depuis lequel vous l'avez installé.
- La prospection cherche par secteur d'activité officiel (code NAF). Le rayon, limité à 50 km, retient les communes dont le centre est dans le cercle ; les distances sont à vol d'oiseau. Les codes sont ceux de la nomenclature NAF en vigueur en 2026 : elle change en 2027, à recontrôler à ce moment-là.
- Les adresses des sites d'emploi ont été relevées en décembre 2026 : un site peut changer ses paramètres sans prévenir (tout est dans `src/utils/jobBoards.ts`).
- La taille est celle de l'entreprise entière, pas de l'établissement local.
- Les recherches de personnes ouvrent LinkedIn ou Google : l'application ne lit pas les résultats, c'est à vous d'ajouter le contact retenu.
- Le score ATS est une estimation (voir *CV adapté*) : un logiciel de tri précis peut noter autrement. L'extraction du CV PDF ne fonctionne que si le PDF contient du texte (pas un scan) ; une mise en page en colonnes peut mélanger des lignes.
- Les bibliothèques Word (`docx`) et PDF (`pdfjs-dist`) ne sont chargées qu'à leur première utilisation.
- Claude ne publie pas de longueur maximale par message. Le seuil de 45 000 caractères (`MAX_PROMPT_CHARS` dans `src/prompts/companyCvs.ts`) est une marge de prudence, et les 10 entreprises conseillées par prompt une estimation. Le prompt des entreprises se termine par « Fin des données » et demande à Claude de signaler si cette ligne manque.
- Des utilisateurs ont signalé que Claude ne lisait pas un long texte collé, affiché comme une pièce jointe. Si cela arrive, collez-le sans mise en forme (Ctrl + Maj + V).
- Les données sont liées à un navigateur : passez par l'export/import JSON pour changer d'appareil.
