import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

async function getSession() {
  const cookieStore = await cookies()
  const s = cookieStore.get('session')
  if (!s?.value) return null
  return db.user.findUnique({
    where: { id: s.value },
    include: { client: true, geometre: true },
  })
}

const STATUT_FLOW: Record<string, { nouveau: string; roles: string[]; notifType?: string; notifTitle?: string; notifMsg?: string; recipient?: 'CLIENT' | 'GEOMETRE' | 'ADMIN' }> = {
  SOUMETTRE: {
    nouveau: 'SOUMIS',
    roles: ['CLIENT'],
    notifType: 'DOSSIER_RECU',
    notifTitle: 'Nouveau dossier reçu',
    notifMsg: 'Un client vous a transmis un dossier pour contrôle.',
    recipient: 'GEOMETRE',
  },
  OUVRIR_CONTROLE: {
    nouveau: 'EN_CONTROLE',
    roles: ['GEOMETRE', 'ADMIN'],
  },
  DEMANDER_CORRECTION: {
    nouveau: 'CORRECTION_DEMANDEE',
    roles: ['GEOMETRE', 'ADMIN'],
    notifType: 'CORRECTION_DEMANDEE',
    notifTitle: 'Correction demandée',
    notifMsg: 'Le géomètre a demandé une correction sur votre dossier.',
    recipient: 'CLIENT',
  },
  VALIDER: {
    nouveau: 'VALIDE',
    roles: ['GEOMETRE', 'ADMIN'],
    notifType: 'DOSSIER_VALIDE',
    notifTitle: 'Dossier validé',
    notifMsg: 'Votre dossier a été validé par le géomètre.',
    recipient: 'CLIENT',
  },
  REFUSER: {
    nouveau: 'REFUSE',
    roles: ['GEOMETRE', 'ADMIN'],
    notifType: 'DOSSIER_REFUSE',
    notifTitle: 'Dossier refusé',
    notifMsg: 'Votre dossier a été refusé.',
    recipient: 'CLIENT',
  },
  MARQUER_PRET: {
    nouveau: 'PRET_DEPOT',
    roles: ['GEOMETRE'],
    notifType: 'PRET_DEPOT',
    notifTitle: 'Dossier prêt pour dépôt',
    notifMsg: 'Votre dossier est prêt à être déposé auprès du Cadastre.',
    recipient: 'CLIENT',
  },
  DEPOSER_CADASTRE: {
    nouveau: 'DEPOSE',
    roles: ['GEOMETRE'],
    notifType: 'DEPOT_EFFECTUE',
    notifTitle: 'Dépôt effectué auprès du Cadastre',
    notifMsg: 'Le dépôt de votre dossier a été effectué auprès du Cadastre.',
    recipient: 'CLIENT',
  },
  TRAITER: {
    nouveau: 'TRAITE',
    roles: ['ADMIN', 'GEOMETRE'],
    notifType: 'DOSSIER_TRAITE',
    notifTitle: 'Dossier traité',
    notifMsg: 'Le Cadastre a finalisé le traitement de votre dossier.',
    recipient: 'CLIENT',
  },
  CORRIGER: {
    nouveau: 'SOUMIS',
    roles: ['CLIENT'],
    notifType: 'DOSSIER_CORRIGE',
    notifTitle: 'Dossier corrigé',
    notifMsg: 'Le client a corrigé et renvoyé le dossier.',
    recipient: 'GEOMETRE',
  },
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSession()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    const { id } = await params
    const { action, commentaire, motifRefus } = await req.json()

    const flow = STATUT_FLOW[action]
    if (!flow) return NextResponse.json({ error: 'Action invalide' }, { status: 400 })

    if (!flow.roles.includes(user.role)) {
      return NextResponse.json({ error: 'Action non autorisée pour votre rôle' }, { status: 403 })
    }

    const dossier = await db.dossier.findUnique({
      where: { id },
      include: { geometre: { include: { user: true } }, operationType: true },
    })
    if (!dossier) return NextResponse.json({ error: 'Dossier introuvable' }, { status: 404 })

    const ancienStatut = dossier.statut
    const nouveauStatut = flow.nouveau

    const now = new Date()
    const data: any = { statut: nouveauStatut }
    if (nouveauStatut === 'SOUMIS') data.dateSoumission = now
    if (nouveauStatut === 'VALIDE') data.dateValidation = now
    if (nouveauStatut === 'DEPOSE') data.dateDepot = now
    if (nouveauStatut === 'TRAITE') data.dateTraitement = now
    if (nouveauStatut === 'REFUSE' && motifRefus) data.motifRefus = motifRefus
    if (nouveauStatut === 'CORRECTION_DEMANDEE' && commentaire) data.commentaireCorrection = commentaire

    const updated = await db.dossier.update({ where: { id }, data })

    await db.statusHistory.create({
      data: {
        dossierId: id,
        ancienStatut,
        nouveauStatut,
        utilisateurId: user.id,
        commentaire: commentaire || motifRefus || `Action: ${action}`,
      },
    })

    await db.auditLog.create({
      data: {
        userId: user.id,
        action: `STATUS_${action}`,
        entityType: 'DOSSIER',
        entityId: id,
        oldValue: ancienStatut,
        newValue: nouveauStatut,
        details: `${user.name} a changé le statut de ${dossier.numero} : ${ancienStatut} → ${nouveauStatut}`,
        dossierId: id,
      },
    })

    // Notifications
    if (flow.notifType) {
      let recipientId: string | null = null
      if (flow.recipient === 'CLIENT') recipientId = dossier.clientId
      if (flow.recipient === 'GEOMETRE' && dossier.geometre) recipientId = dossier.geometre.userId
      if (flow.recipient === 'ADMIN') {
        const admin = await db.user.findFirst({ where: { role: 'ADMIN' } })
        recipientId = admin?.id || null
      }
      if (recipientId) {
        await db.notification.create({
          data: {
            userId: recipientId,
            type: flow.notifType,
            titre: flow.notifTitle!,
            message: `${flow.notifMsg} (Dossier ${dossier.numero})`,
            dossierId: id,
          },
        })
      }
    }

    // Si dépôt Cadastre, mettre à jour la parcelle existante ou la créer
    if (action === 'DEPOSER_CADASTRE') {
      const dxf = await db.dxfFile.findFirst({ where: { dossierId: id } })
      let geometry: string | null = dxf?.geometry || null
      let lat = 6.17, lng = 1.35

      if (geometry) {
        try {
          const gj = JSON.parse(geometry)
          const coords = gj.coordinates[0]
          let sumLat = 0, sumLng = 0
          coords.forEach((c: number[]) => { sumLng += c[0]; sumLat += c[1] })
          lat = sumLat / coords.length
          lng = sumLng / coords.length
        } catch {}
      }

      // Si la parcelle existe déjà (créée à l'upload DXF), la mettre à jour
      const existingParcelle = await db.parcelle.findUnique({ where: { dossierId: id } })
      if (existingParcelle) {
        await db.parcelle.update({
          where: { id: existingParcelle.id },
          data: { statut: 'DEPOSE', dateOperation: now },
        })
      } else if (dossier.geometreId) {
        // Créer la parcelle (fallback si pas de DXF valide)
        if (!geometry) {
          geometry = JSON.stringify({ type: 'Polygon', coordinates: [[[0, 0], [0, 0.001], [0.001, 0.001], [0.001, 0], [0, 0]]] })
        }
        await db.parcelle.create({
          data: {
            reference: dossier.referenceParcelle || `P-${Math.floor(10000 + Math.random() * 89999)}`,
            superficie: dossier.superficie || 500,
            commune: dossier.commune,
            prefecture: dossier.prefecture || 'Golfe',
            canton: dossier.canton || 'Canton 1',
            quartier: dossier.quartier || 'Centre',
            proprietaire: dossier.clientName,
            geometry,
            centerLat: lat,
            centerLng: lng,
            operationType: dossier.operationType.libelle,
            geometreId: dossier.geometreId,
            dateOperation: now,
            statut: 'DEPOSE',
            dossierId: id,
          },
        })
      }
    }

    return NextResponse.json({ dossier: updated })
  } catch (e: any) {
    console.error('Status change error:', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}