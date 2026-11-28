/* Almacenamiento local de Taniuk Lab 0.3 · IndexedDB, sin servicio remoto.
 * Guarda proyectos/sesiones de cualquier herramienta; admite Blob, ArrayBuffer y typed arrays.
 */
(() => {
  'use strict';
  const DB_NAME = 'taniuk-lab-local';
  const DB_VERSION = 3;
  let dbPromise;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB no está disponible en este navegador.'));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        let store;
        if (!db.objectStoreNames.contains('projects')) {
          store = db.createObjectStore('projects', { keyPath: 'id' });
        } else {
          store = request.transaction.objectStore('projects');
        }
        if (!store.indexNames.contains('updatedAt')) store.createIndex('updatedAt', 'updatedAt', { unique: false });
        if (!store.indexNames.contains('kind')) store.createIndex('kind', 'kind', { unique: false });
        if (!store.indexNames.contains('workspaceType')) store.createIndex('workspaceType', 'workspaceType', { unique: false });
        if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); dbPromise = null; };
        resolve(db);
      };
      request.onerror = () => { dbPromise = null; reject(request.error || new Error('No se pudo abrir el almacenamiento local.')); };
      request.onblocked = () => reject(new Error('El almacenamiento está bloqueado por otra pestaña de Taniuk Lab. Cierra las otras pestañas e inténtalo de nuevo.'));
    });
    return dbPromise;
  }

  async function requestValue(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Falló la lectura del almacenamiento.'));
    });
  }

  const api = {
    async save(record) {
      if (!record || !record.id) throw new Error('El registro necesita un identificador local.');
      const db = await openDb();
      const copy = typeof structuredClone === 'function' ? structuredClone(record) : record;
      copy.updatedAt = new Date().toISOString();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('projects', 'readwrite');
        transaction.objectStore('projects').put(copy);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('No se pudo guardar el proyecto.'));
        transaction.onabort = () => reject(transaction.error || new Error('El guardado se canceló.'));
      });
      return copy;
    },
    async get(id) {
      const db = await openDb();
      return requestValue(db.transaction('projects', 'readonly').objectStore('projects').get(id));
    },
    async list() {
      const db = await openDb();
      const rows = await requestValue(db.transaction('projects', 'readonly').objectStore('projects').getAll());
      return (rows || []).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    },
    async listWorkspaces() {
      return (await this.list()).filter(item => item.kind === 'workspace');
    },
    async remove(id) {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('projects', 'readwrite');
        transaction.objectStore('projects').delete(id);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('No se pudo eliminar el proyecto.'));
      });
    },
    async saveAsset(asset) {
      if (!asset || !asset.id || !(asset.blob instanceof Blob)) throw new Error('El recurso necesita un ID y un archivo Blob.');
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('assets', 'readwrite');
        transaction.objectStore('assets').put({ ...asset, updatedAt: new Date().toISOString() });
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('No se pudo guardar el archivo asociado.'));
      });
    },
    async getAsset(id) {
      const db = await openDb();
      return requestValue(db.transaction('assets', 'readonly').objectStore('assets').get(id));
    },
    async removeAssets(ids) {
      if (!Array.isArray(ids) || !ids.length) return;
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('assets', 'readwrite');
        const store = transaction.objectStore('assets');
        ids.forEach(id => { if (id) store.delete(id); });
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('No se pudieron eliminar los archivos asociados.'));
      });
    },
    async persistent() {
      if (navigator.storage && navigator.storage.persist) {
        try { return await navigator.storage.persist(); } catch (_) { return false; }
      }
      return false;
    },
    async estimate() {
      if (navigator.storage && navigator.storage.estimate) {
        try { return await navigator.storage.estimate(); } catch (_) { return null; }
      }
      return null;
    },
    async close() {
      if (!dbPromise) return;
      try { (await dbPromise).close(); } catch (_) { /* no-op */ }
      dbPromise = null;
    }
  };
  window.TaniukStorage = api;
})();
