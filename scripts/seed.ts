import { db } from '../src/lib/db'
import { v4 as uuid } from 'uuid'

async function main() {
  console.log('🌱 Début du seed GéoCadastre...')

  // ============================================================
  // 1. TYPES D'OPÉRATIONS
  // ============================================================
  const operations = [
    { code: 'BORNAGE', libelle: 'Bornage', description: 'Délimitation de propriété', ordre: 1 },
    { code: 'MORCELLEMENT', libelle: 'Morcellement', description: 'Division d\'une parcelle en plusieurs lots', ordre: 2 },
    { code: 'FUSION', libelle: 'Fusion', description: 'Réunion de plusieurs parcelles', ordre: 3 },
    { code: 'LOTISSEMENT', libelle: 'Lotissement', description: 'Division d\'une parcelle pour créer un lotissement', ordre: 4 },
    { code: 'MUTATION', libelle: 'Mutation', description: 'Transfert de propriété', ordre: 5 },
    { code: 'REGULARISATION', libelle: 'Régularisation', description: 'Régularisation foncière', ordre: 6 },
    { code: 'AUTRE', libelle: 'Autres opérations cadastrales', description: 'Autre type d\'opération', ordre: 7 },
  ]
  const opMap: Record<string, any> = {}
  for (const op of operations) {
    opMap[op.code] = await db.operationType.create({ data: op })
  }

  // ============================================================
  // 2. TYPES DE DOCUMENTS
  // ============================================================
  const docs = [
    { code: 'RECU_VENTE', libelle: 'Reçu de vente', description: 'Reçu de vente du terrain ou acte de vente', obligatoire: true },
    { code: 'PLAN_PROJET', libelle: 'Plan de projet / Plan de situation', description: 'Plan de situation ou plan de masse du projet', obligatoire: true },
    { code: 'MANDAT', libelle: 'Mandat de géomètre', description: 'Mandat ou procuration donnée au géomètre agréé', obligatoire: true },
    { code: 'IDENTITE', libelle: "Pièce d'identité", description: "Carte nationale d'identité ou passeport du propriétaire", obligatoire: true },
    { code: 'TITRE_FONCIER', libelle: 'Titre foncier', description: 'Titre de propriété foncière existant', obligatoire: false },
    { code: 'ACTE_PROPRIETE', libelle: 'Acte de propriété', description: 'Acte notarié de propriété ou certificat de propriété', obligatoire: false },
    { code: 'CERTIFICAT_URBANISME', libelle: 'Certificat d\'urbanisme', description: 'Certificat d\'urbanisme délivré par la mairie', obligatoire: false },
    { code: 'PLAN_BORNAGE', libelle: 'Plan de bornage antérieur', description: 'Plan de bornage existant le cas échéant', obligatoire: false },
    { code: 'JUSTIFICATIF_DOMICILE', libelle: 'Justificatif de domicile', description: 'Facture d\'eau, d\'électricité ou quittance de loyer', obligatoire: false },
    { code: 'ATTESTATION_NON_CONSTRUCTION', libelle: 'Attestation de non-construction', description: 'Attestation certifiant l\'absence de construction illégale', obligatoire: false },
    { code: 'NIF', libelle: 'NIF (Numéro d\'Identification Fiscale)', description: 'Document justifiant le NIF du propriétaire', obligatoire: false },
    { code: 'AUTRE', libelle: 'Autre document', description: 'Tout autre document jugé utile au dossier', obligatoire: false },
  ]
  const docMap: Record<string, any> = {}
  for (const d of docs) {
    docMap[d.code] = await db.documentType.create({ data: d })
  }

  // ============================================================
  // 3. UTILISATEURS (4 rôles)
  // ============================================================
  const superAdmin = await db.user.create({
    data: {
      email: 'superadmin@geocadastre.gov',
      password: 'admin123',
      name: 'Super Administrateur',
      role: 'SUPER_ADMIN',
      phone: '+228 90 00 00 00',
    },
  })

  const admin = await db.user.create({
    data: {
      email: 'admin@geocadastre.gov',
      password: 'admin123',
      name: 'Direction OGT',
      role: 'ADMIN',
      phone: '+228 91 00 00 00',
    },
  })

  const clients = [
    { email: 'koffi.client@email.com', name: 'Koffi Mensah', nif: 'NIF-100234567', phone: '+228 90 11 22 33', address: 'Quartier Hedzranawoé, Lomé' },
    { email: 'aya.client@email.com', name: 'Aya Kouassi', nif: 'NIF-100345678', phone: '+228 90 22 33 44', address: 'Quartier Adidogomé, Lomé' },
    { email: 'komlan.client@email.com', name: 'Komlan Dodji', nif: 'NIF-100456789', phone: '+228 90 33 44 55', address: 'Quartier Bè, Lomé' },
    { email: 'afidegnon.client@email.com', name: 'Afidegnon Afi', nif: 'NIF-100567890', phone: '+228 90 44 55 66', address: 'Avenue du Mono, Aného' },
  ]
  const clientUsers: any[] = []
  for (const c of clients) {
    const u = await db.user.create({
      data: {
        email: c.email,
        password: 'client123',
        name: c.name,
        role: 'CLIENT',
        phone: c.phone,
        client: { create: { nif: c.nif, address: c.address } },
      },
    })
    clientUsers.push({ ...u, nif: c.nif, address: c.address, phone: c.phone })
  }

  const geos = [
    { email: 'agbodjan.geo@cab-geo.tg', name: 'Agbodjan Kossi', numero: 'AGR-001-2018', cabinet: 'Cabinet Agbodjan & Associés', zone: 'Lomé - Golfe', specialite: 'Bornage, Lotissement' },
    { email: 'dossa.geo@topo.tg', name: 'Dossa Yaovi', numero: 'AGR-002-2019', cabinet: 'Topo Services', zone: 'Lomé - Maritime', specialite: 'Morcellement, Fusion' },
    { email: 'lawson.geo@geoland.tg', name: 'Lawson-Mensah Afi', numero: 'AGR-003-2020', cabinet: 'GéoLand SARL', zone: 'Kara - Centrale', specialite: 'Bornage, Régularisation' },
    { email: 'tchaa.geo@cabinet-tchaa.tg', name: 'Tchaa Komlan', numero: 'AGR-004-2021', cabinet: 'Cabinet Tchaa', zone: 'Sokodé - Centrale', specialite: 'Mutation, Lotissement' },
    { email: 'afan.geo@afangeo.tg', name: 'Afan Atsu', numero: 'AGR-005-2022', cabinet: 'AfanGéo', zone: 'Atakpamé - Plateaux', specialite: 'Bornage, Morcellement' },
  ]
  const geoUsers: any[] = []
  for (const g of geos) {
    const u = await db.user.create({
      data: {
        email: g.email,
        password: 'geo123',
        name: g.name,
        role: 'GEOMETRE',
        phone: '+228 9' + Math.floor(10000000 + Math.random() * 89999999).toString(),
        geometre: {
          create: { numeroAgrement: g.numero, cabinet: g.cabinet, zoneIntervention: g.zone, specialite: g.specialite, statut: 'ACTIF' },
        },
      },
    })
    const geo = await db.geometre.findUnique({ where: { userId: u.id } })
    geoUsers.push({ ...u, geometreId: geo!.id, numero: g.numero, cabinet: g.cabinet, zone: g.zone, specialite: g.specialite })
  }

  console.log(`✅ ${clientUsers.length} clients, ${geoUsers.length} géomètres créés`)

  // ============================================================
  // 4. DOSSIERS
  // ============================================================
  const communes = ['Lomé', 'Sokodé', 'Kara', 'Atakpamé', 'Aného', 'Kpalimé', 'Dapaong']
  const quartiers = ['Hedzranawoé', 'Adidogomé', 'Bè', 'Tokoin', 'Agoè', 'Nyékonakpoè', 'Kilikpa']
  const statuts = ['BROUILLON', 'SOUMIS', 'EN_CONTROLE', 'CORRECTION_DEMANDEE', 'VALIDE', 'PRET_DEPOT', 'DEPOSE', 'EN_TRAITEMENT', 'TRAITE', 'REFUSE']

  const dossierList: any[] = []
  let counter = 1

  for (const c of clientUsers) {
    const nbDossiers = 2 + Math.floor(Math.random() * 3)
    for (let i = 0; i < nbDossiers; i++) {
      const geo = geoUsers[Math.floor(Math.random() * geoUsers.length)]
      const op = operations[Math.floor(Math.random() * operations.length)]
      const statut = statuts[Math.floor(Math.random() * statuts.length)]
      const commune = communes[Math.floor(Math.random() * communes.length)]
      const quartier = quartiers[Math.floor(Math.random() * quartiers.length)]
      const nb = counter++
      const numero = `DOS-2025-${nb.toString().padStart(3, '0')}`

      const now = new Date()
      const dateSoumission = statut !== 'BROUILLON' ? new Date(now.getTime() - Math.random() * 60 * 24 * 3600 * 1000) : null
      const dateValidation = ['VALIDE', 'PRET_DEPOT', 'DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(statut) ? new Date(now.getTime() - Math.random() * 30 * 24 * 3600 * 1000) : null
      const dateDepot = ['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(statut) ? new Date(now.getTime() - Math.random() * 15 * 24 * 3600 * 1000) : null
      const dateTraitement = statut === 'TRAITE' ? new Date(now.getTime() - Math.random() * 5 * 24 * 3600 * 1000) : null

      const superficie = 200 + Math.random() * 2000

      const dossier = await db.dossier.create({
        data: {
          numero,
          clientId: c.id,
          geometreId: statut !== 'BROUILLON' ? geo.geometreId : (Math.random() > 0.5 ? geo.geometreId : null),
          clientName: c.name,
          clientNif: c.nif,
          clientPhone: c.phone,
          clientAddress: c.address,
          clientEmail: c.email,
          operationTypeId: opMap[op.code].id,
          referenceParcelle: `P-${Math.floor(10000 + Math.random() * 89999)}`,
          commune,
          prefecture: 'Golfe',
          canton: 'Canton 1',
          quartier,
          superficie: Math.round(superficie * 100) / 100,
          description: `Opération de ${op.libelle.toLowerCase()} sur une parcelle située à ${quartier}, ${commune}.`,
          statut,
          motifRefus: statut === 'REFUSE' ? 'Documents incomplets et plan DXF non conforme aux normes.' : null,
          commentaireCorrection: statut === 'CORRECTION_DEMANDEE' ? 'Veuillez fournir un acte de propriété à jour et corriger la superficie dans le DXF.' : null,
          dateSoumission,
          dateValidation,
          dateDepot,
          dateTraitement,
        },
      })
      dossierList.push({ ...dossier, opCode: op.code, opLibelle: op.libelle })

      // Documents
      const nbDocs = 3 + Math.floor(Math.random() * 3)
      for (let j = 0; j < nbDocs; j++) {
        const dt = docs[j % docs.length]
        const docStatut = statut === 'REFUSE' ? 'REJETE' : (['VALIDE', 'PRET_DEPOT', 'DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(statut) ? 'VALIDE' : 'EN_ATTENTE')
        await db.document.create({
          data: {
            dossierId: dossier.id,
            documentTypeId: docMap[dt.code].id,
            nom: `${dt.libelle} - ${c.name}`,
            fileName: `${dt.code.toLowerCase()}_${dossier.numero}.pdf`,
            fileSize: 50000 + Math.floor(Math.random() * 500000),
            mimeType: 'application/pdf',
            url: `/uploads/${dt.code.toLowerCase()}_${dossier.numero}.pdf`,
            auteurId: c.id,
            statut: docStatut,
            vignetteGeneree: ['PRET_DEPOT', 'DEPOSE', 'TRAITE'].includes(statut) && j < 2,
          },
        })
      }

      // DXF
      const valid = statut !== 'REFUSE'
      const geojson = generatePolygonGeoJSON()
      await db.dxfFile.create({
        data: {
          dossierId: dossier.id,
          fileName: `plan_${dossier.numero}.dxf`,
          fileSize: 100000 + Math.floor(Math.random() * 500000),
          layers: '["PARCELLE","BORNES","TEXTE","LIMITES"]',
          coordSystem: 'WGS84 / UTM zone 31N (EPSG:32631)',
          geometry: geojson,
          valid,
          errors: valid ? null : '["Couche LIMITES manquante","Géométrie non fermée"]',
        },
      })

      // Vignettes
      if (['PRET_DEPOT', 'DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(statut)) {
        const docsOfDossier = await db.document.findMany({ where: { dossierId: dossier.id } })
        for (let k = 0; k < Math.min(2, docsOfDossier.length); k++) {
          const doc = docsOfDossier[k]
          const vigId = `VIG-2025-${(counter * 10 + k).toString().padStart(6, '0')}`
          await db.vignette.create({
            data: {
              identifiant: vigId,
              dossierId: dossier.id,
              documentId: doc.id,
              geometreId: geo.geometreId,
              numeroAgrement: geo.numero,
              numeroDossier: dossier.numero,
              qrCode: JSON.stringify({ vigId, dossier: dossier.numero, geo: geo.numero, date: new Date().toISOString() }),
              signature: `SIG-${uuid().slice(0, 8).toUpperCase()}`,
            },
          })
          await db.document.update({ where: { id: doc.id }, data: { vignetteGeneree: true } })
        }
      }

      // Historique des statuts
      const historyItems = buildHistory(statut, geo.name)
      for (const h of historyItems) {
        await db.statusHistory.create({
          data: {
            dossierId: dossier.id,
            ancienStatut: h.ancien,
            nouveauStatut: h.nouveau,
            commentaire: h.commentaire,
            createdAt: new Date(now.getTime() - h.daysAgo * 24 * 3600 * 1000),
          },
        })
      }

      // Parcelle si dossier traité/déposé
      if (['DEPOSE', 'EN_TRAITEMENT', 'TRAITE'].includes(statut)) {
        const center = parseCenter(geojson)
        await db.parcelle.create({
          data: {
            reference: dossier.referenceParcelle || `P-${Math.floor(10000 + Math.random() * 89999)}`,
            superficie: dossier.superficie || 500,
            commune: dossier.commune,
            prefecture: dossier.prefecture || 'Golfe',
            canton: dossier.canton || 'Canton 1',
            quartier: dossier.quartier || 'Centre',
            proprietaire: c.name,
            geometry: geojson,
            centerLat: center.lat,
            centerLng: center.lng,
            operationType: op.libelle,
            geometreId: geo.geometreId,
            dateOperation: dateDepot,
            statut: statut === 'TRAITE' ? 'TRAITE' : 'DEPOSE',
            dossierId: dossier.id,
          },
        })
      }
    }
  }
  console.log(`✅ ${dossierList.length} dossiers créés`)

  // ============================================================
  // 5. PARCELLES SUPPLÉMENTAIRES POUR LE GÉOPORTAIL
  // ============================================================
  const extraParcelles = [
    { ref: '10245', commune: 'Lomé', quartier: 'Tokoin', prop: 'Badjo Koffi', op: 'Bornage', sup: 850 },
    { ref: '10246', commune: 'Lomé', quartier: 'Agoè', prop: 'Amegan Kossi', op: 'Morcellement', sup: 1200 },
    { ref: '10247', commune: 'Kara', quartier: 'Kpawa', prop: 'Woyome Afi', op: 'Lotissement', sup: 2300 },
    { ref: '10248', commune: 'Sokodé', quartier: 'Centre', prop: 'Tchalla Komlan', op: 'Mutation', sup: 600 },
    { ref: '10249', commune: 'Kpalimé', quartier: 'Hédzé', prop: 'Dzrogba Mensah', op: 'Bornage', sup: 1100 },
    { ref: '10250', commune: 'Aného', quartier: 'Centre', prop: 'Adjovi Koffi', op: 'Régularisation', sup: 450 },
    { ref: '10251', commune: 'Atakpamé', quartier: 'Centre', prop: 'Agbo Afi', op: 'Fusion', sup: 1800 },
    { ref: '10252', commune: 'Dapaong', quartier: 'Centre', prop: 'Pare Yaovi', op: 'Bornage', sup: 720 },
  ]
  for (const p of extraParcelles) {
    const gj = generatePolygonGeoJSON()
    const c = parseCenter(gj)
    const geo = geoUsers[Math.floor(Math.random() * geoUsers.length)]
    const date = new Date(2023 + Math.floor(Math.random() * 3), Math.floor(Math.random() * 12), Math.floor(Math.random() * 28))
    const parc = await db.parcelle.create({
      data: {
        reference: p.ref,
        superficie: p.sup,
        commune: p.commune,
        prefecture: 'Région',
        quartier: p.quartier,
        proprietaire: p.prop,
        geometry: gj,
        centerLat: c.lat,
        centerLng: c.lng,
        operationType: p.op,
        geometreId: geo.geometreId,
        dateOperation: date,
        statut: 'TRAITE',
      },
    })
    await db.operationParcelle.create({
      data: {
        parcelleId: parc.id,
        date: new Date(2023, 3, 15),
        typeOperation: 'Bornage initial',
        geometreNom: 'Géomètre précédent',
        statut: 'TRAITE',
      },
    })
    await db.operationParcelle.create({
      data: {
        parcelleId: parc.id,
        date,
        typeOperation: p.op,
        geometreNom: geo.name,
        statut: 'TRAITE',
      },
    })
  }
  console.log(`✅ ${extraParcelles.length} parcelles supplémentaires pour le géoportail`)

  // ============================================================
  // 6. NOTIFICATIONS
  // ============================================================
  for (const c of clientUsers) {
    await db.notification.create({
      data: {
        userId: c.id,
        type: 'DOSSIER_RECU',
        titre: 'Dossier reçu',
        message: 'Votre dossier a bien été transmis au géomètre agréé. Vous serez notifié de son évolution.',
        lu: Math.random() > 0.5,
      },
    })
    await db.notification.create({
      data: {
        userId: c.id,
        type: 'STATUT_CHANGE',
        titre: 'Mise à jour de statut',
        message: 'Le statut d\'un de vos dossiers a été mis à jour.',
        lu: Math.random() > 0.5,
      },
    })
  }
  for (const g of geoUsers) {
    await db.notification.create({
      data: {
        userId: g.id,
        type: 'NOUVEAU_DOSSIER',
        titre: 'Nouveau dossier attribué',
        message: 'Un nouveau dossier vous a été attribué par un client.',
        lu: Math.random() > 0.5,
      },
    })
  }
  await db.notification.create({
    data: {
      userId: admin.id,
      type: 'ALERTE',
      titre: 'Activité anormale détectée',
      message: 'Un géomètre a déposé plus de 15 dossiers en 24h. Vérification recommandée.',
      lu: false,
    },
  })
  console.log(`✅ Notifications créées`)

  // ============================================================
  // 7. JOURNAL D'AUDIT
  // ============================================================
  const auditActions = ['CREATE_DOSSIER', 'UPDATE_DOSSIER', 'VALIDATE', 'REFUSE', 'GENERATE_VIGNETTE', 'DEPOT_CADASTRE', 'LOGIN', 'CORRECTION_DEMANDEE']
  for (let i = 0; i < 30; i++) {
    const u = [superAdmin, admin, ...clientUsers, ...geoUsers][Math.floor(Math.random() * (2 + clientUsers.length + geoUsers.length))]
    const action = auditActions[Math.floor(Math.random() * auditActions.length)]
    const dossier = dossierList[Math.floor(Math.random() * dossierList.length)]
    await db.auditLog.create({
      data: {
        userId: u.id,
        action,
        entityType: action === 'LOGIN' ? 'AUTH' : 'DOSSIER',
        entityId: action === 'LOGIN' ? u.id : dossier.id,
        ipAddress: `192.168.1.${Math.floor(Math.random() * 255)}`,
        details: `Action ${action} effectuée par ${u.name}`,
        dossierId: action === 'LOGIN' ? null : dossier.id,
        createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 3600 * 1000),
      },
    })
  }
  console.log(`✅ Journal d'audit (30 entrées)`)

  // ============================================================
  // 8. PARAMÈTRES SYSTÈME
  // ============================================================
  await db.systemSetting.createMany({
    data: [
      { key: 'CADASTRE_API_URL', value: 'https://api.cadastre.gov.tg/depot', description: 'URL de l\'API officielle du Cadastre' },
      { key: 'MAX_DXF_SIZE', value: '52428800', description: 'Taille maximale du fichier DXF (bytes)' },
      { key: 'VIGNETTE_PREFIX', value: 'VIG', description: 'Préfixe des identifiants de vignette' },
      { key: 'NOTIFICATION_EMAIL', value: 'true', description: 'Activer les notifications par email' },
      { key: 'NOTIFICATION_SMS', value: 'false', description: 'Activer les notifications par SMS' },
    ],
  })
  console.log(`✅ Paramètres système`)

  console.log('\n🎉 Seed terminé avec succès !')
  console.log('\n📋 Comptes de connexion :')
  console.log('  Super Admin  : superadmin@geocadastre.gov / admin123')
  console.log('  Admin OGT    : admin@geocadastre.gov / admin123')
  console.log('  Géomètre     : agbodjan.geo@cab-geo.tg / geo123')
  console.log('  Client       : koffi.client@email.com / client123')
}

function generatePolygonGeoJSON(): string {
  const lat = 6.1 + (Math.random() - 0.5) * 1.5
  const lng = 1.2 + (Math.random() - 0.5) * 1.5
  const size = 0.005 + Math.random() * 0.01
  const points: [number, number][] = []
  const sides = 4 + Math.floor(Math.random() * 3)
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * 2 * Math.PI
    points.push([
      lng + Math.cos(angle) * size + (Math.random() - 0.5) * 0.001,
      lat + Math.sin(angle) * size + (Math.random() - 0.5) * 0.001,
    ])
  }
  points.push(points[0])
  return JSON.stringify({ type: 'Polygon', coordinates: [points] })
}

function parseCenter(geojson: string): { lat: number; lng: number } {
  try {
    const gj = JSON.parse(geojson)
    const coords = gj.coordinates[0]
    let lat = 0, lng = 0
    coords.forEach((c: [number, number]) => { lng += c[0]; lat += c[1] })
    return { lat: lat / coords.length, lng: lng / coords.length }
  } catch {
    return { lat: 6.17, lng: 1.35 }
  }
}

function buildHistory(statut: string, geoName: string) {
  const flow: Record<string, { ancien: string | null; nouveau: string; commentaire: string; daysAgo: number }[]> = {
    BROUILLON: [{ ancien: null, nouveau: 'BROUILLON', commentaire: 'Dossier créé par le client', daysAgo: 1 }],
    SOUMIS: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Dossier créé', daysAgo: 8 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Dossier soumis au géomètre', daysAgo: 7 },
    ],
    EN_CONTROLE: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Dossier créé', daysAgo: 10 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 9 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: `Géomètre ${geoName} a ouvert le dossier`, daysAgo: 5 },
    ],
    CORRECTION_DEMANDEE: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 12 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 11 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle en cours', daysAgo: 7 },
      { ancien: 'EN_CONTROLE', nouveau: 'CORRECTION_DEMANDEE', commentaire: 'Correction demandée', daysAgo: 3 },
    ],
    VALIDE: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 15 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 14 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle', daysAgo: 10 },
      { ancien: 'EN_CONTROLE', nouveau: 'VALIDE', commentaire: 'Dossier validé', daysAgo: 6 },
    ],
    PRET_DEPOT: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 18 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 17 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle', daysAgo: 12 },
      { ancien: 'EN_CONTROLE', nouveau: 'VALIDE', commentaire: 'Validé', daysAgo: 8 },
      { ancien: 'VALIDE', nouveau: 'PRET_DEPOT', commentaire: 'Vignettes générées - prêt pour dépôt', daysAgo: 4 },
    ],
    DEPOSE: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 22 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 21 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle', daysAgo: 16 },
      { ancien: 'EN_CONTROLE', nouveau: 'VALIDE', commentaire: 'Validé', daysAgo: 12 },
      { ancien: 'VALIDE', nouveau: 'PRET_DEPOT', commentaire: 'Prêt', daysAgo: 8 },
      { ancien: 'PRET_DEPOT', nouveau: 'DEPOSE', commentaire: 'Déposé auprès du Cadastre', daysAgo: 3 },
    ],
    EN_TRAITEMENT: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 25 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 24 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle', daysAgo: 19 },
      { ancien: 'EN_CONTROLE', nouveau: 'VALIDE', commentaire: 'Validé', daysAgo: 15 },
      { ancien: 'VALIDE', nouveau: 'PRET_DEPOT', commentaire: 'Prêt', daysAgo: 11 },
      { ancien: 'PRET_DEPOT', nouveau: 'DEPOSE', commentaire: 'Déposé', daysAgo: 6 },
      { ancien: 'DEPOSE', nouveau: 'EN_TRAITEMENT', commentaire: 'Cadastre : en cours de traitement', daysAgo: 2 },
    ],
    TRAITE: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 30 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 29 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle', daysAgo: 24 },
      { ancien: 'EN_CONTROLE', nouveau: 'VALIDE', commentaire: 'Validé', daysAgo: 20 },
      { ancien: 'VALIDE', nouveau: 'PRET_DEPOT', commentaire: 'Prêt', daysAgo: 15 },
      { ancien: 'PRET_DEPOT', nouveau: 'DEPOSE', commentaire: 'Déposé', daysAgo: 10 },
      { ancien: 'DEPOSE', nouveau: 'EN_TRAITEMENT', commentaire: 'En traitement', daysAgo: 5 },
      { ancien: 'EN_TRAITEMENT', nouveau: 'TRAITE', commentaire: 'Dossier traité par le Cadastre', daysAgo: 1 },
    ],
    REFUSE: [
      { ancien: null, nouveau: 'BROUILLON', commentaire: 'Créé', daysAgo: 12 },
      { ancien: 'BROUILLON', nouveau: 'SOUMIS', commentaire: 'Soumis', daysAgo: 11 },
      { ancien: 'SOUMIS', nouveau: 'EN_CONTROLE', commentaire: 'Contrôle', daysAgo: 7 },
      { ancien: 'EN_CONTROLE', nouveau: 'REFUSE', commentaire: 'Dossier refusé', daysAgo: 3 },
    ],
  }
  return flow[statut] || flow.BROUILLON
}

main()
  .catch((e) => {
    console.error('❌ Erreur seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
