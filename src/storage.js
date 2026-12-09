let database;
export async function acquireWriter() {
  if (!navigator.locks) return false;
  return new Promise((resolve, reject) => {
    navigator.locks.request('mimapa-workspace-writer', { ifAvailable: true }, lock => {
      resolve(!!lock);
      if (lock) return new Promise(() => {}); // El navegador libera el bloqueo al cerrar esta pestaña.
    }).catch(reject);
  });
}
function open() {
  return database ||= new Promise((resolve, reject) => {
    const r = indexedDB.open('mimapa-v1', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('workspaces');
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
  });
}
export async function readWorkspace(scope) {
  const db = await open();
  return new Promise((resolve, reject) => { const r = db.transaction('workspaces').objectStore('workspaces').get(scope); r.onsuccess = () => resolve(r.result || { features: [], queue: [] }); r.onerror = () => reject(r.error); });
}
export async function writeWorkspace(scope, data) {
  const db = await open();
  return new Promise((resolve, reject) => { const tx = db.transaction('workspaces', 'readwrite'); tx.objectStore('workspaces').put(data, scope); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
}
