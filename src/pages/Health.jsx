import { useState } from 'react'
import { Upload, Leaf } from 'lucide-react'
import './Health.css'

export default function Health(){
  const [status,setStatus]=useState('')
  return <main className="page-section"><div className="container"><div className="page-heading"><span className="kicker">Plant Health</span><h1>Өсүмдүк абалы</h1></div><div className="health-layout"><section className="health-form"><label>Өсүмдүктү тандаңыз<select><option>Monstera</option><option>Fiddle Leaf Fig</option></select></label><label>Жалбырактын өзгөрүшү<textarea value={status} onChange={e=>setStatus(e.target.value)} placeholder="Мисалы: жалбырак учтары саргайып жатат"/></label><label>Сүрөткө сүрөт кошуу</label><button className="upload-box" type="button"><Upload/><span>Сүрөт жүктөө</span></button><button className="button primary">Абалды сактоо</button></section><aside className="health-history"><span className="kicker">Өсүү тарыхы</span><div className="empty-state"><Leaf/><h3>Жазуулар жок</h3><p>Биринчи абалды жана сүрөттү кошуңуз.</p></div></aside></div></div></main>
}
