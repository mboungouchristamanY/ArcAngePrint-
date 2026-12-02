export const BRAND = {
  name: 'ArcAngePrint',
  tagline: 'Impression numérique · Diata, Brazzaville',
  phone: '+242 06 000 00 00',
  whatsapp: '242060000000',
  email: 'atelier@arcangeprint.cg',
  address: 'Quartier Diata, non loin de l’aéroport international de Maya-Maya · Brazzaville',
  hours: 'Lun – Sam · 8h à 20h',
}

export const DEFAULT_RATES = {
  bw: 15,
  color: 50,
  bwBackup: 35,
  colorBackup: 60,
  deliveryExpress: 1500,
}

export const PAPER_OPTIONS = [
  { id: 'standard', label: 'A4 standard', detail: '80 g/m² · blanc' },
  { id: 'premium', label: 'A4 premium', detail: '120 g/m² · satiné' },
  { id: 'recycled', label: 'A4 recyclé', detail: '80 g/m² · écologique' },
  { id: 'a3', label: 'A3 plié', detail: 'Format affiche plié A4' },
]

export const BINDING_OPTIONS = [
  { id: 'none', label: 'Sans reliure', detail: 'Feuilles libres' },
  { id: 'staple', label: 'Agrafe', detail: 'Carnet léger' },
  { id: 'spiral', label: 'Spirale', detail: 'Document robuste' },
  { id: 'wireo', label: 'Wire-O', detail: 'Finition premium' },
]

export const DELIVERY_OPTIONS = [
  { id: 'pickup', label: 'Retrait atelier', detail: 'Diata · Brazzaville', price: 0, icon: 'storefront' },
  { id: 'express', label: 'Livraison express', detail: 'Brazzaville intra-muros · 2 h', priceKey: 'deliveryExpress', icon: 'moped' },
]

export const MISSING_FILE_MESSAGE =
  'Il manque votre fichier : déposez-le et attendez la fin de l’envoi avant de valider.'

export const ORDER_STAGES = [
  { id: 'recu', label: 'Commande reçue', icon: 'inbox', detail: 'Fichier déposé, heure notée.' },
  { id: 'preflight', label: 'Vérification du fichier', icon: 'tune', detail: 'Marges, polices et couleurs regardées une à une.' },
  { id: 'impression', label: 'Sur la presse', icon: 'print', detail: 'Feuille par feuille, sous vos yeux.' },
  { id: 'finition', label: 'Coupe & reliure', icon: 'auto_awesome', detail: 'Coupe, pelliculage, agrafage ou spirale.' },
  { id: 'pret', label: 'Prêt au comptoir', icon: 'local_shipping', detail: 'Contrôlé, emballé, à récupérer.' },
]

export const SERVICES = [
  {
    id: 'impression',
    title: 'Documents & mémoires',
    detail: 'Mémoires, dossiers, supports de cours. Noir & blanc ou couleur, au tarif de l’atelier.',
    icon: 'print',
    accent: 'blue',
    tag: 'Atelier Diata',
  },
  {
    id: 'reliure',
    title: 'Reliure & finition',
    detail: 'Spirale, Wire-O, agrafage. Des documents qui s’ouvrent à plat et tiennent au quotidien.',
    icon: 'auto_awesome',
    accent: 'green',
    tag: 'Finition incluse',
  },
  {
    id: 'flyers',
    title: 'Flyers & affiches',
    detail: 'A5, A4 ou A3. Papier 120 g, coupe nette, prêt le jour même pour vos lancements.',
    icon: 'layers',
    accent: 'amber',
    tag: 'Papier premium',
  },
  {
    id: 'cartes',
    title: 'Cartes de visite',
    detail: 'Cartes 350 g, mat ou satiné. Pratique pour les réassorts de dernière minute.',
    icon: 'badge',
    accent: 'violet',
    tag: 'Livraison 2 h',
  },
  {
    id: 'photo',
    title: 'Tirages photo',
    detail: 'Tirages photo et posters. Couleurs contrôlées sur place, avant livraison.',
    icon: 'photo_library',
    accent: 'rose',
    tag: 'Rendu fidèle',
  },
  {
    id: 'entreprise',
    title: 'Documents d’entreprise',
    detail: 'Rapports, brochures, catalogues. Une seule commande, du fichier au paquet.',
    icon: 'business_center',
    accent: 'navy',
    tag: 'Comptes pro',
  },
]

export const REVIEWS = [
  {
    name: 'Awa D.',
    role: 'Étudiante en droit',
    text: 'Un mémoire de 84 pages relié en spirale pendant une coupure. Je l’ai récupéré à 17 h, comme promis.',
    stars: 5,
  },
  {
    name: 'Moussa K.',
    role: 'Agence Wôyof',
    text: '200 flyers A5 pour un lancement, couleurs fidèles, livrés à Diata avant 15 h. On a pu tout installer le jour même.',
    stars: 5,
  },
  {
    name: 'Fatou S.',
    role: 'Gérante, cabinet médical',
    text: 'On envoie nos rapports chaque mois. Le chat évite les allers-retours et on sait toujours où ça en est.',
    stars: 5,
  },
]
