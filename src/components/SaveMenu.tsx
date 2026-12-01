import { useEffect, useState } from 'react'
import { SaveIcon } from './Icons'
import { copyCode, lastBackup } from '../game/backup'
import { exportSave, importSave, lastSaveTime, useGame } from '../game/store'
import { locale, tr } from '../i18n'

/** « sauvegarde » : rappelle que la partie est enregistrée dans ce navigateur, et permet de l'emporter ailleurs. */
export function SaveMenu() {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [ago, setAgo] = useState<number | null>(null)

  // rafraîchit « enregistrée il y a … » (calculé hors du rendu)
  useEffect(() => {
    if (!open) return
    const update = () => setAgo(lastSaveTime() ? Math.max(0, Math.round((Date.now() - lastSaveTime()) / 1000)) : null)
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [open])

  const copy = async () => {
    const c = exportSave()
    setCode(c)
    setMsg(await copyCode(c) ? tr('Code copié. Colle-le sur l’autre appareil.') : tr('Copie impossible : sélectionne le code ci-dessous.'))
  }
  // charger remplace la partie en cours : on demande une fois
  const [sure, setSure] = useState(false)
  const load = () => {
    if (!code.trim()) return setMsg(tr('Colle d’abord un code.'))
    if (!sure && useGame.getState().stats.allGalets > 5000) { setSure(true); return setMsg(tr('Ça remplace ta partie actuelle. Clique encore sur « charger » pour confirmer.')) }
    setSure(false)
    setMsg(importSave(code) ? tr('Partie chargée.') : tr('Ce code ne ressemble pas à une sauvegarde.'))
  }

  if (!open) return <button className="btn-s" onClick={() => setOpen(true)}><SaveIcon />{tr('sauvegarde')}</button>

  return (
    <div className="save-menu" role="dialog" aria-label={tr('Sauvegarde')}>
      <div className="debug__head">
        <b>{tr('Sauvegarde')}</b>
        <button className="btn-s" onClick={() => { setOpen(false); setMsg('') }}>{tr('fermer')}</button>
      </div>
      <p className="save-menu__text">{tr('Ta partie est enregistrée automatiquement dans ce navigateur, sur cet appareil')}{ago !== null ? tr(' (il y a {0} s)', ago) : ''}{tr('. Chaque personne a la sienne.')}{lastBackup() ? tr(' Dernière copie : {0}.', new Date(lastBackup()).toLocaleDateString(locale, { day: 'numeric', month: 'long' })) : tr(' Tu n’en as pas encore gardé de copie.')}
      </p>
      <p className="save-menu__text">{tr('Pour continuer ailleurs : copie ton code ici, et colle-le sur l’autre appareil.')}</p>
      <textarea
        className="save-menu__code"
        value={code}
        onChange={e => { setCode(e.target.value); setSure(false) }}
        placeholder="LOUTRE-…"
        rows={3}
        spellCheck={false}
      />
      <div className="debug__row">
        <button className="debug__btn" onClick={copy}>{tr('copier mon code')}</button>
        <button className="debug__btn" onClick={load}>{sure ? tr('oui, charger') : tr('charger un code')}</button>
      </div>
      {msg && <div className="save-menu__msg">{msg}</div>}
    </div>
  )
}
