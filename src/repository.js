import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './auth.js';
import { readWorkspace, writeWorkspace } from './storage.js';
import { uid, validateFeature, canApply, cleanEditorFields } from './utils.js';
export class Repository extends EventTarget {
  features = []; queue = []; conflicts = []; scope = 'local'; status = 'local'; busy = false; ready = false; generation = 0;
  constructor({ collectionName = 'mapFeatures', scopePrefix = '', validator = validateFeature } = {}) {
    super(); this.collectionName = collectionName; this.scopePrefix = scopePrefix; this.validator = validator;
  }
  emit() { this.dispatchEvent(new Event('change')); }
  async start(user) {
    this.stop?.(); this.ready = false; this.generation++; const gen = this.generation;
    this.user = user; this.database = db; this.scope = this.scopePrefix + (user?.uid || 'local'); this.features = []; this.queue = []; this.conflicts = []; this.error = ''; this.emit();
    const cached = await readWorkspace(this.scope);
    if (gen !== this.generation) return;
    const clean=this.collectionName==='mapFeatures'?cleanEditorFields:f=>f;
    this.features=cached.features.map(clean);this.queue=cached.queue.map(op=>{const feature=clean(op.feature);return feature===op.feature?op:{...op,feature};});
    if(this.features.some((f,i)=>f!==cached.features[i])||this.queue.some((op,i)=>op!==cached.queue[i]))await this.persist();
    if(gen!==this.generation)return;
    this.ready = true; this.status = user ? 'connecting' : 'local'; this.emit();
    if (user) {
      this.stop = onSnapshot(collection(this.database, 'users', user.uid, this.collectionName), { includeMetadataChanges: true }, async snap => {
        if (gen !== this.generation) return;
        const pending = new Set(this.queue.map(o => o.feature.id));
        const incoming = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        const base = snap.metadata.fromCache
          ? [...new Map([...this.features, ...incoming].map(f => [f.id, f])).values()]
          : incoming;
        this.features = [...base.filter(f => !pending.has(f.id)), ...this.features.filter(f => pending.has(f.id))];
        this.status = snap.metadata.fromCache ? 'connecting' : 'synced';
        await this.persist(); this.emit(); this.flush();
      }, e => { this.status = 'error'; this.error = e.code === 'permission-denied' ? 'Cuenta no autorizada. Configura tu UID en las reglas de Firestore.' : e.message; this.emit(); });
      this.flush();
    }
  }
  persist() { return this.writable === false ? Promise.resolve() : writeWorkspace(this.scope, { features: this.features, queue: this.queue }); }
  async save(feature) {
    if (this.writable === false) throw new Error('Modo de solo lectura. Cierra otras pestañas de MiMapa y recarga. Se requiere un navegador con Web Locks.');
    if (!this.ready) throw new Error('Espera a que se abra el almacenamiento.');
    if(this.collectionName==='mapFeatures')feature=cleanEditorFields(feature);
    this.validator(feature);
    const old = this.features.find(f => f.id === feature.id);
    if (old && feature.version !== old.version) throw new Error('Este lugar cambió mientras lo editabas. Abre de nuevo su formulario para revisar la versión actual.');
    const next = { ...feature, version: (old?.version || 0) + 1, updatedAt: new Date().toISOString(), createdAt: old?.createdAt || feature.createdAt };
    const previous = this.features; const previousQueue = this.queue;
    this.features = [...this.features.filter(f => f.id !== next.id), next];
    if (this.user) this.queue = [...this.queue, { id: uid(), baseVersion: old?.version || 0, feature: next }];
    try { await this.persist(); } catch (e) { this.features = previous; this.queue = previousQueue; throw e; }
    this.emit(); this.flush(); return next;
  }
  async flush() {
    if (this.writable === false || this.busy || !this.user || !navigator.onLine || this.status === 'error') return;
    this.busy = true; const gen = this.generation; const userId = this.user.uid;
    try {
      while (this.queue.length && navigator.onLine && gen === this.generation) {
        const op = this.queue.find(o => !this.conflicts.some(c => c.id === o.feature.id)); if (!op) break;
        this.status = 'syncing'; this.emit();
        const ref = doc(this.database, 'users', userId, this.collectionName, op.feature.id);
        let remote;
        try {
          await runTransaction(this.database, async tx => {
            const snap = await tx.get(ref); remote = snap.exists() ? snap.data() : null;
            if (!canApply(remote, op)) throw new Error('CONFLICT');
            if (remote?.mutationId !== op.id) tx.set(ref, { ...op.feature, mutationId: op.id, serverUpdatedAt: serverTimestamp(), serverCreatedAt: remote?.serverCreatedAt || serverTimestamp() });
          });
          if (gen !== this.generation) break;
          this.queue = this.queue.filter(o => o.id !== op.id); await this.persist();
        } catch (e) {
          if (gen !== this.generation) break;
          if (e.message === 'CONFLICT') { this.conflicts.push({ id: op.feature.id, remote, local: this.features.find(f => f.id === op.feature.id) }); }
          else { this.status = 'error'; this.error = e.message; break; }
        }
      }
      if (gen === this.generation && this.status !== 'error') this.status = this.queue.length ? 'pending' : 'synced';
    } finally { this.busy = false; this.emit(); if (gen !== this.generation) this.flush(); }
  }
  async resolve(id, keepLocal) {
    const c = this.conflicts.find(c => c.id === id); if (!c) return;
    this.queue = this.queue.filter(o => o.feature.id !== id); this.conflicts = this.conflicts.filter(c => c.id !== id);
    this.features = this.features.filter(f => f.id !== id); if (c.remote) this.features.push(c.remote);
    if (keepLocal) await this.save({ ...c.local, version: c.remote?.version || 0 }); else { await this.persist(); this.emit(); this.flush(); }
  }
  retry() { if (this.status === 'error') { this.start(this.user).catch(e => { this.error = e.message; this.status = 'error'; this.emit(); }); } else { this.error = ''; this.flush(); } }
}
